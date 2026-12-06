import type {
  AuthenticationType,
  DiscoverySourceType,
  DiscoveryTrustLevel,
  ProviderAccessType,
} from "../../../models";
import type {
  DiscoveryEvidenceInput,
  NormalizedCandidateData,
  RawDiscoveredApi,
} from "../types/discoveryTypes";

const CATEGORY_MAP: Array<{ match: RegExp; slug: string }> = [
  { match: /weather|climate|forecast|meteo|air-quality/i, slug: "weather-climate" },
  { match: /map|geo|location|geocoding|place|ip\b/i, slug: "maps-geolocation" },
  { match: /financ|bank|currency|exchange|payment|crypto|stock/i, slug: "finance-banking" },
  { match: /\bai\b|\bml\b|machine-learning|llm|nlp|vision|inference/i, slug: "ai-ml" },
  { match: /news|media|article|press|social|hacker-news|space/i, slug: "news-media" },
  { match: /email|mail|sms|chat|messaging|communicat|webhook/i, slug: "communication-messaging" },
  { match: /data|analytics|statistics|econom|country|government|world-bank/i, slug: "data-analytics" },
];

export function toSlug(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "unnamed-api";
}

export function canonicalizeUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^(utm_|ref|source|fbclid|gclid)/i.test(key)) {
        parsed.searchParams.delete(key);
      }
    }
    const serialized = parsed.toString();
    return serialized.endsWith("/") && parsed.pathname === "/"
      ? serialized.slice(0, -1)
      : serialized.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function extractDomain(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "unknown.invalid";
  try {
    const host = new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
    return host.replace(/^api\./, "");
  } catch {
    return "unknown.invalid";
  }
}

export function mapCategoryHint(hint: string | null | undefined): string {
  if (!hint) return "developer-tools";
  for (const rule of CATEGORY_MAP) {
    if (rule.match.test(hint)) return rule.slug;
  }
  return "developer-tools";
}

export function normalizeAuthenticationHint(
  hint: string | null | undefined
): AuthenticationType {
  if (!hint) return "UNKNOWN";
  const normalized = hint.trim().toUpperCase();
  if (normalized === "NO" || normalized === "NONE") return "NONE";
  if (normalized.includes("OAUTH")) return "OAUTH2";
  if (normalized.includes("BEARER") || normalized.includes("JWT")) {
    return "BEARER_TOKEN";
  }
  if (normalized.includes("BASIC")) return "BASIC";
  if (normalized.includes("CUSTOM") || normalized.includes("HEADER") || normalized.includes("X-")) {
    return "CUSTOM_HEADER";
  }
  if (normalized.includes("KEY") || normalized === "API_KEY") return "API_KEY";
  return "UNKNOWN";
}

export function normalizeAccessHint(
  hint: string | null | undefined,
  trustLevel: DiscoveryTrustLevel
): ProviderAccessType {
  // Never auto-assign PUBLIC_NO_KEY or FREE_TIER from low/untrusted directories alone
  if (trustLevel === "LOW" || trustLevel === "UNTRUSTED") {
    return "UNKNOWN";
  }
  if (!hint) return "UNKNOWN";
  const upper = hint.trim().toUpperCase();
  if (upper === "PUBLIC_NO_KEY") return "PUBLIC_NO_KEY";
  if (upper === "FREE_TIER") return "FREE_TIER";
  if (upper === "FREEMIUM") return "FREEMIUM";
  if (upper === "PAID") return "PAID";
  return "UNKNOWN";
}

function sourceTrustToConfidence(trustLevel: DiscoveryTrustLevel): number {
  switch (trustLevel) {
    case "HIGH":
      return 0.85;
    case "MEDIUM":
      return 0.55;
    case "LOW":
      return 0.35;
    case "UNTRUSTED":
    default:
      return 0.25;
  }
}

export function normalizeDiscoveredCandidate(
  raw: RawDiscoveredApi,
  sourceMeta: {
    sourceType: DiscoverySourceType;
    trustLevel: DiscoveryTrustLevel;
  }
): NormalizedCandidateData {
  const providerName = raw.providerName.trim() || "Unknown Provider";
  const apiName = raw.apiName.trim() || providerName;
  const websiteUrl = canonicalizeUrl(raw.websiteUrl);
  const documentationUrl = canonicalizeUrl(raw.documentationUrl) ?? websiteUrl;
  const openApiUrl = canonicalizeUrl(raw.openApiUrl);
  const baseUrl =
    canonicalizeUrl(raw.baseUrl) ?? documentationUrl ?? websiteUrl ?? "https://unknown.invalid";

  const domainSource = baseUrl !== "https://unknown.invalid" ? baseUrl : documentationUrl ?? websiteUrl;
  const providerDomain = extractDomain(domainSource);
  const providerSlug = toSlug(providerName);
  const apiSlug = toSlug(
    apiName.toLowerCase().includes(providerName.toLowerCase())
      ? apiName
      : `${providerName}-${apiName}`
  );

  const authType = normalizeAuthenticationHint(raw.authHint);
  const accessType = normalizeAccessHint(raw.accessHint, sourceMeta.trustLevel);
  const confidence = sourceTrustToConfidence(sourceMeta.trustLevel);
  const evidenceType =
    sourceMeta.sourceType === "OFFICIAL_DOCUMENTATION"
      ? "OPENAPI_SPEC"
      : "DIRECTORY_LISTING";

  const evidence: DiscoveryEvidenceInput[] = [];
  if (documentationUrl) {
    evidence.push({
      fieldName: "documentationUrl",
      extractedValue: documentationUrl,
      sourceUrl: raw.sourceItemUrl,
      sourceType: sourceMeta.sourceType,
      evidenceType,
      confidence,
    });
  }
  if (openApiUrl) {
    evidence.push({
      fieldName: "openApiUrl",
      extractedValue: openApiUrl,
      sourceUrl: raw.sourceItemUrl,
      sourceType: sourceMeta.sourceType,
      evidenceType: "OPENAPI_SPEC",
      confidence: Math.max(confidence, 0.6),
    });
  }
  if (raw.authHint) {
    evidence.push({
      fieldName: "authenticationType",
      extractedValue: `${authType} (raw: ${raw.authHint})`,
      sourceUrl: raw.sourceItemUrl,
      sourceType: sourceMeta.sourceType,
      evidenceType,
      confidence,
    });
  }

  return {
    providerName,
    providerSlug,
    providerDomain,
    apiName,
    apiSlug,
    description: raw.description?.trim() || null,
    websiteUrl,
    documentationUrl,
    baseUrl,
    openApiUrl,
    categorySuggestion: mapCategoryHint(raw.categoryHint),
    tags: Array.from(
      new Set((raw.tags ?? []).map((t) => toSlug(t)).filter(Boolean))
    ),
    capabilities: Array.from(
      new Set((raw.capabilities ?? []).map((c) => c.trim()).filter(Boolean))
    ),
    authenticationType: authType,
    accessType,
    rateLimit: raw.rateLimitHint?.trim() || null,
    freeTierLimit: raw.freeTierHint?.trim() || null,
    pricingDescription: raw.pricingHint?.trim() || null,
    supportedRegions: raw.supportedRegions ?? [],
    termsUrl: canonicalizeUrl(raw.termsUrl),
    privacyUrl: canonicalizeUrl(raw.privacyUrl),
    licenseName: raw.licenseName?.trim() || null,
    evidence,
  };
}
