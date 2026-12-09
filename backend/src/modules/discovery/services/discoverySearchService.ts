import type {
  AuthenticationType,
  CatalogVerificationStatus,
  PrismaClient,
  ProviderAccessType,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ProviderConfigurationService } from "../../execution/providers/providerConfigService";
import { getDiscoveryAdapter } from "../adapters/sourceAdapter";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import { getProviderCredentialGuide } from "./providerCredentialGuides";

const TOPIC_SYNONYMS: Record<string, string[]> = {
  weather: ["climate", "forecast", "meteorology", "temperature", "wind", "noaa", "open-meteo"],
  ai: ["llm", "ml", "machine learning", "artificial intelligence", "chat", "embeddings", "inference", "model", "gpt", "nlp", "vision"],
  "machine learning": ["ml", "ai", "data science", "openml", "huggingface", "arxiv", "model", "datasets", "training"],
  "data science": ["data", "analytics", "data analysis", "data processing", "data visualization", "statistical analysis", "machine learning", "data collection", "big data", "open datasets", "statistics", "dataset", "openml", "world bank", "arxiv"],
  data: ["data science", "analytics", "datasets", "open-datasets", "statistics", "world-bank", "openml", "big data"],
  image: ["vision", "ocr", "photo", "media", "generation", "diffusion"],
  video: ["media", "streaming", "transcoding"],
  maps: ["geolocation", "geocoding", "coordinates", "address", "openstreetmap", "nominatim", "mapbox", "gis", "spatial"],
  geolocation: ["maps", "geocoding", "coordinates", "address", "location", "ip", "spatial", "nominatim", "mapbox"],
  payment: ["payments", "billing", "checkout", "stripe", "paypal", "invoice", "merchant", "orders"],
  banking: ["finance", "fintech", "currency", "forex", "exchange", "bank"],
  stock: ["stocks", "stock market", "market", "equities", "finance", "ticker", "alpha vantage", "time series"],
  finance: ["banking", "stock", "market", "currency", "crypto", "forex", "alpha vantage", "frankfurter"],
  crypto: ["cryptocurrency", "bitcoin", "ethereum", "blockchain", "coingecko", "token"],
  news: ["media", "articles", "stories", "headlines", "rss", "journalism", "newsapi", "guardian"],
  email: ["mail", "smtp", "transactional", "messaging", "resend"],
  sms: ["messaging", "communication", "telecom", "otp"],
  whatsapp: ["messaging", "chat", "communication"],
  translation: ["translate", "language", "localization", "nlp", "deepl"],
  nlp: ["natural language", "language", "translation", "text", "ai", "llm", "arxiv"],
  speech: ["audio", "voice", "transcription", "stt", "tts"],
  ocr: ["document", "vision", "pdf", "text extraction"],
  face: ["vision", "detection", "biometrics"],
  storage: ["cloud", "files", "object", "bucket", "s3"],
  database: ["sql", "nosql", "db", "storage", "postgres", "redis", "mongodb", "supabase"],
  sports: ["sport", "football", "soccer", "basketball", "cricket", "baseball", "scores", "league"],
  social: ["social media", "twitter", "reddit", "discord", "slack", "mastodon", "community"],
  auth: ["oauth", "oidc", "identity", "authentication"],
  country: ["countries", "iso", "geography", "demographics"],
  ip: ["network", "geolocation", "ipv4", "ipv6", "ipify"],
};

const STOP_WORDS = new Set([
  "api",
  "apis",
  "service",
  "services",
  "the",
  "for",
  "and",
  "or",
  "with",
  "free",
  "find",
  "search",
  "show",
  "get",
  "compare",
  "available",
  "alternative",
  "alternatives",
  "provider",
  "providers",
  "best",
  "top",
  "need",
  "want",
  "me",
  "my",
  "to",
  "in",
  "of",
  "an",
  "a",
]);

export const SUGGESTED_SEARCH_TOPICS = [
  "Weather API",
  "Data Science APIs",
  "Machine Learning API",
  "Geolocation API",
  "Payment API",
  "News API",
  "Finance & Stock Market API",
  "Maps API",
  "AI API",
  "Cryptocurrency API",
  "Translation API",
  "Sports API",
];

function tokenizeSearchQuery(rawQuery: string): {
  rawLower: string;
  coreTokens: string[];
  expandedTokens: string[];
} {
  const rawLower = rawQuery.trim().toLowerCase();
  const words = rawLower
    .split(/[^a-z0-9.+-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
  const nonStop = words.filter((w) => !STOP_WORDS.has(w));
  const coreTokens = nonStop.length > 0 ? nonStop : words;
  const expanded = new Set<string>(coreTokens);

  for (const token of coreTokens) {
    if (token.endsWith("s") && token.length > 3) {
      expanded.add(token.slice(0, -1));
    }
    for (const [key, syns] of Object.entries(TOPIC_SYNONYMS)) {
      if (token.includes(key) || syns.some((s) => token.includes(s))) {
        expanded.add(key);
        for (const s of syns) expanded.add(s);
      }
    }
  }

  return {
    rawLower,
    coreTokens,
    expandedTokens: [...expanded],
  };
}

function accessPriorityRank(accessType: ProviderAccessType): number {
  switch (accessType) {
    case "PUBLIC_NO_KEY":
      return 1;
    case "FREE_TIER":
      return 2;
    case "FREEMIUM":
      return 3;
    case "PAID":
      return 4;
    case "UNKNOWN":
    default:
      return 5;
  }
}

function formatAccessAvailability(accessType: ProviderAccessType): string {
  switch (accessType) {
    case "PUBLIC_NO_KEY":
      return "Public · No API key required";
    case "FREE_TIER":
      return "Free Tier available";
    case "FREEMIUM":
      return "Freemium (free tier + paid upgrades)";
    case "PAID":
      return "Paid plan required (explicit consent required)";
    case "UNKNOWN":
    default:
      return "Unknown / Not verified";
  }
}

function resolveAccessGroup(
  accessType: ProviderAccessType,
  isVerifiedCatalog: boolean
): "FREE_NO_KEY" | "FREE_TIER_OR_FREEMIUM" | "PAID" | "UNVERIFIED" {
  if (!isVerifiedCatalog && accessType === "UNKNOWN") {
    return "UNVERIFIED";
  }
  switch (accessType) {
    case "PUBLIC_NO_KEY":
      return "FREE_NO_KEY";
    case "FREE_TIER":
    case "FREEMIUM":
      return "FREE_TIER_OR_FREEMIUM";
    case "PAID":
      return "PAID";
    case "UNKNOWN":
    default:
      return "UNVERIFIED";
  }
}

export interface SearchSourceStatus {
  slug: string;
  name: string;
  status: "ok" | "cached" | "error" | "skipped";
  itemCount: number;
  error?: string;
}

export interface DiscoveryExampleRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  sampleParameters: unknown;
}

export interface DiscoverySearchResultItem {
  id: string;
  catalogSlug: string;
  isVerifiedCatalog: boolean;
  executableInGateway: boolean;
  sourceKind: "VERIFIED_CATALOG" | "EXTERNAL_DIRECTORY_CANDIDATE";
  sourceName: string;
  providerName: string;
  providerSlug: string;
  logoUrl: string | null;
  apiName: string;
  description: string;
  categoryName: string;
  categorySlug: string;
  accessGroup: "FREE_NO_KEY" | "FREE_TIER_OR_FREEMIUM" | "PAID" | "UNVERIFIED";
  endpointUrl: string | null;
  requestMethod: string | null;
  exampleRequest: DiscoveryExampleRequest | null;
  exampleResponseFields: string[];
  credentialConfigured: boolean;
  credentialId: string | null;
  // Part 5 22-field comparison metadata
  officialWebsite: string | null;
  officialDocumentation: string | null;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string;
  authenticationType: AuthenticationType;
  keyRequired: boolean;
  accessType: ProviderAccessType;
  freeNoKeyAvailability: string;
  freeTierQuota: string;
  rateLimits: string;
  paidPlans: string;
  pricingUnit: string;
  supportedOperations: string[];
  availableFeatures: string[];
  geographicCoverage: string;
  responseFormats: string[];
  sdkSupport: string;
  usageRestrictions: string;
  commercialUseRestrictions: string;
  lastVerifiedDate: string | null;
  verificationStatus: CatalogVerificationStatus | "UNVERIFIED";
  openApiUrl: string | null;
  tags: string[];
  capabilities: string[];
  relevanceScore: number;
}

export interface DiscoverySearchQueryInput {
  q?: string;
  projectId?: string;
  category?: string;
  accessType?: ProviderAccessType;
  noKeyOnly?: boolean;
  freeOnly?: boolean;
  freeTierOnly?: boolean;
  paidOnly?: boolean;
  authRequired?: "true" | "false";
  authType?: AuthenticationType;
  verifiedOnly?: boolean;
  format?: string;
  feature?: string;
  region?: string;
  includeExternal?: boolean;
  sortBy?: "accessPriority" | "relevance" | "name" | "verifiedDate";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

interface CachedDirectoryBatch {
  fetchedAtMs: number;
  items: DiscoverySearchResultItem[];
  failed?: boolean;
  errorMessage?: string;
}

const EXTERNAL_CACHE_TTL_MS = 10 * 60 * 1000;
const FAILED_SOURCE_COOLDOWN_MS = 60 * 1000;
const externalSourceCache = new Map<string, CachedDirectoryBatch>();

export function clearExternalDiscoveryCache(): void {
  externalSourceCache.clear();
}

export function createDiscoverySearchService(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  const execConfigService = new ProviderConfigurationService();
  const executableSlugs = new Set(execConfigService.listConfiguredCatalogSlugs());

  function containsTerm(haystack: string, term: string): boolean {
    if (!term) return false;
    if (term.length <= 3) {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(haystack);
    }
    return haystack.includes(term);
  }

  function scoreItem(
    item: DiscoverySearchResultItem,
    tokens: { rawLower: string; coreTokens: string[]; expandedTokens: string[] }
  ): number {
    if (!tokens.rawLower) {
      return item.isVerifiedCatalog ? 100 : 10;
    }

    const name = item.apiName.toLowerCase();
    const prov = item.providerName.toLowerCase();
    const cat = `${item.categoryName} ${item.categorySlug}`.toLowerCase();
    const tags = item.tags.join(" ").toLowerCase();
    const caps = [...item.capabilities, ...item.supportedOperations]
      .join(" ")
      .toLowerCase();
    const desc = item.description.toLowerCase();

    let score = 0;

    for (const token of tokens.coreTokens) {
      if (name === token || prov === token) score += 60;
      else if (containsTerm(name, token) || containsTerm(prov, token)) score += 35;
      if (containsTerm(cat, token)) score += 28;
      if (containsTerm(tags, token)) score += 26;
      if (containsTerm(caps, token)) score += 22;
      if (containsTerm(desc, token)) score += 12;
    }

    if (score === 0) {
      for (const syn of tokens.expandedTokens) {
        if (containsTerm(name, syn) || containsTerm(prov, syn)) score += 18;
        if (containsTerm(cat, syn) || containsTerm(tags, syn)) score += 16;
        if (containsTerm(caps, syn) || containsTerm(desc, syn)) score += 9;
      }
    }

    if (score > 0) {
      if (item.isVerifiedCatalog) score += 25;
      if (item.executableInGateway) score += 15;
    }

    return score;
  }

  async function fetchExternalSourceItems(
    source: {
      slug: string;
      name: string;
      adapterType: string;
      sourceType: string;
      baseUrl: string;
    },
    limitPerSource = 400
  ): Promise<{ items: DiscoverySearchResultItem[]; status: SearchSourceStatus }> {
    const cached = externalSourceCache.get(source.slug);
    const now = Date.now();
    if (cached) {
      if (cached.failed && now - cached.fetchedAtMs < FAILED_SOURCE_COOLDOWN_MS) {
        return {
          items: [],
          status: {
            slug: source.slug,
            name: source.name,
            status: "error",
            itemCount: 0,
            error: cached.errorMessage ?? "Temporarily unavailable (cached backoff)",
          },
        };
      }
      if (!cached.failed && now - cached.fetchedAtMs < EXTERNAL_CACHE_TTL_MS) {
        return {
          items: cached.items,
          status: {
            slug: source.slug,
            name: source.name,
            status: "cached",
            itemCount: cached.items.length,
          },
        };
      }
    }

    try {
      const adapter = getDiscoveryAdapter(source.adapterType);
      const rawItems = await adapter.discover({
        source: source as Parameters<typeof adapter.discover>[0]["source"],
        limit: limitPerSource,
        safeFetchOptions: {
          timeoutMs: 12000,
          ...deps.safeFetchOptions,
        },
      });

      const mapped: DiscoverySearchResultItem[] = rawItems.map((raw, idx) => {
        const providerSlug = raw.providerName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const slug = `${providerSlug}-${idx + 1}`;
        const categoryHint = raw.categoryHint ?? "External Directory";
        const catSlug = categoryHint
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");
        const authUpper = (raw.authHint ?? "UNKNOWN").toUpperCase();
        const inferredAuth: AuthenticationType = authUpper.includes("OAUTH")
          ? "OAUTH2"
          : authUpper.includes("BEARER")
            ? "BEARER_TOKEN"
            : authUpper.includes("APIKEY") || authUpper.includes("API KEY")
              ? "API_KEY"
              : authUpper === "NO"
                ? "NONE"
                : "UNKNOWN";
        const capabilitiesList = raw.capabilities ?? [];
        const tagsList = raw.tags ?? [];

        return {
          id: `ext_${source.slug}_${idx}`,
          catalogSlug: slug,
          isVerifiedCatalog: false,
          executableInGateway: false,
          sourceKind: "EXTERNAL_DIRECTORY_CANDIDATE",
          sourceName: source.name,
          providerName: raw.providerName,
          providerSlug: providerSlug || "external-provider",
          logoUrl: null,
          apiName: raw.apiName,
          description:
            raw.description ?? "Discovered via external public directory; full details not verified.",
          categoryName: categoryHint,
          categorySlug: catSlug || "external-directory",
          accessGroup: "UNVERIFIED",
          endpointUrl: null,
          requestMethod: null,
          exampleRequest: null,
          exampleResponseFields: [],
          credentialConfigured: false,
          credentialId: null,
          officialWebsite: raw.websiteUrl ?? raw.documentationUrl ?? null,
          officialDocumentation: raw.documentationUrl ?? raw.openApiUrl ?? null,
          officialSignupUrl: raw.documentationUrl ?? raw.websiteUrl ?? null,
          keyAcquisitionInstructions:
            "Not verified. Open the official documentation link to verify signup steps, authentication method, and license terms.",
          authenticationType: inferredAuth,
          keyRequired: inferredAuth !== "NONE",
          accessType: "UNKNOWN",
          freeNoKeyAvailability: "Not verified (directory listing only)",
          freeTierQuota: "Unknown / Not verified",
          rateLimits: "Unknown / Not verified",
          paidPlans: "Unknown / Not verified",
          pricingUnit: "Unknown",
          supportedOperations: raw.openApiUrl ? ["OpenAPI Spec Available"] : [],
          availableFeatures: capabilitiesList,
          geographicCoverage: "Unknown",
          responseFormats: ["application/json (unverified)"],
          sdkSupport: "Unknown",
          usageRestrictions: raw.termsUrl
            ? `Terms documented at ${raw.termsUrl}`
            : "Unknown / Not verified",
          commercialUseRestrictions: "Unknown / Not verified",
          lastVerifiedDate: null,
          verificationStatus: "UNVERIFIED",
          openApiUrl: raw.openApiUrl ?? null,
          tags: tagsList,
          capabilities: capabilitiesList,
          relevanceScore: 0,
        };
      });

      externalSourceCache.set(source.slug, {
        fetchedAtMs: now,
        items: mapped,
      });

      return {
        items: mapped,
        status: {
          slug: source.slug,
          name: source.name,
          status: "ok",
          itemCount: mapped.length,
        },
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Source unreachable";
      externalSourceCache.set(source.slug, {
        fetchedAtMs: now,
        items: [],
        failed: true,
        errorMessage: errMsg,
      });
      return {
        items: [],
        status: {
          slug: source.slug,
          name: source.name,
          status: "error",
          itemCount: 0,
          error: errMsg,
        },
      };
    }
  }

  return {
    async searchApis(
      input: DiscoverySearchQueryInput,
      context: { userId?: string } = {}
    ) {
      const page = input.page ?? 1;
      const limit = input.limit ?? 12;
      const queryText = input.q?.trim() ?? "";
      const tokens = tokenizeSearchQuery(queryText);

      // 0. If userId + projectId supplied & owned, collect boolean credential configured indicators (never secrets!)
      const projectCredByProviderSlug = new Map<string, string>();
      if (context.userId && input.projectId && typeof db.project?.findUnique === "function") {
        const proj = await db.project
          .findUnique({
            where: { id: input.projectId },
            select: { id: true, ownerId: true },
          })
          .catch(() => null);
        if (proj && proj.ownerId === context.userId && typeof db.providerCredential?.findMany === "function") {
          const creds = await db.providerCredential
            .findMany({
              where: { userId: context.userId, projectId: proj.id },
              select: { id: true, providerSlug: true },
            })
            .catch(() => []);
          for (const c of creds) {
            projectCredByProviderSlug.set(c.providerSlug, c.id);
          }
        }
      }

      // 1. Always load verified/seeded PostgreSQL catalogue entries cleanly
      const catalogRows = await db.apiCatalogEntry.findMany({
        where: { status: "ACTIVE" },
        include: {
          provider: true,
          category: true,
        },
      });

      const verifiedItems: DiscoverySearchResultItem[] = catalogRows.map((row) => {
        const guide = getProviderCredentialGuide(row.provider.slug);
        const commercialFlag = row.commercialUseAllowed ?? guide?.commercialUseAllowed ?? null;
        const commercialLabel =
          commercialFlag === true
            ? "Commercial use permitted per provider terms"
            : commercialFlag === false
              ? "Non-commercial free tier (commercial use requires paid license)"
              : "Unknown / Check provider terms";

        const normalizedBase = row.baseUrl.replace(/\/+$/, "");
        const normalizedPath = row.endpointPath
          ? row.endpointPath.startsWith("/")
            ? row.endpointPath
            : `/${row.endpointPath}`
          : "";
        const fullEndpointUrl = `${normalizedBase}${normalizedPath}`;
        const keyRequired =
          row.authenticationType !== "NONE" &&
          row.authenticationType !== "UNKNOWN";
        const credentialId =
          projectCredByProviderSlug.get(row.provider.slug) ?? null;

        const reqHeaders: Record<string, string> = {
          Accept: row.outputFormats[0] ?? "application/json",
        };
        if (row.authenticationType === "BEARER_TOKEN" || row.authenticationType === "OAUTH2") {
          reqHeaders.Authorization = "Bearer <YOUR_PROVIDER_KEY>";
        } else if (row.authenticationType === "API_KEY") {
          reqHeaders["X-Api-Key"] = "<YOUR_PROVIDER_API_KEY>";
        } else if (row.authenticationType === "CUSTOM_HEADER") {
          reqHeaders["User-Agent"] = "MyApp/1.0 (contact@example.com)";
        }

        const item: DiscoverySearchResultItem = {
          id: row.id,
          catalogSlug: row.slug,
          isVerifiedCatalog: row.verificationStatus === "VERIFIED",
          executableInGateway: executableSlugs.has(row.slug),
          sourceKind: "VERIFIED_CATALOG",
          sourceName: "MASTER_API Verified Catalogue",
          providerName: row.provider.name,
          providerSlug: row.provider.slug,
          logoUrl: row.provider.logoUrl ?? null,
          apiName: row.name,
          description: row.description ?? "No description available.",
          categoryName: row.category.name,
          categorySlug: row.category.slug,
          accessGroup: resolveAccessGroup(
            row.accessType,
            row.verificationStatus === "VERIFIED"
          ),
          endpointUrl: fullEndpointUrl,
          requestMethod: row.requestMethod ?? "GET",
          exampleRequest: {
            method: row.requestMethod ?? "GET",
            url: fullEndpointUrl,
            headers: reqHeaders,
            sampleParameters: row.inputParameters ?? null,
          },
          exampleResponseFields:
            row.capabilities.length > 0 ? row.capabilities : row.supportedOperations,
          credentialConfigured: Boolean(credentialId),
          credentialId,
          officialWebsite: row.provider.websiteUrl ?? row.documentationUrl ?? null,
          officialDocumentation: row.documentationUrl ?? row.provider.documentationUrl ?? null,
          officialSignupUrl:
            row.officialSignupUrl ??
            guide?.officialSignupUrl ??
            row.documentationUrl ??
            null,
          keyAcquisitionInstructions:
            row.keyAcquisitionInstructions ??
            guide?.keyAcquisitionInstructions ??
            (row.authenticationType === "NONE"
              ? "No API key required."
              : "See official documentation for credential registration."),
          authenticationType: row.authenticationType,
          keyRequired:
            row.authenticationType !== "NONE" &&
            row.authenticationType !== "UNKNOWN",
          accessType: row.accessType,
          freeNoKeyAvailability: formatAccessAvailability(row.accessType),
          freeTierQuota:
            row.freeTierLimit ??
            (row.accessType === "PAID"
              ? "None (Paid only)"
              : "Unknown / Check official docs"),
          rateLimits: row.rateLimit ?? "Unknown / Not specified",
          paidPlans:
            row.paidPlanSummary ??
            guide?.paidPlanSummary ??
            row.pricingDescription ??
            "Unknown / Not verified",
          pricingUnit: row.pricingUnit ?? guide?.pricingUnit ?? "Unknown",
          supportedOperations:
            row.supportedOperations.length > 0
              ? row.supportedOperations
              : row.requestMethod && row.endpointPath
                ? [`${row.requestMethod} ${row.endpointPath}`]
                : [],
          availableFeatures:
            row.capabilities.length > 0 ? row.capabilities : row.tags,
          geographicCoverage:
            row.supportedRegions.length > 0
              ? row.supportedRegions.join(", ")
              : "Unknown",
          responseFormats:
            row.outputFormats.length > 0 ? row.outputFormats : ["Unknown"],
          sdkSupport:
            row.sdkSupport.length > 0
              ? row.sdkSupport.join(", ")
              : guide?.sdkSupport?.join(", ") ?? "Unknown / REST HTTP",
          usageRestrictions: row.usageRestrictions ?? "None documented",
          commercialUseRestrictions: commercialLabel,
          lastVerifiedDate: row.lastVerifiedAt
            ? row.lastVerifiedAt.toISOString()
            : null,
          verificationStatus: row.verificationStatus,
          openApiUrl: row.openApiUrl ?? null,
          tags: row.tags,
          capabilities: row.capabilities,
          relevanceScore: 0,
        };
        item.relevanceScore = scoreItem(item, tokens);
        return item;
      });

      // 2. Query external discovery directories when topic query is present & external enabled
      const sourceStatuses: SearchSourceStatus[] = [
        {
          slug: "master-api-verified-catalogue",
          name: "MASTER_API Verified Catalogue",
          status: "ok",
          itemCount: verifiedItems.length,
        },
      ];

      let externalItems: DiscoverySearchResultItem[] = [];
      const shouldQueryExternal =
        Boolean(queryText) &&
        input.includeExternal !== false &&
        !input.verifiedOnly &&
        tokens.coreTokens.length > 0;

      if (shouldQueryExternal && typeof db.discoverySource?.findMany === "function") {
        const enabledExternalSources = await db.discoverySource.findMany({
          where: { enabled: true },
        });
        const liveExternal = enabledExternalSources.filter(
          (s) =>
            s.adapterType === "APIS_GURU" ||
            s.adapterType === "PUBLIC_APIS_MARKDOWN"
        );

        const sourceResults = await Promise.all(
          liveExternal.map((s) => fetchExternalSourceItems(s, 4500))
        );

        const knownDocs = new Set(
          verifiedItems
            .map((v) => v.officialDocumentation?.toLowerCase())
            .filter(Boolean)
        );
        const knownNames = new Set(
          verifiedItems.map((v) => v.providerName.toLowerCase())
        );

        for (const sr of sourceResults) {
          sourceStatuses.push(sr.status);
          for (const candidate of sr.items) {
            // Avoid duplicating already-verified catalogue providers
            if (
              knownNames.has(candidate.providerName.toLowerCase()) ||
              (candidate.officialDocumentation &&
                knownDocs.has(candidate.officialDocumentation.toLowerCase()))
            ) {
              continue;
            }
            candidate.relevanceScore = scoreItem(candidate, tokens);
            if (candidate.relevanceScore > 0) {
              externalItems.push(candidate);
            }
          }
        }
      }

      // 3. Combine and apply query + Part 5 filters cleanly
      let combined = [...verifiedItems, ...externalItems];

      if (queryText) {
        combined = combined.filter((item) => item.relevanceScore > 0);
      }

      if (input.category) {
        const catFilter = input.category.trim().toLowerCase();
        combined = combined.filter(
          (item) =>
            item.categorySlug.toLowerCase() === catFilter ||
            item.categoryName.toLowerCase().includes(catFilter)
        );
      }

      if (input.accessType) {
        combined = combined.filter((i) => i.accessType === input.accessType);
      }
      if (input.noKeyOnly) {
        combined = combined.filter(
          (i) => i.accessType === "PUBLIC_NO_KEY" || i.authenticationType === "NONE"
        );
      }
      if (input.freeOnly) {
        combined = combined.filter(
          (i) =>
            i.accessType === "PUBLIC_NO_KEY" || i.accessType === "FREE_TIER"
        );
      }
      if (input.freeTierOnly) {
        combined = combined.filter(
          (i) =>
            i.accessType === "PUBLIC_NO_KEY" ||
            i.accessType === "FREE_TIER" ||
            i.accessType === "FREEMIUM"
        );
      }
      if (input.paidOnly) {
        combined = combined.filter((i) => i.accessType === "PAID");
      }
      if (input.authRequired === "true") {
        combined = combined.filter((i) => i.keyRequired);
      } else if (input.authRequired === "false") {
        combined = combined.filter((i) => !i.keyRequired);
      }
      if (input.authType) {
        combined = combined.filter((i) => i.authenticationType === input.authType);
      }
      if (input.verifiedOnly) {
        combined = combined.filter((i) => i.isVerifiedCatalog);
      }
      if (input.format) {
        const fmtLower = input.format.trim().toLowerCase();
        combined = combined.filter((i) =>
          i.responseFormats.some((f) => f.toLowerCase().includes(fmtLower))
        );
      }
      if (input.feature) {
        const featLower = input.feature.trim().toLowerCase();
        combined = combined.filter(
          (i) =>
            i.availableFeatures.some((f) => f.toLowerCase().includes(featLower)) ||
            i.supportedOperations.some((op) => op.toLowerCase().includes(featLower)) ||
            i.description.toLowerCase().includes(featLower)
        );
      }
      if (input.region) {
        const regLower = input.region.trim().toLowerCase();
        combined = combined.filter((i) =>
          i.geographicCoverage.toLowerCase().includes(regLower)
        );
      }

      // 4. Sort items deterministically (default: Free/Public -> Paid -> Unknown, then relevance)
      const sortBy = input.sortBy ?? "accessPriority";
      const dir = input.sortOrder === "desc" ? -1 : 1;

      combined.sort((a, b) => {
        if (sortBy === "accessPriority") {
          const rankDiff =
            (accessPriorityRank(a.accessType) - accessPriorityRank(b.accessType)) *
            dir;
          if (rankDiff !== 0) return rankDiff;
          if (a.isVerifiedCatalog !== b.isVerifiedCatalog) {
            return a.isVerifiedCatalog ? -1 : 1;
          }
          return b.relevanceScore - a.relevanceScore || a.apiName.localeCompare(b.apiName);
        }
        if (sortBy === "relevance") {
          const relDiff = (b.relevanceScore - a.relevanceScore) * dir;
          if (relDiff !== 0) return relDiff;
          return accessPriorityRank(a.accessType) - accessPriorityRank(b.accessType);
        }
        if (sortBy === "verifiedDate") {
          const at = a.lastVerifiedDate ? new Date(a.lastVerifiedDate).getTime() : 0;
          const bt = b.lastVerifiedDate ? new Date(b.lastVerifiedDate).getTime() : 0;
          if (at !== bt) return (bt - at) * dir;
          return a.apiName.localeCompare(b.apiName);
        }
        return a.apiName.localeCompare(b.apiName) * dir;
      });

      const total = combined.length;
      const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
      const offset = (page - 1) * limit;
      const pagedItems = combined.slice(offset, offset + limit);

      // 5. Record search history cleanly (never fails main search if DB log fails)
      if (
        queryText &&
        typeof db.discoverySearchHistory?.create === "function"
      ) {
        await db.discoverySearchHistory
          .create({
            data: {
              userId: context.userId ?? null,
              query: queryText,
              normalizedTopic: tokens.coreTokens.join(" ") || tokens.rawLower,
              resultCount: total,
              sourcesQueried: sourceStatuses
                .filter((s) => s.status !== "error")
                .map((s) => s.slug),
            },
          })
          .catch(() => undefined);
      }

      return {
        query: queryText,
        items: pagedItems,
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
        sources: sourceStatuses,
        partialResults: sourceStatuses.some((s) => s.status === "error"),
      };
    },

    async getSearchSuggestionsAndHistory(userId?: string) {
      let recent: Array<{
        query: string;
        resultCount: number;
        searchedAt: string;
      }> = [];

      if (typeof db.discoverySearchHistory?.findMany === "function") {
        const rows = await db.discoverySearchHistory
          .findMany({
            where: userId ? { userId } : {},
            orderBy: [{ searchedAt: "desc" }],
            take: 15,
          })
          .catch(() => []);

        const seen = new Set<string>();
        for (const r of rows) {
          const norm = r.query.trim().toLowerCase();
          if (!norm || seen.has(norm)) continue;
          seen.add(norm);
          recent.push({
            query: r.query,
            resultCount: r.resultCount,
            searchedAt: r.searchedAt.toISOString(),
          });
          if (recent.length >= 6) break;
        }
      }

      return {
        suggestedTopics: SUGGESTED_SEARCH_TOPICS,
        recentSearches: recent,
      };
    },

    async getDynamicCategories() {
      const dbCategories = await db.apiCategory.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ displayOrder: "asc" }],
        include: {
          _count: { select: { catalogEntries: true } },
        },
      });

      const items = dbCategories.map((c) => ({
        slug: c.slug,
        name: c.name,
        description: c.description,
        icon: c.icon,
        apiCount: c._count.catalogEntries,
        source: "CATALOG" as const,
      }));

      // Include any dynamic categories discovered in cached external directories
      const seenSlugs = new Set(items.map((i) => i.slug));
      for (const cached of externalSourceCache.values()) {
        for (const item of cached.items) {
          if (!seenSlugs.has(item.categorySlug)) {
            seenSlugs.add(item.categorySlug);
            items.push({
              slug: item.categorySlug,
              name: item.categoryName,
              description: `External directory topic: ${item.categoryName}`,
              icon: "compass",
              apiCount: 0,
              source: "CATALOG",
            });
          }
        }
      }

      return { items };
    },
  };
}
