import type {
  AuthenticationType,
  CatalogVerificationStatus,
  DiscoverySource,
  Prisma,
  PrismaClient,
  ProviderAccessType,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { logger } from "../../../utils/logger";
import { parseOpenApiSpecToCandidate } from "../adapters/officialDocsAdapter";
import { getDiscoveryAdapter } from "../adapters/sourceAdapter";
import {
  canonicalizeUrl,
  extractDomain,
  normalizeAuthenticationHint,
  toSlug,
} from "../normalizers/candidateNormalizer";
import { safeFetchExternal, validateExternalUrlSyntax } from "../security/ssrfGuard";
import { seedDiscoverySources } from "../sources/discoverySourceSeed";
import type { RawDiscoveredApi, SafeFetchOptions } from "../types/discoveryTypes";
import { getProviderCredentialGuide } from "./providerCredentialGuides";

const EXTERNAL_SOURCE_CACHE_TTL_MS = 10 * 60 * 1000;
const EXTERNAL_SOURCE_ERROR_COOLDOWN_MS = 60 * 1000;

interface CachedDirectoryBatch {
  items: RawDiscoveredApi[];
  fetchedAt: number;
  sourceName: string;
  sourceUrl: string;
}

const directoryCache = new Map<string, CachedDirectoryBatch>();
const directoryCooldown = new Map<string, { failedAt: number; error: string }>();

interface DomainProfile {
  slug: string;
  name: string;
  description: string;
  icon: string;
  keywords: string[];
  directoryCategories: string[];
}

const DOMAIN_PROFILES: DomainProfile[] = [
  {
    slug: "ai-ml",
    name: "Artificial Intelligence & Machine Learning",
    description: "Language models, embeddings, inference endpoints, and vision APIs.",
    icon: "brain-circuit",
    keywords: [
      "artificial intelligence",
      "ai",
      "llm",
      "generative",
      "openai",
      "inference",
      "machine learning",
      "model",
      "neural",
    ],
    directoryCategories: ["machine learning", "artificial intelligence", "science"],
  },
  {
    slug: "machine-learning",
    name: "Machine Learning",
    description:
      "Model training, datasets, inference APIs, AutoML, and predictive ML tooling.",
    icon: "cpu",
    keywords: [
      "machine learning",
      "ml",
      "inference",
      "model",
      "classification",
      "prediction",
      "regression",
      "openml",
      "huggingface",
      "automl",
      "tensor",
      "neural",
    ],
    directoryCategories: ["machine learning", "science & math", "data"],
  },
  {
    slug: "data-science",
    name: "Data Science & Open Datasets",
    description:
      "Statistical datasets, analytical tables, open science benchmarks, and data collection.",
    icon: "bar-chart-3",
    keywords: [
      "data science",
      "dataset",
      "datasets",
      "statistics",
      "statistical",
      "open data",
      "analytics",
      "big data",
      "census",
      "world bank",
      "openml",
      "arxiv",
      "science",
    ],
    directoryCategories: ["open data", "science & math", "government", "machine learning"],
  },
  {
    slug: "weather-climate",
    name: "Weather & Climate",
    description:
      "Forecast models, current observations, air quality, and climate telemetry.",
    icon: "cloud-sun",
    keywords: [
      "weather",
      "climate",
      "forecast",
      "meteorology",
      "temperature",
      "precipitation",
      "wind",
      "air quality",
      "rain",
    ],
    directoryCategories: ["weather"],
  },
  {
    slug: "maps-geolocation",
    name: "Maps & Geolocation",
    description:
      "Forward and reverse geocoding, routing, spatial search, and location lookup.",
    icon: "map-pin",
    keywords: [
      "geolocation",
      "geocoding",
      "maps",
      "map",
      "location",
      "coordinates",
      "address",
      "ip geolocation",
      "country",
      "spatial",
      "gis",
    ],
    directoryCategories: ["geocoding", "transportation"],
  },
  {
    slug: "finance-banking",
    name: "Finance & Banking",
    description:
      "Market quotes, exchange rates, banking rails, and macroeconomic indicators.",
    icon: "landmark",
    keywords: [
      "finance",
      "banking",
      "stock",
      "stocks",
      "forex",
      "currency",
      "exchange rate",
      "cryptocurrency",
      "crypto",
      "market",
      "fintech",
    ],
    directoryCategories: ["finance", "cryptocurrency", "currency exchange"],
  },
  {
    slug: "payments-billing",
    name: "Payments & Billing",
    description:
      "Checkout processing, merchant invoices, subscriptions, and payment gateways.",
    icon: "credit-card",
    keywords: [
      "payment",
      "payments",
      "billing",
      "checkout",
      "invoice",
      "merchant",
      "stripe",
      "paypal",
      "payout",
      "transaction",
    ],
    directoryCategories: ["finance", "shopping", "business"],
  },
  {
    slug: "image-processing",
    name: "Image Processing & Vision",
    description:
      "Computer vision, OCR, image transformation, optimization, and object detection APIs.",
    icon: "image",
    keywords: [
      "image",
      "vision",
      "ocr",
      "photo",
      "avatar",
      "screenshot",
      "resize",
      "thumbnail",
      "face",
      "barcode",
      "qr",
    ],
    directoryCategories: ["photography", "machine learning", "art & design"],
  },
  {
    slug: "natural-language-processing",
    name: "Natural Language Processing",
    description:
      "Text analysis, sentiment, tokenization, entity extraction, and language understanding.",
    icon: "sparkles",
    keywords: [
      "nlp",
      "natural language",
      "sentiment",
      "text analysis",
      "language",
      "grammar",
      "dictionary",
      "translation",
      "summarize",
      "keyword",
      "speech",
    ],
    directoryCategories: ["dictionaries", "text analysis", "machine learning"],
  },
  {
    slug: "cybersecurity",
    name: "Cybersecurity & Threat Intel",
    description:
      "Vulnerability lookups, breach intelligence, malware scanning, and security telemetry.",
    icon: "shield",
    keywords: [
      "cybersecurity",
      "security",
      "cve",
      "vulnerability",
      "malware",
      "phishing",
      "threat",
      "breach",
      "password",
      "hash",
      "ssl",
      "whois",
    ],
    directoryCategories: ["security", "anti-malware"],
  },
  {
    slug: "healthcare",
    name: "Healthcare & Medical Data",
    description:
      "Public health statistics, clinical terminology, drug databases, and medical research APIs.",
    icon: "heart-pulse",
    keywords: [
      "health",
      "healthcare",
      "medical",
      "clinical",
      "fda",
      "drug",
      "disease",
      "covid",
      "nutrition",
      "hospital",
      "pharma",
    ],
    directoryCategories: ["health"],
  },
  {
    slug: "education",
    name: "Education & Learning",
    description:
      "Academic repositories, course catalogues, library records, and educational datasets.",
    icon: "graduation-cap",
    keywords: [
      "education",
      "academic",
      "university",
      "school",
      "course",
      "quiz",
      "trivia",
      "book",
      "library",
      "scholar",
      "arxiv",
    ],
    directoryCategories: ["books", "science & math", "open data"],
  },
  {
    slug: "news-media",
    name: "News & Media",
    description: "Breaking news feeds, editorial archives, and publication metadata.",
    icon: "newspaper",
    keywords: ["news", "media", "article", "headline", "journalism", "rss", "press"],
    directoryCategories: ["news"],
  },
  {
    slug: "communication-messaging",
    name: "Communication & Messaging",
    description: "Transactional email, SMS delivery, webhooks, and messaging workflows.",
    icon: "message-square",
    keywords: ["email", "sms", "messaging", "chat", "webhook", "notification", "slack"],
    directoryCategories: ["email", "communication"],
  },
  {
    slug: "data-analytics",
    name: "Data & Analytics",
    description: "Economic indicators, statistical records, and analytical datasets.",
    icon: "bar-chart-3",
    keywords: ["analytics", "statistics", "economics", "metrics", "telemetry", "kpi"],
    directoryCategories: ["open data", "government"],
  },
  {
    slug: "developer-tools",
    name: "Developer Tools & Utilities",
    description: "Code utilities, DNS/IP lookup, schema validators, and developer helpers.",
    icon: "wrench",
    keywords: ["developer", "utility", "tools", "json", "dns", "webhook", "testing", "git"],
    directoryCategories: ["development", "test data"],
  },
  {
    slug: "translation-language",
    name: "Translation & Language",
    description: "Neural machine translation, language detection, and localization.",
    icon: "languages",
    keywords: ["translation", "translate", "localization", "multilingual", "language"],
    directoryCategories: ["dictionaries"],
  },
];

const TOPIC_ICON_GUESSES: Array<{ re: RegExp; icon: string }> = [
  { re: /weather|climate|rain|forecast/i, icon: "cloud-sun" },
  { re: /map|geo|location|travel|transport/i, icon: "map-pin" },
  { re: /financ|bank|stock|crypto|currency/i, icon: "landmark" },
  { re: /payment|billing|commerce|shop/i, icon: "credit-card" },
  { re: /cyber|security|threat|vuln/i, icon: "shield" },
  { re: /health|medical|bio|pharma/i, icon: "heart-pulse" },
  { re: /educat|book|learn|academ/i, icon: "graduation-cap" },
  { re: /image|vision|photo|video|media/i, icon: "image" },
  { re: /nlp|language|text|translat/i, icon: "sparkles" },
  { re: /machine|ai|neural|ml/i, icon: "cpu" },
  { re: /data|analytics|science|stat/i, icon: "bar-chart-3" },
  { re: /news|press|social/i, icon: "newspaper" },
  { re: /message|email|chat|sms/i, icon: "message-square" },
];

export function inferIconForTopic(topic: string): string {
  for (const rule of TOPIC_ICON_GUESSES) {
    if (rule.re.test(topic)) return rule.icon;
  }
  return "layers";
}

function findDomainProfile(slugOrQuery: string): DomainProfile | null {
  const lower = slugOrQuery.toLowerCase().trim();
  const slugified = toSlug(lower);
  const direct = DOMAIN_PROFILES.find(
    (p) => p.slug === lower || p.slug === slugified || p.name.toLowerCase() === lower
  );
  if (direct) return direct;

  return (
    DOMAIN_PROFILES.find((p) =>
      p.keywords.some((kw) => lower === kw || lower.includes(kw))
    ) ?? null
  );
}

function buildMatchTerms(slugOrQuery: string): {
  profile: DomainProfile | null;
  terms: string[];
  directoryCategories: string[];
} {
  const profile = findDomainProfile(slugOrQuery);
  const cleanedTokens = slugOrQuery
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        !new Set([
          "api",
          "apis",
          "and",
          "for",
          "the",
          "best",
          "top",
          "tools",
          "utilities",
          "data",
        ]).has(t)
    );

  const terms = Array.from(
    new Set([
      ...(profile ? profile.keywords : []),
      ...cleanedTokens,
      slugOrQuery.toLowerCase().trim(),
    ])
  ).filter((t) => t.length >= 2);

  return {
    profile,
    terms,
    directoryCategories: profile?.directoryCategories ?? [],
  };
}

function scoreExternalMatch(
  item: RawDiscoveredApi,
  terms: string[],
  directoryCategories: string[]
): number {
  const nameLower = item.apiName.toLowerCase();
  const provLower = item.providerName.toLowerCase();
  const descLower = (item.description ?? "").toLowerCase();
  const catLower = (item.categoryHint ?? "").toLowerCase();
  const tagLower = (item.tags ?? []).join(" ").toLowerCase();

  let score = 0;

  for (const dirCat of directoryCategories) {
    if (catLower.includes(dirCat)) {
      score += 14;
    }
  }

  for (const term of terms) {
    const isShort = term.length <= 3;
    const regex = isShort
      ? new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i")
      : null;

    const matches = (target: string) =>
      regex ? regex.test(target) : target.includes(term);

    if (matches(nameLower)) score += 12;
    if (matches(catLower)) score += 10;
    if (matches(provLower)) score += 6;
    if (matches(tagLower)) score += 6;
    if (matches(descLower)) score += 5;
  }

  if (item.httpsSupported) score += 2;
  if (item.openApiUrl) score += 3;
  return score;
}

export interface IngestionRunReport {
  categorySlug: string;
  categoryName: string;
  categoryCreated: boolean;
  evaluatedCount: number;
  addedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  failedValidationCount: number;
  sourcesQueried: Array<{
    slug: string;
    name: string;
    status: "ok" | "cached" | "error" | "skipped";
    itemCount: number;
    error?: string;
  }>;
  addedEntries: Array<{
    id: string;
    slug: string;
    name: string;
    providerName: string;
    accessType: ProviderAccessType;
    authenticationType: AuthenticationType;
    verificationStatus: CatalogVerificationStatus;
    documentationUrl: string | null;
  }>;
}

export function createCatalogueIngestionService(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  async function loadExternalDirectoryItems(options: {
    safeFetchOptions?: SafeFetchOptions;
    discoveryItemsOverride?: RawDiscoveredApi[];
  }): Promise<{
    items: Array<{ item: RawDiscoveredApi; source: DiscoverySource }>;
    sourceStatuses: IngestionRunReport["sourcesQueried"];
  }> {
    let sources = await db.discoverySource.findMany({
      where: { enabled: true },
      orderBy: [{ name: "asc" }],
    });

    if (sources.length === 0) {
      await seedDiscoverySources(db);
      sources = await db.discoverySource.findMany({
        where: { enabled: true },
        orderBy: [{ name: "asc" }],
      });
    }

    const directorySources = sources.filter(
      (s) =>
        s.adapterType === "APIS_GURU" ||
        s.adapterType === "PUBLIC_APIS_MARKDOWN"
    );

    if (options.discoveryItemsOverride && directorySources.length > 0) {
      const firstSource = directorySources[0]!;
      return {
        items: options.discoveryItemsOverride.map((item) => ({
          item,
          source: firstSource,
        })),
        sourceStatuses: [
          {
            slug: firstSource.slug,
            name: firstSource.name,
            status: "ok",
            itemCount: options.discoveryItemsOverride.length,
          },
        ],
      };
    }

    const sourceStatuses: IngestionRunReport["sourcesQueried"] = [];
    const collected: Array<{ item: RawDiscoveredApi; source: DiscoverySource }> = [];

    const useLiveCache = !(options.safeFetchOptions?.fetchImpl || deps.safeFetchOptions?.fetchImpl);

    const results = await Promise.all(
      directorySources.map(async (source) => {
        const now = Date.now();
        const cached = useLiveCache ? directoryCache.get(source.slug) : undefined;
        if (cached && now - cached.fetchedAt < EXTERNAL_SOURCE_CACHE_TTL_MS) {
          return {
            source,
            status: "cached" as const,
            items: cached.items,
          };
        }

        const cooldown = useLiveCache ? directoryCooldown.get(source.slug) : undefined;
        if (
          cooldown &&
          now - cooldown.failedAt < EXTERNAL_SOURCE_ERROR_COOLDOWN_MS
        ) {
          return {
            source,
            status: "error" as const,
            items: [] as RawDiscoveredApi[],
            error: cooldown.error,
          };
        }

        try {
          const adapter = getDiscoveryAdapter(source.adapterType);
          const limit = source.adapterType === "APIS_GURU" ? 4500 : 1800;
          const items = await adapter.discover({
            source,
            limit,
            safeFetchOptions: options.safeFetchOptions ?? deps.safeFetchOptions,
          });
          if (useLiveCache) {
            directoryCache.set(source.slug, {
              items,
              fetchedAt: now,
              sourceName: source.name,
              sourceUrl: source.baseUrl,
            });
            directoryCooldown.delete(source.slug);
          }
          return {
            source,
            status: "ok" as const,
            items,
          };
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Failed to fetch external source";
          directoryCooldown.set(source.slug, { failedAt: now, error: message });
          logger.warn("discovery.ingestion_source_failed", {
            sourceSlug: source.slug,
            error: message,
          });
          return {
            source,
            status: "error" as const,
            items: [] as RawDiscoveredApi[],
            error: message,
          };
        }
      })
    );

    for (const res of results) {
      sourceStatuses.push({
        slug: res.source.slug,
        name: res.source.name,
        status: res.status,
        itemCount: res.items.length,
        ...(res.error ? { error: res.error } : {}),
      });
      for (const item of res.items) {
        collected.push({ item, source: res.source });
      }
    }

    return { items: collected, sourceStatuses };
  }

  async function validateCandidateUrlsAndMetadata(
    item: RawDiscoveredApi,
    options: { verifyUrls: boolean; safeFetchOptions?: SafeFetchOptions }
  ): Promise<{
    valid: boolean;
    verificationStatus: CatalogVerificationStatus;
    authenticationType: AuthenticationType;
    accessType: ProviderAccessType;
    documentationUrl: string | null;
    websiteUrl: string | null;
    baseUrl: string;
    openApiUrl: string | null;
    termsUrl: string | null;
    licenseName: string | null;
    capabilities: string[];
    summary: string;
  }> {
    const rawDocUrl = item.documentationUrl ?? item.sourceItemUrl ?? item.websiteUrl;
    const rawSiteUrl = item.websiteUrl ?? rawDocUrl;
    const baseCandidate = item.baseUrl ?? rawDocUrl;

    if (!baseCandidate) {
      return {
        valid: false,
        verificationStatus: "UNVERIFIED",
        authenticationType: "UNKNOWN",
        accessType: "UNKNOWN",
        documentationUrl: null,
        websiteUrl: null,
        baseUrl: "",
        openApiUrl: null,
        termsUrl: null,
        licenseName: item.licenseName ?? null,
        capabilities: item.capabilities ?? [],
        summary: "Rejected: missing valid URL",
      };
    }

    let normalizedBase: string;
    let normalizedDoc: string | null = null;
    let normalizedSite: string | null = null;
    let normalizedOpenApi: string | null = null;

    try {
      const parsedBase = validateExternalUrlSyntax(baseCandidate);
      if (parsedBase.protocol !== "https:" && parsedBase.protocol !== "http:") {
        throw new Error("Unsupported protocol");
      }
      normalizedBase = parsedBase.toString().replace(/\/+$/, "");

      if (rawDocUrl) {
        normalizedDoc = validateExternalUrlSyntax(rawDocUrl).toString();
      }
      if (rawSiteUrl) {
        normalizedSite = validateExternalUrlSyntax(rawSiteUrl).toString();
      }
      if (item.openApiUrl) {
        normalizedOpenApi = validateExternalUrlSyntax(item.openApiUrl).toString();
      }
    } catch (err) {
      return {
        valid: false,
        verificationStatus: "UNVERIFIED",
        authenticationType: "UNKNOWN",
        accessType: "UNKNOWN",
        documentationUrl: null,
        websiteUrl: null,
        baseUrl: "",
        openApiUrl: null,
        termsUrl: null,
        licenseName: item.licenseName ?? null,
        capabilities: item.capabilities ?? [],
        summary:
          err instanceof Error ? `Unsafe or invalid URL: ${err.message}` : "Invalid URL",
      };
    }

    let authType: AuthenticationType = normalizeAuthenticationHint(item.authHint);
    let accessType: ProviderAccessType = "UNKNOWN";

    if (authType === "NONE" && item.accessHint?.toUpperCase() === "PUBLIC_NO_KEY") {
      accessType = "PUBLIC_NO_KEY";
    } else if (authType === "NONE") {
      // Directory explicitly states no auth required (e.g. Public APIs "Auth: No")
      accessType = "PUBLIC_NO_KEY";
    } else if (
      authType === "API_KEY" ||
      authType === "BEARER_TOKEN" ||
      authType === "OAUTH2" ||
      authType === "CUSTOM_HEADER"
    ) {
      // Never assume free or paid without explicit verified pricing
      accessType =
        item.accessHint?.toUpperCase() === "FREE_TIER"
          ? "FREE_TIER"
          : item.accessHint?.toUpperCase() === "FREEMIUM"
            ? "FREEMIUM"
            : item.accessHint?.toUpperCase() === "PAID"
              ? "PAID"
              : "UNKNOWN";
    }

    let verificationStatus: CatalogVerificationStatus = "UNVERIFIED";
    let termsUrl = item.termsUrl ?? null;
    let licenseName = item.licenseName ?? null;
    let capabilities = [...(item.capabilities ?? [])];
    let summary = "Ingested from external API directory (live URL check not run)";

    const fetchOpts: SafeFetchOptions = {
      ...(deps.safeFetchOptions ?? {}),
      ...(options.safeFetchOptions ?? {}),
      timeoutMs: options.safeFetchOptions?.timeoutMs ?? 3500,
      maxBytes: 128 * 1024,
    };

    if (options.verifyUrls) {
      if (normalizedOpenApi) {
        try {
          const specRes = await safeFetchExternal(normalizedOpenApi, {
            ...fetchOpts,
            maxBytes: 512 * 1024,
            allowedContentTypes: ["application/json", "text/plain", "application/yaml"],
          });
          if (specRes.status >= 200 && specRes.status < 400) {
            try {
              const parsedSpec = parseOpenApiSpecToCandidate(
                specRes.body,
                normalizedOpenApi
              );
              verificationStatus = "PARTIALLY_VERIFIED";
              if (parsedSpec.authHint && authType === "UNKNOWN") {
                authType = normalizeAuthenticationHint(parsedSpec.authHint);
                if (authType === "NONE" && accessType === "UNKNOWN") {
                  accessType = "PUBLIC_NO_KEY";
                }
              }
              if (parsedSpec.capabilities && parsedSpec.capabilities.length > 0) {
                capabilities = Array.from(
                  new Set([...capabilities, ...parsedSpec.capabilities])
                ).slice(0, 8);
              }
              if (!termsUrl && parsedSpec.termsUrl) termsUrl = parsedSpec.termsUrl;
              if (!licenseName && parsedSpec.licenseName) {
                licenseName = parsedSpec.licenseName;
              }
              summary = `Verified reachable OpenAPI specification (HTTP ${specRes.status})`;
            } catch {
              verificationStatus = "PARTIALLY_VERIFIED";
              summary = `OpenAPI endpoint reachable (HTTP ${specRes.status}), JSON spec unparsed`;
            }
          }
        } catch {
          summary = "OpenAPI URL check failed or timed out";
        }
      }

      if (verificationStatus === "UNVERIFIED" && (normalizedDoc ?? normalizedSite)) {
        const probeUrl = (normalizedDoc ?? normalizedSite)!;
        try {
          const docRes = await safeFetchExternal(probeUrl, {
            ...fetchOpts,
            allowedContentTypes: [
              "text/html",
              "application/json",
              "text/plain",
              "application/xhtml+xml",
            ],
          });
          if (docRes.status >= 200 && docRes.status < 400) {
            verificationStatus = "PARTIALLY_VERIFIED";
            summary = `Official URL reachable (HTTP ${docRes.status})`;
          } else {
            summary = `Official URL returned HTTP ${docRes.status}`;
          }
        } catch {
          summary = "Official URL reachability probe timed out or was blocked";
        }
      }
    }

    return {
      valid: true,
      verificationStatus,
      authenticationType: authType,
      accessType,
      documentationUrl: normalizedDoc,
      websiteUrl: normalizedSite,
      baseUrl: normalizedBase,
      openApiUrl: normalizedOpenApi,
      termsUrl,
      licenseName,
      capabilities,
      summary,
    };
  }

  function buildKeyInstructions(
    providerSlug: string,
    authType: AuthenticationType,
    accessType: ProviderAccessType,
    docUrl: string | null
  ): {
    officialSignupUrl: string | null;
    instructions: string;
  } {
    const guide = getProviderCredentialGuide(providerSlug);
    if (guide) {
      return {
        officialSignupUrl: guide.officialSignupUrl,
        instructions: guide.keyAcquisitionInstructions,
      };
    }

    if (authType === "NONE" || accessType === "PUBLIC_NO_KEY") {
      return {
        officialSignupUrl: null,
        instructions:
          "No API key is required according to external directory metadata. Review official documentation for usage terms and rate limits before production traffic.",
      };
    }

    if (authType === "OAUTH2") {
      return {
        officialSignupUrl: docUrl,
        instructions:
          "Requires OAuth 2.0 application registration on the official developer portal. Store client credentials securely in Provider Credentials.",
      };
    }

    if (
      authType === "API_KEY" ||
      authType === "BEARER_TOKEN" ||
      authType === "CUSTOM_HEADER"
    ) {
      return {
        officialSignupUrl: docUrl,
        instructions: `Register on the provider's official developer portal to generate a ${authType.replace(/_/g, " ")} credential, then store it in encrypted Provider Credentials.`,
      };
    }

    return {
      officialSignupUrl: docUrl,
      instructions:
        "Authentication requirements were not verified from the source directory. Check the official provider documentation to see if a key is required.",
    };
  }

  return {
    async populateCategory(
      slugOrTopic: string,
      options: {
        limit?: number;
        verifyUrls?: boolean;
        createCategoryIfMissing?: boolean;
        displayName?: string;
        safeFetchOptions?: SafeFetchOptions;
        discoveryItemsOverride?: RawDiscoveredApi[];
      } = {}
    ): Promise<IngestionRunReport> {
      const verifyUrls = options.verifyUrls ?? true;
      const maxToAdd = Math.max(1, Math.min(options.limit ?? 8, 20));
      const { profile, terms, directoryCategories } = buildMatchTerms(slugOrTopic);

      const candidateSlug = profile?.slug ?? toSlug(slugOrTopic);
      const displayName =
        options.displayName ??
        profile?.name ??
        slugOrTopic
          .trim()
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");

      let category = await db.apiCategory.findUnique({
        where: { slug: candidateSlug },
      });
      let categoryCreated = false;

      if (!category && !options.createCategoryIfMissing) {
        // Also check alias slug by fuzzy name
        const matching = await db.apiCategory.findMany({
          where: {
            OR: [
              { name: { contains: slugOrTopic.trim(), mode: "insensitive" } },
              { slug: { contains: candidateSlug, mode: "insensitive" } },
            ],
          },
          take: 1,
        });
        if (matching[0]) {
          category = matching[0];
        }
      }

      const { items: rawItems, sourceStatuses } = await loadExternalDirectoryItems({
        safeFetchOptions: options.safeFetchOptions,
        discoveryItemsOverride: options.discoveryItemsOverride,
      });

      const ranked = rawItems
        .map((entry) => ({
          ...entry,
          matchScore: scoreExternalMatch(entry.item, terms, directoryCategories),
        }))
        .filter((entry) => entry.matchScore >= 10)
        .sort((a, b) => b.matchScore - a.matchScore)
        .slice(0, maxToAdd * 3);

      // Load existing entries once for deduplication without N+1 queries
      const existingEntries = await db.apiCatalogEntry.findMany({
        select: {
          id: true,
          slug: true,
          baseUrl: true,
          documentationUrl: true,
          openApiUrl: true,
          verificationStatus: true,
          lastCheckedAt: true,
          providerId: true,
        },
      });

      const knownSlugs = new Set(existingEntries.map((e) => e.slug));
      const knownCanonicalUrls = new Map<string, (typeof existingEntries)[number]>();
      for (const e of existingEntries) {
        for (const u of [e.openApiUrl, e.documentationUrl, e.baseUrl]) {
          const canon = canonicalizeUrl(u);
          if (canon) knownCanonicalUrls.set(canon, e);
        }
      }

      let evaluatedCount = 0;
      let addedCount = 0;
      let updatedCount = 0;
      let skippedDuplicateCount = 0;
      let failedValidationCount = 0;
      const addedEntries: IngestionRunReport["addedEntries"] = [];
      const validatedToInsert: Array<{
        raw: RawDiscoveredApi;
        source: DiscoverySource;
        validated: Awaited<ReturnType<typeof validateCandidateUrlsAndMetadata>>;
        entrySlug: string;
        providerSlug: string;
      }> = [];

      const preFiltered: Array<{
        candidate: (typeof ranked)[number];
        baseSlug: string;
        altSlug: string;
      }> = [];

      for (const candidate of ranked) {
        if (preFiltered.length >= maxToAdd * 2) break;
        evaluatedCount += 1;

        const baseSlug = toSlug(`${candidate.item.providerName}-${candidate.item.apiName}`);
        const altSlug = toSlug(candidate.item.apiName);

        const canonOpenApi = canonicalizeUrl(candidate.item.openApiUrl);
        const canonDoc = canonicalizeUrl(
          candidate.item.documentationUrl ?? candidate.item.sourceItemUrl
        );
        const canonBase = canonicalizeUrl(candidate.item.baseUrl);

        const matchedExisting =
          (canonOpenApi && knownCanonicalUrls.get(canonOpenApi)) ||
          (canonDoc && knownCanonicalUrls.get(canonDoc)) ||
          (canonBase && knownCanonicalUrls.get(canonBase)) ||
          existingEntries.find((e) => e.slug === baseSlug || e.slug === altSlug) ||
          null;

        if (matchedExisting) {
          skippedDuplicateCount += 1;
          await db.apiCatalogEntry.update({
            where: { id: matchedExisting.id },
            data: { lastCheckedAt: new Date() },
          });
          await db.providerUpdateHistory.create({
            data: {
              providerId: matchedExisting.providerId,
              catalogEntryId: matchedExisting.id,
              categorySlug: category?.slug ?? candidateSlug,
              eventType: "URL_VALIDATED",
              sourceName: candidate.source.name,
              sourceUrl: candidate.source.baseUrl,
              summary: `Confirmed existing catalogue entry (${candidate.item.apiName}) during discovery check`,
            },
          });
          updatedCount += 1;
          continue;
        }

        preFiltered.push({ candidate, baseSlug, altSlug });
      }

      const validationBatch = await Promise.all(
        preFiltered.slice(0, maxToAdd).map(async (entry) => ({
          ...entry,
          validated: await validateCandidateUrlsAndMetadata(entry.candidate.item, {
            verifyUrls,
            safeFetchOptions: {
              ...(options.safeFetchOptions ?? {}),
              timeoutMs: options.safeFetchOptions?.timeoutMs ?? 2500,
            },
          }),
        }))
      );

      for (const item of validationBatch) {
        if (validatedToInsert.length >= maxToAdd) break;
        if (!item.validated.valid) {
          failedValidationCount += 1;
          continue;
        }

        const providerSlug = toSlug(item.candidate.item.providerName);
        let entrySlug = item.baseSlug;
        if (knownSlugs.has(entrySlug)) {
          entrySlug = `${item.baseSlug}-${toSlug(extractDomain(item.validated.baseUrl)).slice(0, 12)}`;
        }
        if (knownSlugs.has(entrySlug)) {
          skippedDuplicateCount += 1;
          continue;
        }

        knownSlugs.add(entrySlug);
        for (const u of [
          item.validated.openApiUrl,
          item.validated.documentationUrl,
          item.validated.baseUrl,
        ]) {
          const c = canonicalizeUrl(u);
          if (c) {
            knownCanonicalUrls.set(c, {
              id: entrySlug,
              slug: entrySlug,
              baseUrl: item.validated.baseUrl,
              documentationUrl: item.validated.documentationUrl,
              openApiUrl: item.validated.openApiUrl,
              verificationStatus: item.validated.verificationStatus,
              lastCheckedAt: new Date(),
              providerId: providerSlug,
            });
          }
        }

        validatedToInsert.push({
          raw: item.candidate.item,
          source: item.candidate.source,
          validated: item.validated,
          entrySlug,
          providerSlug,
        });
      }

      if (!category && options.createCategoryIfMissing && validatedToInsert.length > 0) {
        category = await db.apiCategory.upsert({
          where: { slug: candidateSlug },
          update: {
            lastDiscoveryAt: new Date(),
          },
          create: {
            name: displayName,
            slug: candidateSlug,
            description:
              profile?.description ??
              `Dynamically discovered APIs related to ${displayName}.`,
            icon: profile?.icon ?? inferIconForTopic(displayName),
            displayOrder: 50,
            status: "ACTIVE",
            lastDiscoveryAt: new Date(),
          },
        });
        categoryCreated = true;
      }

      if (category && validatedToInsert.length > 0) {
        const now = new Date();
        for (const item of validatedToInsert) {
          const keyMeta = buildKeyInstructions(
            item.providerSlug,
            item.validated.authenticationType,
            item.validated.accessType,
            item.validated.documentationUrl
          );

          const provider = await db.apiProvider.upsert({
            where: { slug: item.providerSlug },
            update: {
              documentationUrl: item.validated.documentationUrl ?? undefined,
              websiteUrl: item.validated.websiteUrl ?? undefined,
            },
            create: {
              name: item.raw.providerName,
              slug: item.providerSlug,
              description:
                item.raw.description ??
                `${item.raw.providerName} external API service`,
              websiteUrl: item.validated.websiteUrl,
              baseUrl: item.validated.baseUrl,
              documentationUrl: item.validated.documentationUrl,
              accessType: item.validated.accessType,
              authenticationType: item.validated.authenticationType,
              status: "ACTIVE",
              supportedRegions: [],
              termsUrl: item.validated.termsUrl,
              verificationStatus: item.validated.verificationStatus,
              sourceUrl: item.raw.sourceItemUrl ?? item.source.baseUrl,
              lastVerifiedAt:
                item.validated.verificationStatus === "PARTIALLY_VERIFIED"
                  ? now
                  : null,
            },
          });

          await db.providerCategory.upsert({
            where: {
              providerId_categoryId: {
                providerId: provider.id,
                categoryId: category.id,
              },
            },
            update: {},
            create: {
              providerId: provider.id,
              categoryId: category.id,
            },
          });

          const createdEntry = await db.apiCatalogEntry.create({
            data: {
              name: item.raw.apiName,
              slug: item.entrySlug,
              description:
                item.raw.description ??
                `Discovered via ${item.source.name}`,
              providerId: provider.id,
              categoryId: category.id,
              baseUrl: item.validated.baseUrl,
              documentationUrl: item.validated.documentationUrl,
              accessType: item.validated.accessType,
              authenticationType: item.validated.authenticationType,
              requestMethod: "GET",
              endpointPath: null,
              status: "ACTIVE",
              rateLimit: null,
              freeTierLimit: null,
              pricingDescription:
                item.validated.accessType === "PUBLIC_NO_KEY"
                  ? "Directory metadata indicates no API key required; check official docs for usage limits."
                  : null,
              supportedRegions: [],
              tags: Array.from(
                new Set([
                  ...(item.raw.tags ?? []),
                  category.slug,
                  item.source.slug,
                ])
              ).slice(0, 12),
              capabilities: item.validated.capabilities,
              outputFormats: ["JSON"],
              supportedOperations: [],
              termsUrl: item.validated.termsUrl,
              officialSignupUrl: keyMeta.officialSignupUrl,
              keyAcquisitionInstructions: keyMeta.instructions,
              verificationStatus: item.validated.verificationStatus,
              openApiUrl: item.validated.openApiUrl,
              sourceUrl: item.raw.sourceItemUrl ?? item.source.baseUrl,
              lastVerifiedAt:
                item.validated.verificationStatus === "PARTIALLY_VERIFIED"
                  ? now
                  : null,
              lastCheckedAt: now,
            },
          });

          await db.providerUpdateHistory.create({
            data: {
              providerId: provider.id,
              catalogEntryId: createdEntry.id,
              categorySlug: category.slug,
              eventType: "DISCOVERED",
              sourceName: item.source.name,
              sourceUrl: item.raw.sourceItemUrl ?? item.source.baseUrl,
              summary: item.validated.summary,
              changes: {
                accessType: createdEntry.accessType,
                authenticationType: createdEntry.authenticationType,
                verificationStatus: createdEntry.verificationStatus,
              } as Prisma.InputJsonValue,
              checkedAt: now,
            },
          });

          addedCount += 1;
          addedEntries.push({
            id: createdEntry.id,
            slug: createdEntry.slug,
            name: createdEntry.name,
            providerName: provider.name,
            accessType: createdEntry.accessType,
            authenticationType: createdEntry.authenticationType,
            verificationStatus: createdEntry.verificationStatus,
            documentationUrl: createdEntry.documentationUrl,
          });
        }
      }

      if (category) {
        await db.apiCategory.update({
          where: { id: category.id },
          data: { lastDiscoveryAt: new Date() },
        });
      }

      return {
        categorySlug: category?.slug ?? candidateSlug,
        categoryName: category?.name ?? displayName,
        categoryCreated,
        evaluatedCount,
        addedCount,
        updatedCount,
        skippedDuplicateCount,
        failedValidationCount,
        sourcesQueried: sourceStatuses,
        addedEntries,
      };
    },

    async validateExistingCategoryEntries(
      categoryId: string,
      options: { limit?: number; safeFetchOptions?: SafeFetchOptions } = {}
    ): Promise<{ checkedCount: number; failedCount: number }> {
      const entries = await db.apiCatalogEntry.findMany({
        where: { categoryId, status: "ACTIVE" },
        orderBy: [{ lastCheckedAt: "asc" }],
        take: options.limit ?? 5,
      });

      let checkedCount = 0;
      let failedCount = 0;
      const now = new Date();

      for (const entry of entries) {
        const probeUrl = entry.openApiUrl ?? entry.documentationUrl ?? entry.baseUrl;
        if (!probeUrl) continue;

        try {
          validateExternalUrlSyntax(probeUrl);
          const res = await safeFetchExternal(probeUrl, {
            ...(deps.safeFetchOptions ?? {}),
            ...(options.safeFetchOptions ?? {}),
            timeoutMs: options.safeFetchOptions?.timeoutMs ?? 3000,
            maxBytes: 16 * 1024,
            allowedContentTypes: [
              "text/html",
              "application/json",
              "text/plain",
              "application/xhtml+xml",
            ],
          });

          checkedCount += 1;
          const ok = res.status >= 200 && res.status < 400;
          await db.apiCatalogEntry.update({
            where: { id: entry.id },
            data: {
              lastCheckedAt: now,
              ...(ok && entry.verificationStatus === "UNVERIFIED"
                ? { verificationStatus: "PARTIALLY_VERIFIED", lastVerifiedAt: now }
                : {}),
            },
          });
          await db.providerUpdateHistory.create({
            data: {
              providerId: entry.providerId,
              catalogEntryId: entry.id,
              eventType: ok ? "URL_VALIDATED" : "VALIDATION_FAILED",
              sourceName: "MASTER_API Auto-Validator",
              sourceUrl: probeUrl,
              summary: ok
                ? `Official URL responded HTTP ${res.status}`
                : `Official URL returned HTTP ${res.status}`,
              checkedAt: now,
            },
          });
          if (!ok) failedCount += 1;
        } catch (err) {
          failedCount += 1;
          await db.apiCatalogEntry.update({
            where: { id: entry.id },
            data: { lastCheckedAt: now },
          });
          await db.providerUpdateHistory.create({
            data: {
              providerId: entry.providerId,
              catalogEntryId: entry.id,
              eventType: "VALIDATION_FAILED",
              sourceName: "MASTER_API Auto-Validator",
              sourceUrl: probeUrl,
              summary:
                err instanceof Error ? err.message : "URL validation failed",
              checkedAt: now,
            },
          });
        }
      }

      return { checkedCount, failedCount };
    },
  };
}
