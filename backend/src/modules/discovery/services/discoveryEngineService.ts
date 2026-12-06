import type { CandidateReviewStatus, PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ApiError } from "../../../utils/ApiError";
import { getDiscoveryAdapter } from "../adapters/sourceAdapter";
import { normalizeDiscoveredCandidate } from "../normalizers/candidateNormalizer";
import { createDuplicateDetector } from "../normalizers/duplicateDetector";
import { createDiscoverySourceService } from "../sources/discoverySourceService";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import { createVerificationEngine } from "../verifiers/verificationEngine";

export interface RunDiscoveryInput {
  sourceSlug: string;
  limit?: number;
  categoryFilter?: string;
  verifyImmediately?: boolean;
  rawPayloadOverride?: string;
  safeFetchOptions?: SafeFetchOptions;
}

export interface RunDiscoverySummary {
  runId: string;
  sourceSlug: string;
  status: "COMPLETED" | "PARTIAL" | "FAILED";
  discoveredCount: number;
  normalizedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  verifiedCount: number;
  candidateIds: string[];
  errorSummary: string | null;
}

export function createDiscoveryEngineService(db: PrismaClient = defaultPrisma) {
  const sourceService = createDiscoverySourceService(db);
  const duplicateDetector = createDuplicateDetector(db);
  const verificationEngine = createVerificationEngine(db);

  return {
    async runDiscoveryForSource(
      input: RunDiscoveryInput
    ): Promise<RunDiscoverySummary> {
      const source = await sourceService.getEnabledSourceBySlugOrThrow(
        input.sourceSlug
      );

      // Concurrency protection: block overlapping RUNNING job against same source
      const existingRunning = await db.discoveryRun.findFirst({
        where: { sourceId: source.id, status: "RUNNING" },
      });
      if (existingRunning) {
        throw new ApiError(
          409,
          "DISCOVERY_RUN_CONFLICT",
          `A discovery run (${existingRunning.id}) is already in progress for "${source.slug}"`
        );
      }

      const startedAt = new Date();
      const run = await db.discoveryRun.create({
        data: {
          sourceId: source.id,
          status: "RUNNING",
          categoryFilter: input.categoryFilter ?? null,
          startedAt,
        },
      });

      await db.discoverySource.update({
        where: { id: source.id },
        data: { lastRunAt: startedAt },
      });

      const candidateIds: string[] = [];
      let discoveredCount = 0;
      let normalizedCount = 0;
      let duplicateCount = 0;
      let rejectedCount = 0;
      let verifiedCount = 0;
      const itemErrors: string[] = [];

      try {
        const adapter = getDiscoveryAdapter(source.adapterType);
        const rawItems = await adapter.discover({
          source,
          limit: input.limit ?? 25,
          categoryFilter: input.categoryFilter,
          rawPayloadOverride: input.rawPayloadOverride,
          safeFetchOptions: input.safeFetchOptions,
        });

        discoveredCount = rawItems.length;

        for (const rawItem of rawItems) {
          try {
            const normalized = normalizeDiscoveredCandidate(rawItem, {
              sourceType: source.sourceType,
              trustLevel: source.trustLevel,
            });
            normalizedCount += 1;

            const dup = await duplicateDetector.detectDuplicate(normalized);
            const reviewStatus: CandidateReviewStatus = dup.isDuplicate
              ? "DUPLICATE"
              : "NEEDS_REVIEW";

            if (dup.isDuplicate) {
              duplicateCount += 1;
            }

            const candidate = await db.discoveredCandidate.create({
              data: {
                discoveryRunId: run.id,
                sourceId: source.id,
                providerName: normalized.providerName,
                providerSlug: normalized.providerSlug,
                providerDomain: normalized.providerDomain,
                apiName: normalized.apiName,
                apiSlug: normalized.apiSlug,
                description: normalized.description,
                documentationUrl: normalized.documentationUrl,
                websiteUrl: normalized.websiteUrl,
                baseUrl: normalized.baseUrl,
                openApiUrl: normalized.openApiUrl,
                categorySuggestion: normalized.categorySuggestion,
                tags: normalized.tags,
                capabilities: normalized.capabilities,
                authenticationType: normalized.authenticationType,
                accessType: normalized.accessType,
                rateLimit: normalized.rateLimit,
                freeTierLimit: normalized.freeTierLimit,
                pricingDescription: normalized.pricingDescription,
                supportedRegions: normalized.supportedRegions,
                termsUrl: normalized.termsUrl,
                privacyUrl: normalized.privacyUrl,
                licenseName: normalized.licenseName,
                verificationStatus: "UNVERIFIED",
                verificationConfidence: 0,
                reviewStatus,
                duplicateOfCandidateId: dup.duplicateOfCandidateId,
                duplicateOfCatalogId: dup.duplicateOfCatalogId,
                duplicateKind: dup.matchKind,
                reviewNotes: dup.reason,
              },
            });

            for (const ev of normalized.evidence) {
              await db.discoveryEvidence.create({
                data: {
                  candidateId: candidate.id,
                  fieldName: ev.fieldName,
                  extractedValue: ev.extractedValue,
                  sourceUrl: ev.sourceUrl,
                  sourceType: ev.sourceType,
                  evidenceType: ev.evidenceType,
                  confidence: ev.confidence,
                },
              });
            }

            candidateIds.push(candidate.id);

            if (input.verifyImmediately && !dup.isDuplicate) {
              const ver = await verificationEngine.verifyCandidate(candidate.id, {
                safeFetchOptions: input.safeFetchOptions,
              });
              if (ver.verificationStatus === "VERIFIED") {
                verifiedCount += 1;
              }
            }
          } catch (itemErr) {
            rejectedCount += 1;
            itemErrors.push(
              itemErr instanceof Error ? itemErr.message : "Item processing error"
            );
          }
        }

        const completedAt = new Date();
        const finalStatus =
          itemErrors.length > 0 && normalizedCount === 0
            ? "FAILED"
            : itemErrors.length > 0
              ? "PARTIAL"
              : "COMPLETED";
        const errorSummary =
          itemErrors.length > 0 ? itemErrors.slice(0, 5).join("; ") : null;

        await db.discoveryRun.update({
          where: { id: run.id },
          data: {
            status: finalStatus,
            completedAt,
            discoveredCount,
            normalizedCount,
            duplicateCount,
            rejectedCount,
            errorSummary,
          },
        });

        if (finalStatus !== "FAILED") {
          await db.discoverySource.update({
            where: { id: source.id },
            data: { lastSuccessfulRunAt: completedAt },
          });
        }

        return {
          runId: run.id,
          sourceSlug: source.slug,
          status: finalStatus,
          discoveredCount,
          normalizedCount,
          duplicateCount,
          rejectedCount,
          verifiedCount,
          candidateIds,
          errorSummary,
        };
      } catch (err) {
        const completedAt = new Date();
        const message =
          err instanceof Error ? err.message : "Discovery source execution failed";

        await db.discoveryRun.update({
          where: { id: run.id },
          data: {
            status: "FAILED",
            completedAt,
            discoveredCount,
            normalizedCount,
            duplicateCount,
            rejectedCount,
            errorSummary: message,
          },
        });

        throw new ApiError(502, "DISCOVERY_RUN_FAILED", message);
      }
    },

    async reverifyPendingOrFailed(options: {
      limit?: number;
      safeFetchOptions?: SafeFetchOptions;
    } = {}) {
      const candidates = await db.discoveredCandidate.findMany({
        where: {
          reviewStatus: { in: ["PENDING", "NEEDS_REVIEW"] },
          verificationStatus: { in: ["UNVERIFIED", "FAILED", "STALE"] },
        },
        take: options.limit ?? 20,
      });

      const results = [];
      for (const cand of candidates) {
        results.push(
          await verificationEngine.verifyCandidate(cand.id, {
            safeFetchOptions: options.safeFetchOptions,
          })
        );
      }
      return results;
    },

    async getDiscoveryStatusSnapshot() {
      const [
        totalCatalogApis,
        verifiedCatalogApis,
        staleCatalogApis,
        publicNoKeyApis,
        freeTierApis,
        freemiumApis,
        paidApis,
        unknownAccessApis,
        totalProviders,
        enabledSourcesCount,
        totalRunsCount,
        latestCompletedRun,
        totalCandidates,
        candidatesAwaitingReview,
        verifiedCandidates,
        duplicateCandidates,
      ] = await Promise.all([
        db.apiCatalogEntry.count(),
        db.apiCatalogEntry.count({ where: { verificationStatus: "VERIFIED" } }),
        db.apiCatalogEntry.count({ where: { verificationStatus: "STALE" } }),
        db.apiCatalogEntry.count({ where: { accessType: "PUBLIC_NO_KEY" } }),
        db.apiCatalogEntry.count({ where: { accessType: "FREE_TIER" } }),
        db.apiCatalogEntry.count({ where: { accessType: "FREEMIUM" } }),
        db.apiCatalogEntry.count({ where: { accessType: "PAID" } }),
        db.apiCatalogEntry.count({ where: { accessType: "UNKNOWN" } }),
        db.apiProvider.count(),
        db.discoverySource.count({ where: { enabled: true } }),
        db.discoveryRun.count(),
        db.discoveryRun.findMany({
          where: { status: { in: ["COMPLETED", "PARTIAL"] } },
          orderBy: [{ completedAt: "desc" }],
          take: 1,
        }),
        db.discoveredCandidate.count(),
        db.discoveredCandidate.count({
          where: { reviewStatus: { in: ["PENDING", "NEEDS_REVIEW"] } },
        }),
        db.discoveredCandidate.count({
          where: { verificationStatus: "VERIFIED" },
        }),
        db.discoveredCandidate.count({
          where: { reviewStatus: "DUPLICATE" },
        }),
      ]);

      return {
        catalogStats: {
          totalApis: totalCatalogApis,
          verifiedApis: verifiedCatalogApis,
          staleApis: staleCatalogApis,
          totalProviders,
          publicNoKeyApis,
          freeTierApis: freeTierApis + freemiumApis,
          freemiumApis,
          paidApis,
          unknownAccessApis,
        },
        discoveryStats: {
          enabledSources: enabledSourcesCount,
          totalRuns: totalRunsCount,
          lastDiscoveryUpdate:
            latestCompletedRun[0]?.completedAt?.toISOString() ?? null,
          totalCandidates,
          candidatesAwaitingReview,
          verifiedCandidates,
          duplicateCandidates,
        },
      };
    },
  };
}
