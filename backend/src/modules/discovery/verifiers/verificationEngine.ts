import type {
  AuthenticationType,
  CandidateVerificationStatus,
  DiscoveredCandidate,
  Prisma,
  PrismaClient,
  ProviderAccessType,
} from "@prisma/client";

import { classifyAccessModel } from "../scoring/accessClassifier";
import { safeFetchExternal, SsrfSecurityError } from "../security/ssrfGuard";
import type {
  ClassificationEvidenceSignal,
  SafeFetchOptions,
  VerificationCheckOutput,
} from "../types/discoveryTypes";

const DEFAULT_STALE_DAYS = 30;

export interface VerificationRunOptions {
  safeFetchOptions?: SafeFetchOptions;
  staleThresholdDays?: number;
  now?: Date;
}

export interface VerificationResultSummary {
  candidateId: string;
  verificationStatus: CandidateVerificationStatus;
  verificationConfidence: number;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  checks: VerificationCheckOutput[];
}

function validateOpenApiBody(rawBody: string): {
  valid: boolean;
  specVersion: string | null;
  pathCount: number;
  deprecated: boolean;
  detectedAuth: AuthenticationType;
  termsUrl: string | null;
  licenseName: string | null;
  reason: string;
} {
  let doc: Record<string, unknown>;
  try {
    doc = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return {
      valid: false,
      specVersion: null,
      pathCount: 0,
      deprecated: false,
      detectedAuth: "UNKNOWN",
      termsUrl: null,
      licenseName: null,
      reason: "OpenAPI document is not valid JSON",
    };
  }

  const openapiVer =
    typeof doc.openapi === "string"
      ? doc.openapi
      : typeof doc.swagger === "string"
        ? doc.swagger
        : null;
  const info =
    doc.info && typeof doc.info === "object"
      ? (doc.info as Record<string, unknown>)
      : null;
  const paths =
    doc.paths && typeof doc.paths === "object"
      ? (doc.paths as Record<string, unknown>)
      : null;

  if (!openapiVer || !info || !paths || Object.keys(paths).length === 0) {
    return {
      valid: false,
      specVersion: openapiVer,
      pathCount: paths ? Object.keys(paths).length : 0,
      deprecated: false,
      detectedAuth: "UNKNOWN",
      termsUrl: null,
      licenseName: null,
      reason: "Missing required OpenAPI version, info block, or endpoint paths",
    };
  }

  const components =
    doc.components && typeof doc.components === "object"
      ? (doc.components as Record<string, unknown>)
      : null;
  const secSchemes =
    (components?.securitySchemes as Record<string, { type?: string; scheme?: string }>) ??
    (doc.securityDefinitions as Record<string, { type?: string }>) ??
    {};
  const schemeVals = Object.values(secSchemes);

  let detectedAuth: AuthenticationType = "UNKNOWN";
  const topSecurity = Array.isArray(doc.security) ? doc.security : null;
  if (schemeVals.length === 0 && (!topSecurity || topSecurity.length === 0)) {
    detectedAuth = "NONE";
  } else if (schemeVals.some((s) => s.type === "oauth2")) {
    detectedAuth = "OAUTH2";
  } else if (
    schemeVals.some(
      (s) => s.type === "http" && s.scheme?.toLowerCase() === "bearer"
    )
  ) {
    detectedAuth = "BEARER_TOKEN";
  } else if (schemeVals.some((s) => s.type === "apiKey")) {
    detectedAuth = "API_KEY";
  }

  const pathObjs = Object.values(paths).filter(
    (v): v is Record<string, unknown> => Boolean(v && typeof v === "object")
  );
  const allDeprecated =
    pathObjs.length > 0 &&
    pathObjs.every((ops) => {
      const methods = Object.values(ops).filter(
        (m): m is Record<string, unknown> => Boolean(m && typeof m === "object")
      );
      return methods.length > 0 && methods.every((m) => m.deprecated === true);
    });

  const licenseObj =
    info.license && typeof info.license === "object"
      ? (info.license as Record<string, unknown>)
      : null;

  return {
    valid: true,
    specVersion: openapiVer,
    pathCount: Object.keys(paths).length,
    deprecated: doc["x-deprecated"] === true || allDeprecated,
    detectedAuth,
    termsUrl:
      typeof info.termsOfService === "string" ? info.termsOfService : null,
    licenseName: typeof licenseObj?.name === "string" ? licenseObj.name : null,
    reason: `Valid OpenAPI ${openapiVer} specification with ${Object.keys(paths).length} paths`,
  };
}

function isDocumentationRelevant(
  body: string,
  candidate: DiscoveredCandidate
): boolean {
  const lower = body.toLowerCase();
  const nameToken = candidate.apiName.toLowerCase().split(/\s+/)[0] ?? "";
  return (
    (nameToken.length >= 3 && lower.includes(nameToken)) ||
    lower.includes("api") ||
    lower.includes("endpoint") ||
    lower.includes("openapi")
  );
}

export function isVerificationStale(
  lastVerifiedAt: Date | null,
  staleThresholdDays = DEFAULT_STALE_DAYS,
  now = new Date()
): boolean {
  if (!lastVerifiedAt) return false;
  const ageMs = now.getTime() - lastVerifiedAt.getTime();
  return ageMs > staleThresholdDays * 24 * 60 * 60 * 1000;
}

export function createVerificationEngine(db: PrismaClient) {
  return {
    async verifyCandidate(
      candidateId: string,
      options: VerificationRunOptions = {}
    ): Promise<VerificationResultSummary> {
      const candidate = await db.discoveredCandidate.findUnique({
        where: { id: candidateId },
        include: { source: true },
      });
      if (!candidate) {
        throw new Error(`Candidate "${candidateId}" not found`);
      }

      const now = options.now ?? new Date();
      const checks: VerificationCheckOutput[] = [];
      let providerOk = false;
      let docsOk = false;
      let openApiValid = false;
      let detectedAuth: AuthenticationType = candidate.authenticationType;
      let resolvedTermsUrl = candidate.termsUrl;
      let resolvedLicense = candidate.licenseName;
      let deprecated = false;
      let ssrfBlocked = false;

      // 1. Provider Website Check
      if (candidate.websiteUrl) {
        try {
          const siteRes = await safeFetchExternal(
            candidate.websiteUrl,
            options.safeFetchOptions
          );
          providerOk = siteRes.status >= 200 && siteRes.status < 300;
          checks.push({
            checkType: "PROVIDER_WEBSITE",
            status: providerOk ? "PASS" : "WARN",
            result: `Provider website responded HTTP ${siteRes.status}${siteRes.usedHttps ? " over HTTPS" : " (non-HTTPS)"}`,
            sourceUrl: siteRes.finalUrl,
            confidence: siteRes.usedHttps ? 0.8 : 0.5,
            details: { usedHttps: siteRes.usedHttps, domain: candidate.providerDomain },
          });
        } catch (err) {
          if (err instanceof SsrfSecurityError && err.code.includes("BLOCKED")) {
            ssrfBlocked = true;
          }
          checks.push({
            checkType: "PROVIDER_WEBSITE",
            status: "FAIL",
            result: `Provider website unreachable: ${err instanceof Error ? err.message : "error"}`,
            sourceUrl: candidate.websiteUrl,
            confidence: 0,
          });
        }
      } else {
        checks.push({
          checkType: "PROVIDER_WEBSITE",
          status: "UNKNOWN",
          result: "No official provider website URL supplied",
          sourceUrl: null,
          confidence: 0,
        });
      }

      // 2. Documentation Reachability & Relevance Check
      if (candidate.documentationUrl) {
        try {
          const docRes = await safeFetchExternal(
            candidate.documentationUrl,
            options.safeFetchOptions
          );
          const relevant = isDocumentationRelevant(docRes.body, candidate);
          docsOk = docRes.status >= 200 && docRes.status < 300 && relevant;
          checks.push({
            checkType: "DOCUMENTATION_REACHABILITY",
            status: docsOk ? "PASS" : "WARN",
            result: relevant
              ? `Official documentation reachable (HTTP ${docRes.status})`
              : "Documentation URL responded, but content relevance to API could not be confirmed",
            sourceUrl: docRes.finalUrl,
            confidence: docsOk ? 0.85 : 0.4,
          });
        } catch (err) {
          if (err instanceof SsrfSecurityError && err.code.includes("BLOCKED")) {
            ssrfBlocked = true;
          }
          checks.push({
            checkType: "DOCUMENTATION_REACHABILITY",
            status: "FAIL",
            result: `Documentation check failed: ${err instanceof Error ? err.message : "error"}`,
            sourceUrl: candidate.documentationUrl,
            confidence: 0,
          });
        }
      } else {
        checks.push({
          checkType: "DOCUMENTATION_REACHABILITY",
          status: "UNKNOWN",
          result: "No documentation URL present on candidate",
          sourceUrl: null,
          confidence: 0,
        });
      }

      // 3. OpenAPI Specification Validation
      if (candidate.openApiUrl) {
        try {
          const specRes = await safeFetchExternal(
            candidate.openApiUrl,
            options.safeFetchOptions
          );
          const parsed = validateOpenApiBody(specRes.body);
          openApiValid = parsed.valid;
          deprecated = parsed.deprecated;
          if (parsed.valid && detectedAuth === "UNKNOWN") {
            detectedAuth = parsed.detectedAuth;
          }
          if (parsed.termsUrl && !resolvedTermsUrl) {
            resolvedTermsUrl = parsed.termsUrl;
          }
          if (parsed.licenseName && !resolvedLicense) {
            resolvedLicense = parsed.licenseName;
          }

          checks.push({
            checkType: "OPENAPI_SPECIFICATION",
            status: parsed.valid ? (parsed.deprecated ? "WARN" : "PASS") : "FAIL",
            result: parsed.deprecated
              ? `${parsed.reason} (API marked deprecated)`
              : parsed.reason,
            sourceUrl: specRes.finalUrl,
            confidence: parsed.valid ? 0.9 : 0.1,
            details: {
              specVersion: parsed.specVersion,
              pathCount: parsed.pathCount,
              deprecated: parsed.deprecated,
            },
          });
        } catch (err) {
          checks.push({
            checkType: "OPENAPI_SPECIFICATION",
            status: "FAIL",
            result: `OpenAPI fetch/validation failed: ${err instanceof Error ? err.message : "error"}`,
            sourceUrl: candidate.openApiUrl,
            confidence: 0,
          });
        }
      } else {
        checks.push({
          checkType: "OPENAPI_SPECIFICATION",
          status: "UNKNOWN",
          result: "No OpenAPI specification URL published for candidate",
          sourceUrl: null,
          confidence: 0.2,
        });
      }

      // 4. Authentication Analysis
      const authKnown = detectedAuth !== "UNKNOWN";
      checks.push({
        checkType: "AUTHENTICATION_ANALYSIS",
        status: authKnown ? "PASS" : "UNKNOWN",
        result: authKnown
          ? `Authentication mechanism identified as ${detectedAuth}`
          : "Authentication requirement not confirmed from official docs/OpenAPI",
        sourceUrl: candidate.openApiUrl ?? candidate.documentationUrl,
        confidence: openApiValid && authKnown ? 0.9 : authKnown ? 0.65 : 0.1,
      });

      // 5. Access & Pricing Classification (never assume unlimited free tier)
      const classificationSignals: ClassificationEvidenceSignal[] = [];
      if (openApiValid || (docsOk && candidate.source.sourceType === "OFFICIAL_DOCUMENTATION") || candidate.source.sourceType === "CURATED_DATASET") {
        classificationSignals.push({
          sourceType: openApiValid ? "OFFICIAL_DOCUMENTATION" : candidate.source.sourceType,
          sourceUrl: candidate.openApiUrl ?? candidate.documentationUrl ?? candidate.baseUrl,
          authenticationType: detectedAuth,
          hasFreeAllowance: Boolean(candidate.freeTierLimit),
          freeTierLimit: candidate.freeTierLimit,
          hasPaidTier: Boolean(
            candidate.pricingDescription &&
              /paid|plan|subscription|enterprise|\$/i.test(candidate.pricingDescription)
          ),
          paidRequired: Boolean(
            candidate.pricingDescription &&
              /paid-only|requires? paid|subscription required/i.test(
                candidate.pricingDescription
              )
          ),
          pricingDescription: candidate.pricingDescription,
        });
      } else if (candidate.documentationUrl) {
        classificationSignals.push({
          sourceType: candidate.source.sourceType,
          sourceUrl: candidate.documentationUrl,
          authenticationType: detectedAuth,
        });
      }

      const classified = classifyAccessModel(classificationSignals);
      checks.push({
        checkType: "ACCESS_PRICING",
        status:
          classified.accessType === "UNKNOWN"
            ? "UNKNOWN"
            : candidate.freeTierLimit || candidate.rateLimit || candidate.pricingDescription
              ? "PASS"
              : "WARN",
        result: `${classified.accessType}: ${classified.rationale}`,
        sourceUrl: classified.evidenceSource,
        confidence: classified.confidence,
        details: {
          rateLimit: candidate.rateLimit ?? "unknown",
          freeTierLimit: candidate.freeTierLimit ?? "unknown",
          pricingDescription: candidate.pricingDescription ?? "unknown",
        },
      });

      // 6. Geographic Coverage Analysis
      checks.push({
        checkType: "COVERAGE_ANALYSIS",
        status: candidate.supportedRegions.length > 0 ? "PASS" : "UNKNOWN",
        result:
          candidate.supportedRegions.length > 0
            ? `Documented coverage: ${candidate.supportedRegions.join(", ")}`
            : "Geographic availability not explicitly documented (stored as unknown)",
        sourceUrl: candidate.documentationUrl,
        confidence: candidate.supportedRegions.length > 0 ? 0.75 : 0.2,
      });

      // 7. Terms, Privacy & Licensing Analysis
      checks.push({
        checkType: "TERMS_ANALYSIS",
        status: resolvedTermsUrl || resolvedLicense ? "PASS" : "UNKNOWN",
        result:
          resolvedTermsUrl || resolvedLicense
            ? `Terms/license recorded (${resolvedLicense ?? resolvedTermsUrl})`
            : "Terms of service and licensing details not documented",
        sourceUrl: resolvedTermsUrl ?? candidate.documentationUrl,
        confidence: resolvedTermsUrl || resolvedLicense ? 0.8 : 0.2,
      });

      // Determine final CandidateVerificationStatus (never VERIFIED from homepage 200 alone!)
      let verificationStatus: CandidateVerificationStatus = "UNVERIFIED";
      let verificationConfidence = 0.2;

      if (ssrfBlocked || deprecated || (!providerOk && !docsOk && !openApiValid)) {
        verificationStatus = "FAILED";
        verificationConfidence = 0.1;
      } else if (
        providerOk &&
        (docsOk || openApiValid) &&
        authKnown &&
        classified.accessType !== "UNKNOWN"
      ) {
        verificationStatus = "VERIFIED";
        verificationConfidence = openApiValid ? 0.92 : 0.84;
      } else if (providerOk || docsOk || openApiValid) {
        verificationStatus = "PARTIALLY_VERIFIED";
        verificationConfidence = 0.55;
      }

      if (
        verificationStatus === "VERIFIED" &&
        isVerificationStale(
          candidate.lastVerifiedAt,
          options.staleThresholdDays ?? DEFAULT_STALE_DAYS,
          now
        )
      ) {
        verificationStatus = "STALE";
      }

      // Persist checks & update candidate state
      for (const check of checks) {
        await db.verificationCheck.create({
          data: {
            candidateId: candidate.id,
            checkType: check.checkType,
            status: check.status,
            result: check.result,
            sourceUrl: check.sourceUrl,
            confidence: check.confidence,
            details: (check.details ?? undefined) as Prisma.InputJsonValue | undefined,
            checkedAt: now,
          },
        });
      }

      await db.discoveredCandidate.update({
        where: { id: candidate.id },
        data: {
          authenticationType: detectedAuth,
          accessType: classified.accessType,
          termsUrl: resolvedTermsUrl,
          licenseName: resolvedLicense,
          verificationStatus,
          verificationConfidence,
          lastVerifiedAt:
            verificationStatus === "VERIFIED" ||
            verificationStatus === "PARTIALLY_VERIFIED"
              ? now
              : candidate.lastVerifiedAt,
        },
      });

      return {
        candidateId: candidate.id,
        verificationStatus,
        verificationConfidence,
        accessType: classified.accessType,
        authenticationType: detectedAuth,
        checks,
      };
    },

    async evaluateStaleness(
      candidateId: string,
      staleThresholdDays = DEFAULT_STALE_DAYS,
      now = new Date()
    ): Promise<CandidateVerificationStatus> {
      const candidate = await db.discoveredCandidate.findUnique({
        where: { id: candidateId },
      });
      if (!candidate) {
        throw new Error(`Candidate "${candidateId}" not found`);
      }

      if (
        candidate.verificationStatus === "VERIFIED" &&
        isVerificationStale(candidate.lastVerifiedAt, staleThresholdDays, now)
      ) {
        await db.discoveredCandidate.update({
          where: { id: candidate.id },
          data: { verificationStatus: "STALE" },
        });
        return "STALE";
      }
      return candidate.verificationStatus;
    },
  };
}
