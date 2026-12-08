import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ProviderConfigurationService } from "../../execution/providers/providerConfigService";
import { ProviderRegistry } from "../../execution/providers/providerRegistry";
import { ProviderCostService } from "../cost/providerCostService";
import { routingError } from "../errors/routingErrors";
import type { ProviderHealthService } from "../health/providerHealthService";
import type { ProviderQuotaService } from "../quotas/providerQuotaService";
import { ScoringEngine } from "../scoring/scoringEngine";
import type {
  CapabilityDefinition,
  RouteRequestInput,
  RoutingCandidateEvaluation,
} from "../types/routingTypes";

export class ProviderSelectionService {
  private readonly db: PrismaClient;
  private readonly configService: ProviderConfigurationService;
  private readonly registry: ProviderRegistry;
  private readonly healthService: ProviderHealthService;
  private readonly quotaService: ProviderQuotaService;
  private readonly costService: ProviderCostService;
  private readonly scoringEngine: ScoringEngine;

  constructor(deps: {
    db?: PrismaClient;
    configService: ProviderConfigurationService;
    registry: ProviderRegistry;
    healthService: ProviderHealthService;
    quotaService: ProviderQuotaService;
  }) {
    this.db = deps.db ?? defaultPrisma;
    this.configService = deps.configService;
    this.registry = deps.registry;
    this.healthService = deps.healthService;
    this.quotaService = deps.quotaService;
    this.costService = new ProviderCostService();
    this.scoringEngine = new ScoringEngine();
  }

  public async evaluateAndRankCandidates(
    capabilityDef: CapabilityDefinition,
    request: RouteRequestInput,
    options: { projectCredentialSlugs?: Set<string> } = {}
  ): Promise<{
    eligibleCandidates: RoutingCandidateEvaluation[];
    allEvaluations: RoutingCandidateEvaluation[];
  }> {
    const bindingSlugs = capabilityDef.bindings.map((b) => b.catalogSlug);
    const catalogRows = await this.db.apiCatalogEntry.findMany({
      where: { slug: { in: bindingSlugs } },
      include: {
        provider: true,
        category: true,
      },
    });

    const allowlist = new Set(
      request.preferences.providerAllowlist.map((s) => s.toLowerCase())
    );
    const denylist = new Set(
      request.preferences.providerDenylist.map((s) => s.toLowerCase())
    );

    const evaluations: RoutingCandidateEvaluation[] = [];

    for (const binding of capabilityDef.bindings) {
      const entry = catalogRows.find((r) => r.slug === binding.catalogSlug);
      if (!entry) {
        continue;
      }

      const [health, quota] = await Promise.all([
        this.healthService.getProviderHealthSnapshot({
          id: entry.provider.id,
          slug: entry.provider.slug,
          name: entry.provider.name,
        }),
        this.quotaService.getQuotaSnapshot(
          {
            id: entry.provider.id,
            slug: entry.provider.slug,
            lastVerifiedAt: entry.provider.lastVerifiedAt,
          },
          entry.slug
        ),
      ]);

      const cost = this.costService.evaluateCostAndConsent({
        accessType: entry.accessType,
        pricingDescription: entry.pricingDescription,
        freeTierLimit: entry.freeTierLimit,
        sourceUrl: entry.sourceUrl,
        lastVerifiedAt: entry.lastVerifiedAt,
        quota,
        consent: request.consent,
      });

      let configValid = false;
      let credentialsConfigured = false;
      let operationSupported = false;

      try {
        const cfg = this.configService.getConfigOrThrow(entry.slug);
        this.configService.getOperationOrThrow(cfg, binding.operation);
        this.registry.resolveAdapterOrThrow(cfg.providerSlug, binding.operation);
        configValid = cfg.providerSlug === entry.provider.slug;
        credentialsConfigured =
          cfg.credential.type === "NONE" ||
          Boolean(options.projectCredentialSlugs?.has(entry.provider.slug)) ||
          this.configService.isCredentialConfigured(cfg);
        operationSupported = true;
      } catch {
        configValid = false;
      }

      // Mandatory eligibility & security gates (score cannot bypass any of these!)
      let eligible = true;
      let excludedReason: string | null = null;
      let exclusionCode: string | null = null;

      if (denylist.has(entry.provider.slug.toLowerCase())) {
        eligible = false;
        excludedReason = `Excluded by developer denylist (${entry.provider.slug}).`;
        exclusionCode = "DENYLISTED";
      } else if (
        allowlist.size > 0 &&
        !allowlist.has(entry.provider.slug.toLowerCase())
      ) {
        eligible = false;
        excludedReason = `Excluded because "${entry.provider.slug}" is not in providerAllowlist.`;
        exclusionCode = "NOT_IN_ALLOWLIST";
      } else if (entry.status !== "ACTIVE" || entry.provider.status !== "ACTIVE") {
        eligible = false;
        excludedReason = "Catalogue entry or provider status is not ACTIVE.";
        exclusionCode = "CATALOG_ENTRY_NOT_APPROVED";
      } else if (
        entry.verificationStatus !== "VERIFIED" ||
        entry.provider.verificationStatus !== "VERIFIED"
      ) {
        eligible = false;
        excludedReason = `Verification status is "${entry.verificationStatus}" (VERIFIED required).`;
        exclusionCode = "PROVIDER_NOT_VERIFIED";
      } else if (entry.accessType === "UNKNOWN") {
        eligible = false;
        excludedReason = "Access tier is UNKNOWN and cannot be routed safely.";
        exclusionCode = "PROVIDER_NOT_VERIFIED";
      } else if (!configValid || !operationSupported) {
        eligible = false;
        excludedReason = "Trusted execution configuration or adapter is unavailable.";
        exclusionCode = "UNSUPPORTED_OPERATION";
      } else if (!credentialsConfigured) {
        eligible = false;
        excludedReason = "Required server-side provider credential is not configured.";
        exclusionCode = "PROVIDER_NOT_CONFIGURED";
      } else if (cost.requiresPaidConsent && !request.consent.allowPaidProvider) {
        eligible = false;
        excludedReason = "Paid provider requires explicit consent (allowPaidProvider: true).";
        exclusionCode = "PAID_CONSENT_REQUIRED";
      } else if (
        cost.requiresOverageConsent &&
        !cost.eligibleUnderConsent
      ) {
        eligible = false;
        excludedReason =
          cost.uncertaintyNote ??
          "Freemium/quota exhaustion requires allowPotentialOverage consent.";
        exclusionCode = "OVERAGE_CONSENT_REQUIRED";
      } else if (health.circuitBreakerState === "OPEN") {
        eligible = false;
        excludedReason = `Circuit breaker is OPEN due to ${health.consecutiveFailures} consecutive upstream failures.`;
        exclusionCode = "CIRCUIT_BREAKER_OPEN";
      } else if (
        request.preferences.maxResponseTimeMs &&
        health.averageLatencyMs !== null &&
        health.averageLatencyMs > request.preferences.maxResponseTimeMs
      ) {
        eligible = false;
        excludedReason = `Observed average latency (${health.averageLatencyMs}ms) exceeds maxResponseTimeMs (${request.preferences.maxResponseTimeMs}ms).`;
        exclusionCode = "LATENCY_BUDGET_EXCEEDED";
      }

      const score = this.scoringEngine.scoreCandidate({
        strategy: request.preferences.accessPriority,
        accessType: entry.accessType,
        verificationStatus: entry.verificationStatus,
        openApiUrl: entry.openApiUrl,
        documentationUrl: entry.documentationUrl,
        supportedRegions: entry.supportedRegions,
        providerSlug: entry.provider.slug,
        health,
        quota,
        cost,
        preferences: request.preferences,
      });

      evaluations.push({
        catalogEntryId: entry.id,
        catalogSlug: entry.slug,
        catalogName: entry.name,
        providerId: entry.provider.id,
        providerSlug: entry.provider.slug,
        providerName: entry.provider.name,
        operation: binding.operation,
        idempotent: binding.idempotent,
        accessType: entry.accessType,
        authenticationType: entry.authenticationType,
        supportedRegions: entry.supportedRegions,
        documentationUrl: entry.documentationUrl,
        openApiUrl: entry.openApiUrl,
        verificationStatus: entry.verificationStatus,
        credentialsConfigured,
        eligible,
        excludedReason,
        exclusionCode,
        health,
        quota,
        cost,
        score,
      });
    }

    const eligibleCandidates = evaluations
      .filter((c) => c.eligible)
      .sort((a, b) => b.score.totalScore - a.score.totalScore);

    return {
      eligibleCandidates,
      allEvaluations: evaluations,
    };
  }

  public throwNoEligibleProviderError(
    capability: string,
    evaluations: RoutingCandidateEvaluation[]
  ): never {
    const paidOnly =
      evaluations.length > 0 &&
      evaluations.every((e) => e.exclusionCode === "PAID_CONSENT_REQUIRED");
    if (paidOnly) {
      throw routingError(
        403,
        "PAID_CONSENT_REQUIRED",
        `All compatible providers for "${capability}" require paid consent (consent.allowPaidProvider: true)`,
        evaluations.map((e) => ({
          provider: e.providerSlug,
          reason: e.excludedReason,
        }))
      );
    }

    const overageBlocked =
      evaluations.length > 0 &&
      evaluations.some((e) => e.exclusionCode === "OVERAGE_CONSENT_REQUIRED") &&
      evaluations.every(
        (e) =>
          e.exclusionCode === "OVERAGE_CONSENT_REQUIRED" ||
          e.exclusionCode === "PAID_CONSENT_REQUIRED" ||
          !e.eligible
      );
    if (overageBlocked) {
      throw routingError(
        403,
        "OVERAGE_CONSENT_REQUIRED",
        `Eligible providers for "${capability}" require potential-overage consent (consent.allowPotentialOverage: true)`,
        evaluations.map((e) => ({
          provider: e.providerSlug,
          reason: e.excludedReason,
        }))
      );
    }

    throw routingError(
      422,
      "NO_ELIGIBLE_PROVIDER",
      `No eligible verified provider could satisfy capability "${capability}" under current constraints`,
      evaluations.map((e) => ({
        provider: e.providerSlug,
        catalogSlug: e.catalogSlug,
        code: e.exclusionCode,
        reason: e.excludedReason,
      }))
    );
  }
}
