import type {
  CatalogVerificationStatus,
  PrismaClient,
  ProviderAccessType,
  RecommendationSignalType,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ApiError } from "../../../utils/ApiError";
import { ProviderHealthService } from "../../routing/health/providerHealthService";
import { toSlug } from "../normalizers/candidateNormalizer";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import { createCatalogueRefreshService } from "./catalogueRefreshService";
import { createDiscoverySearchService } from "./discoverySearchService";

export interface RecommendApisInput {
  q?: string;
  category?: string;
  projectId?: string;
  userId?: string;
  allowPaid?: boolean;
  autoDiscover?: boolean;
  includeExternal?: boolean;
  limit?: number;
}

export interface ScoreBreakdown {
  relevance: number;
  featureCoverage: number;
  freeAvailability: number;
  authFriction: number;
  pricingClarity: number;
  rateLimits: number;
  documentationQuality: number;
  measuredReliability: number;
  measuredLatency: number;
  verificationAndFeedback: number;
}

export interface RecommendedProviderCard {
  catalogSlug: string;
  catalogEntryId: string;
  providerId: string;
  providerName: string;
  providerSlug: string;
  apiName: string;
  description: string;
  categoryName: string;
  categorySlug: string;
  accessType: ProviderAccessType;
  authenticationType: string;
  verificationStatus: CatalogVerificationStatus | "UNVERIFIED";
  keyRequired: boolean;
  freeTierQuota: string;
  rateLimits: string;
  paidPlans: string;
  documentationUrl: string | null;
  officialWebsite: string | null;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string;
  endpointUrl: string | null;
  supportedFeatures: string[];
  totalScore: number;
  scoreBreakdown: ScoreBreakdown;
  whyRecommended: string[];
  advantages: string[];
  limitations: string[];
  whyRankedLower: string | null;
  telemetry: {
    healthState: string;
    totalObservations: number;
    successRate: number | null;
    averageLatencyMs: number | null;
    feedbackPositiveCount: number;
    feedbackNegativeCount: number;
    feedbackSelectionCount: number;
  };
}

export interface RecommendationPayload {
  query: string;
  normalizedTopic: string;
  categorySlug: string | null;
  autoDiscoveredCount: number;
  bestMatch: RecommendedProviderCard | null;
  alternatives: RecommendedProviderCard[];
  totalEvaluated: number;
  knowledgeBaseMeta: {
    scoringMode: "deterministic_weighted_with_telemetry";
    trainedMlModel: false;
    totalExecutionObservations: number;
    totalFeedbackSignalsUsed: number;
    explanation: string;
  };
  emptyReason: string | null;
}

const ACCESS_FREE_SCORES: Record<ProviderAccessType, number> = {
  PUBLIC_NO_KEY: 20,
  FREE_TIER: 15,
  FREEMIUM: 12,
  UNKNOWN: 4,
  PAID: 1,
};

export function createRecommendationService(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  const healthService = new ProviderHealthService(db);
  const refreshService = createCatalogueRefreshService(db, {
    safeFetchOptions: deps.safeFetchOptions,
  });
  const searchService = createDiscoverySearchService(db, {
    safeFetchOptions: deps.safeFetchOptions,
  });

  function normalizeTopic(raw: string): string {
    return raw
      .toLowerCase()
      .replace(/\b(best|top|recommend|recommended|apis?|for|the|free|good|find|search)\b/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  return {
    async recommendApis(
      input: RecommendApisInput
    ): Promise<RecommendationPayload> {
      const rawQuery = (input.q ?? "").trim();
      const normalizedTopic = normalizeTopic(rawQuery || input.category || "api");
      const allowPaid = Boolean(input.allowPaid);
      const maxAlternatives = Math.max(1, Math.min((input.limit ?? 5) - 1, 8));
      let autoDiscoveredCount = 0;
      let resolvedCategorySlug = input.category?.trim() || null;

      // Resolve if query references an existing category by name or slug
      if (!resolvedCategorySlug && normalizedTopic) {
        const categories = await db.apiCategory.findMany({
          where: { status: "ACTIVE" },
        });
        const matchedCat = categories.find(
          (c) =>
            c.slug === toSlug(normalizedTopic) ||
            c.name.toLowerCase().includes(normalizedTopic) ||
            normalizedTopic.includes(c.name.toLowerCase()) ||
            normalizedTopic.includes(c.slug.replace(/-/g, " "))
        );
        if (matchedCat) {
          resolvedCategorySlug = matchedCat.slug;
        }
      }

      // Check existing internal matches first
      const searchQuery = normalizedTopic || rawQuery || resolvedCategorySlug || "";
      let initialSearch = await searchService.searchApis(
        {
          q: resolvedCategorySlug ? undefined : searchQuery || undefined,
          category: resolvedCategorySlug ?? undefined,
          includeExternal: false,
          verifiedOnly: false,
          page: 1,
          limit: 25,
          sortBy: "relevance",
          sortOrder: "desc",
        },
        { userId: input.userId }
      );

      // Auto-populate empty category or missing topic category when allowed
      if (input.autoDiscover !== false && initialSearch.items.length < 2) {
        if (resolvedCategorySlug) {
          const refreshed = await refreshService.ensureCategoryPopulated(
            resolvedCategorySlug,
            {
              minApis: 4,
              verifyUrls: true,
              safeFetchOptions: deps.safeFetchOptions,
            }
          );
          autoDiscoveredCount = refreshed?.ingestion?.addedCount ?? 0;
        } else if (searchQuery.length >= 2) {
          const dynamicReport = await refreshService.discoverAndPopulateUnknownTopic(
            searchQuery,
            {
              limit: 6,
              verifyUrls: true,
              safeFetchOptions: deps.safeFetchOptions,
            }
          );
          autoDiscoveredCount = dynamicReport.addedCount;
          if (dynamicReport.addedCount > 0 || dynamicReport.categoryCreated) {
            resolvedCategorySlug = dynamicReport.categorySlug;
          }
        }

        if (autoDiscoveredCount > 0) {
          initialSearch = await searchService.searchApis(
            {
              q: resolvedCategorySlug ? undefined : searchQuery || undefined,
              category: resolvedCategorySlug ?? undefined,
              includeExternal: false,
              verifiedOnly: false,
              page: 1,
              limit: 25,
              sortBy: "relevance",
              sortOrder: "desc",
            },
            { userId: input.userId }
          );
        }
      }

      // Optionally supplement with live unpersisted external matches if internal results are still sparse
      let candidateItems = initialSearch.items;
      if (
        candidateItems.length < 3 &&
        input.includeExternal !== false &&
        searchQuery.length >= 2
      ) {
        const supplemented = await searchService.searchApis(
          {
            q: searchQuery,
            category: resolvedCategorySlug ?? undefined,
            includeExternal: true,
            verifiedOnly: false,
            page: 1,
            limit: 15,
            sortBy: "relevance",
            sortOrder: "desc",
          },
          { userId: input.userId }
        );
        candidateItems = supplemented.items;
      }

      if (candidateItems.length === 0) {
        return {
          query: rawQuery || resolvedCategorySlug || "",
          normalizedTopic,
          categorySlug: resolvedCategorySlug,
          autoDiscoveredCount,
          bestMatch: null,
          alternatives: [],
          totalEvaluated: 0,
          knowledgeBaseMeta: {
            scoringMode: "deterministic_weighted_with_telemetry",
            trainedMlModel: false,
            totalExecutionObservations: 0,
            totalFeedbackSignalsUsed: 0,
            explanation:
              "No verified or external providers matched this query after inspecting the catalogue and external directories.",
          },
          emptyReason:
            "No matching API providers could be found or validated for this topic yet. Try a broader term or trigger manual discovery from Categories.",
        };
      }

      // Batch-fetch catalog rows, provider health snapshots, and feedback signals
      const catalogSlugs = candidateItems
        .filter((i) => i.isVerifiedCatalog)
        .map((i) => i.catalogSlug);

      const dbEntries =
        catalogSlugs.length > 0
          ? await db.apiCatalogEntry.findMany({
              where: { slug: { in: catalogSlugs } },
              include: { provider: true, category: true },
            })
          : [];

      const dbEntryBySlug = new Map(dbEntries.map((e) => [e.slug, e]));
      const dbEntryIds = dbEntries.map((e) => e.id);

      const feedbackRows =
        dbEntryIds.length > 0
          ? await db.recommendationFeedback.findMany({
              where: {
                catalogEntryId: { in: dbEntryIds },
              },
              take: 500,
              orderBy: [{ createdAt: "desc" }],
            })
          : [];

      const feedbackStatsByEntryId = new Map<
        string,
        { positive: number; negative: number; selected: number; avgSatisfaction: number | null }
      >();
      for (const fb of feedbackRows) {
        const cur = feedbackStatsByEntryId.get(fb.catalogEntryId) ?? {
          positive: 0,
          negative: 0,
          selected: 0,
          avgSatisfaction: null,
        };
        if (fb.signalType === "HELPFUL") cur.positive += 1;
        else if (fb.signalType === "NOT_HELPFUL") cur.negative += 1;
        else if (fb.signalType === "SELECTED") cur.selected += 1;
        feedbackStatsByEntryId.set(fb.catalogEntryId, cur);
      }

      // Compute provider health in parallel once per distinct providerId
      const providerMetaById = new Map<
        string,
        { id: string; slug: string; name: string }
      >();
      for (const e of dbEntries) {
        if (!providerMetaById.has(e.providerId)) {
          providerMetaById.set(e.providerId, {
            id: e.providerId,
            slug: e.provider.slug,
            name: e.provider.name,
          });
        }
      }
      const healthMap = new Map<
        string,
        Awaited<ReturnType<ProviderHealthService["getProviderHealthSnapshot"]>>
      >();
      await Promise.all(
        [...providerMetaById.values()].map(async (prov) => {
          const snap = await healthService.getProviderHealthSnapshot(prov);
          healthMap.set(prov.id, snap);
        })
      );

      let totalExecutionObservations = 0;
      let totalFeedbackSignalsUsed = 0;

      const scoredCards: Array<{
        card: RecommendedProviderCard;
        isPaidRestricted: boolean;
      }> = [];

      const hasAnyFreeOption = candidateItems.some(
        (c) =>
          c.accessType === "PUBLIC_NO_KEY" ||
          c.accessType === "FREE_TIER" ||
          c.accessType === "FREEMIUM"
      );

      for (const item of candidateItems) {
        const dbRow = dbEntryBySlug.get(item.catalogSlug);
        const healthSnap = dbRow ? healthMap.get(dbRow.providerId) : undefined;
        const fbStats = dbRow
          ? feedbackStatsByEntryId.get(dbRow.id) ?? {
              positive: 0,
              negative: 0,
              selected: 0,
            }
          : { positive: 0, negative: 0, selected: 0 };

        if (healthSnap) totalExecutionObservations += healthSnap.totalObservations;
        totalFeedbackSignalsUsed +=
          fbStats.positive + fbStats.negative + fbStats.selected;

        // 1. Relevance (0-25)
        const relevance = Math.min(25, Math.max(4, Number((item.relevanceScore / 2.2).toFixed(2))));

        // 2. Feature coverage (0-12)
        const featureCount =
          item.availableFeatures.length + item.supportedOperations.length;
        const featureCoverage = Math.min(12, Number((featureCount * 1.5).toFixed(2)));

        // 3. Free availability (0-20)
        const freeAvailability =
          item.accessType === "PAID" && !allowPaid && hasAnyFreeOption
            ? 0
            : ACCESS_FREE_SCORES[item.accessType];

        // 4. Auth friction (0-10)
        const authFriction =
          item.authenticationType === "NONE"
            ? 10
            : item.authenticationType === "API_KEY" ||
                item.authenticationType === "BEARER_TOKEN"
              ? 6
              : item.authenticationType === "OAUTH2" ||
                  item.authenticationType === "CUSTOM_HEADER"
                ? 4
                : 2;

        // 5. Pricing clarity (0-8)
        let pricingClarity = 0;
        if (item.freeTierQuota && item.freeTierQuota !== "Unknown") pricingClarity += 4;
        if (item.paidPlans && item.paidPlans !== "Unknown") pricingClarity += 2;
        if (item.accessType === "PUBLIC_NO_KEY") pricingClarity = Math.max(pricingClarity, 7);

        // 6. Rate limit transparency (0-7)
        const rateLimits =
          item.rateLimits && item.rateLimits !== "Unknown"
            ? 6
            : item.accessType === "PUBLIC_NO_KEY"
              ? 4
              : 1;

        // 7. Documentation quality (0-8)
        let documentationQuality = 0;
        if (item.officialDocumentation) documentationQuality += 3;
        if (item.openApiUrl) documentationQuality += 2.5;
        if (item.endpointUrl) documentationQuality += 1.5;
        if (item.officialSignupUrl || !item.keyRequired) documentationQuality += 1;

        // 8. Measured reliability (0-10)
        let measuredReliability = 5; // neutral when no telemetry exists yet
        if (healthSnap && healthSnap.totalObservations > 0) {
          const baseRel = (healthSnap.successRate ?? 0.5) * 10;
          measuredReliability =
            healthSnap.circuitBreakerState === "OPEN"
              ? 0
              : healthSnap.circuitBreakerState === "HALF_OPEN"
                ? Math.min(4, baseRel)
                : Number(baseRel.toFixed(2));
        }

        // 9. Measured latency (0-5)
        let measuredLatency = 2.5;
        if (healthSnap?.averageLatencyMs != null) {
          if (healthSnap.averageLatencyMs <= 300) measuredLatency = 5;
          else if (healthSnap.averageLatencyMs <= 800) measuredLatency = 4;
          else if (healthSnap.averageLatencyMs <= 2000) measuredLatency = 2.5;
          else measuredLatency = 1;
        }

        // 10. Verification & Knowledge Base Feedback (-10 to +10)
        const verScore =
          item.verificationStatus === "VERIFIED"
            ? 6
            : item.verificationStatus === "PARTIALLY_VERIFIED"
              ? 3.5
              : item.verificationStatus === "DEPRECATED"
                ? -10
                : 0;
        const rawFbBoost =
          fbStats.positive * 1.0 + fbStats.selected * 0.4 - fbStats.negative * 1.5;
        const clampedFbBoost = Math.max(-4, Math.min(4, rawFbBoost));
        const verificationAndFeedback = Number((verScore + clampedFbBoost).toFixed(2));

        let totalScore = Number(
          (
            relevance +
            featureCoverage +
            freeAvailability +
            authFriction +
            pricingClarity +
            rateLimits +
            documentationQuality +
            measuredReliability +
            measuredLatency +
            verificationAndFeedback
          ).toFixed(2)
        );

        // Enforce access preference unless explicit allowPaid=true or no free alternative
        const isPaidRestricted =
          item.accessType === "PAID" && !allowPaid && hasAnyFreeOption;
        if (isPaidRestricted) {
          totalScore = Math.min(totalScore, 45);
        }

        const whyRecommended: string[] = [];
        const advantages: string[] = [];
        const limitations: string[] = [];

        if (item.accessType === "PUBLIC_NO_KEY") {
          whyRecommended.push("Public / No API key required for immediate integration");
          advantages.push("Zero-key setup");
        } else if (item.accessType === "FREE_TIER") {
          whyRecommended.push(
            `Documented free tier (${item.freeTierQuota || "registration required"})`
          );
          advantages.push("Free tier available");
        } else if (item.accessType === "FREEMIUM") {
          whyRecommended.push("Freemium access with documented starter quota");
          advantages.push("Upgradeable freemium plan");
        } else if (item.accessType === "PAID") {
          limitations.push("Paid subscription required; blocked without explicit developer consent");
        } else {
          limitations.push("Access tier & quota not fully verified from directory listing");
        }

        if (item.verificationStatus === "VERIFIED") {
          whyRecommended.push("Verified in MASTER_API curated registry");
          advantages.push("Verified provider metadata");
        } else if (item.verificationStatus === "PARTIALLY_VERIFIED") {
          whyRecommended.push("Official documentation URL verified reachable via HTTPS");
        } else {
          limitations.push("External directory candidate (unverified live limits)");
        }

        if (item.openApiUrl) {
          whyRecommended.push("Provides machine-readable OpenAPI specification");
          advantages.push("OpenAPI spec available");
        }
        if (item.rateLimits && item.rateLimits !== "Unknown") {
          advantages.push(`Rate limit: ${item.rateLimits}`);
        } else {
          limitations.push("Rate limit not documented in registry");
        }
        if (healthSnap && healthSnap.totalObservations > 0) {
          whyRecommended.push(
            `Measured ${Math.round((healthSnap.successRate ?? 0) * 100)}% success rate across ${healthSnap.totalObservations} calls (${healthSnap.averageLatencyMs ?? "?"} ms avg)`
          );
        }
        if (fbStats.positive > 0 || fbStats.selected > 0) {
          whyRecommended.push(
            `Confirmed helpful/selected by developers (${fbStats.positive + fbStats.selected} signals)`
          );
        }

        scoredCards.push({
          isPaidRestricted,
          card: {
            catalogSlug: item.catalogSlug,
            catalogEntryId: dbRow?.id ?? item.id,
            providerId: dbRow?.providerId ?? item.providerSlug,
            providerName: item.providerName,
            providerSlug: item.providerSlug,
            apiName: item.apiName,
            description: item.description,
            categoryName: item.categoryName,
            categorySlug: item.categorySlug,
            accessType: item.accessType,
            authenticationType: item.authenticationType,
            verificationStatus: item.verificationStatus,
            keyRequired: item.keyRequired,
            freeTierQuota: item.freeTierQuota,
            rateLimits: item.rateLimits,
            paidPlans: item.paidPlans,
            documentationUrl: item.officialDocumentation,
            officialWebsite: item.officialWebsite,
            officialSignupUrl: item.officialSignupUrl,
            keyAcquisitionInstructions: item.keyAcquisitionInstructions,
            endpointUrl: item.endpointUrl,
            supportedFeatures: item.availableFeatures,
            totalScore,
            scoreBreakdown: {
              relevance,
              featureCoverage,
              freeAvailability,
              authFriction,
              pricingClarity,
              rateLimits,
              documentationQuality,
              measuredReliability,
              measuredLatency,
              verificationAndFeedback,
            },
            whyRecommended,
            advantages,
            limitations,
            whyRankedLower: null,
            telemetry: {
              healthState: healthSnap?.healthState ?? "UNKNOWN",
              totalObservations: healthSnap?.totalObservations ?? 0,
              successRate: healthSnap?.successRate ?? null,
              averageLatencyMs: healthSnap?.averageLatencyMs ?? null,
              feedbackPositiveCount: fbStats.positive,
              feedbackNegativeCount: fbStats.negative,
              feedbackSelectionCount: fbStats.selected,
            },
          },
        });
      }

      scoredCards.sort((a, b) => {
        if (a.isPaidRestricted !== b.isPaidRestricted) {
          return a.isPaidRestricted ? 1 : -1;
        }
        return b.card.totalScore - a.card.totalScore;
      });

      const bestMatch = scoredCards[0]?.card ?? null;
      const alternatives = scoredCards.slice(1, 1 + maxAlternatives).map((entry) => {
        const card = entry.card;
        if (!bestMatch) return card;

        const reasonsLower: string[] = [];
        if (entry.isPaidRestricted) {
          reasonsLower.push("Requires paid plan while free/free-tier options are available");
        }
        if (
          card.scoreBreakdown.freeAvailability <
          bestMatch.scoreBreakdown.freeAvailability
        ) {
          reasonsLower.push("Higher authentication or pricing barrier than Best Match");
        }
        if (
          card.scoreBreakdown.verificationAndFeedback <
          bestMatch.scoreBreakdown.verificationAndFeedback
        ) {
          reasonsLower.push("Lower verification confidence or feedback score");
        }
        if (card.scoreBreakdown.relevance < bestMatch.scoreBreakdown.relevance) {
          reasonsLower.push("Slightly lower keyword/capability alignment for this query");
        }

        return {
          ...card,
          whyRankedLower:
            reasonsLower[0] ??
            `Scored ${card.totalScore} vs Best Match ${bestMatch.totalScore}`,
        };
      });

      return {
        query: rawQuery || resolvedCategorySlug || "",
        normalizedTopic,
        categorySlug: resolvedCategorySlug,
        autoDiscoveredCount,
        bestMatch,
        alternatives,
        totalEvaluated: scoredCards.length,
        knowledgeBaseMeta: {
          scoringMode: "deterministic_weighted_with_telemetry",
          trainedMlModel: false,
          totalExecutionObservations,
          totalFeedbackSignalsUsed,
          explanation:
            "Ranked deterministically across relevance, free/no-key priority, auth friction, documentation quality, live execution health/latency telemetry, and non-PII developer feedback.",
        },
        emptyReason: null,
      };
    },

    async recordFeedback(input: {
      userId?: string;
      projectId?: string;
      query: string;
      categorySlug?: string;
      catalogEntryId?: string;
      catalogSlug?: string;
      signalType: RecommendationSignalType;
      satisfactionScore?: number;
      notes?: string;
    }) {
      const entry = input.catalogEntryId
        ? await db.apiCatalogEntry.findUnique({ where: { id: input.catalogEntryId } })
        : input.catalogSlug
          ? await db.apiCatalogEntry.findUnique({ where: { slug: input.catalogSlug } })
          : null;

      if (!entry) {
        throw new ApiError(
          404,
          "CATALOG_ENTRY_NOT_FOUND",
          "Catalogue entry for feedback was not found"
        );
      }

      let verifiedProjectId: string | null = null;
      if (input.userId && input.projectId) {
        const owned = await db.project.findFirst({
          where: { id: input.projectId, ownerId: input.userId },
          select: { id: true },
        });
        verifiedProjectId = owned?.id ?? null;
      }

      const normalizedTopic = normalizeTopic(input.query) || entry.slug;

      const row = await db.recommendationFeedback.create({
        data: {
          userId: input.userId ?? null,
          projectId: verifiedProjectId,
          query: input.query.slice(0, 200),
          normalizedTopic: normalizedTopic.slice(0, 120),
          categorySlug: input.categorySlug ?? null,
          catalogEntryId: entry.id,
          providerId: entry.providerId,
          signalType: input.signalType,
          satisfactionScore: input.satisfactionScore ?? null,
          notes: input.notes?.slice(0, 300) ?? null,
        },
      });

      return {
        id: row.id,
        catalogEntryId: row.catalogEntryId,
        signalType: row.signalType,
        createdAt: row.createdAt,
      };
    },
  };
}
