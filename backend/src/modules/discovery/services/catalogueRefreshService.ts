import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ApiError } from "../../../utils/ApiError";
import { logger } from "../../../utils/logger";
import type { RawDiscoveredApi, SafeFetchOptions } from "../types/discoveryTypes";
import {
  createCatalogueIngestionService,
  type IngestionRunReport,
} from "./catalogueIngestionService";
import {
  type CategoryCoverageMetrics,
  createCategoryCoverageService,
  ensureEcosystemCategories,
} from "./categoryCoverageService";

const CATEGORY_REFRESH_COOLDOWN_MS = 15 * 1000;

export interface CategoryRefreshResult {
  categorySlug: string;
  categoryName: string;
  mode: "auto" | "manual";
  skippedCooldown: boolean;
  ingestion: IngestionRunReport | null;
  urlValidation: { checkedCount: number; failedCount: number };
  coverageBefore: CategoryCoverageMetrics | null;
  coverageAfter: CategoryCoverageMetrics | null;
}

export interface BatchRefreshResult {
  mode: "auto" | "manual";
  startedAt: string;
  completedAt: string;
  categoriesProcessed: number;
  totalAddedApis: number;
  totalUpdatedApis: number;
  skippedDueToLock: boolean;
  results: CategoryRefreshResult[];
}

export function createCatalogueRefreshService(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  const coverageService = createCategoryCoverageService(db);
  const ingestionService = createCatalogueIngestionService(db, {
    safeFetchOptions: deps.safeFetchOptions,
  });

  const lastCategoryRefreshAt = new Map<string, number>();
  let batchRefreshInFlight = false;
  let schedulerTimer: NodeJS.Timeout | null = null;

  return {
    async refreshCategory(
      slug: string,
      options: {
        mode?: "auto" | "manual";
        limit?: number;
        verifyUrls?: boolean;
        validateExisting?: boolean;
        force?: boolean;
        safeFetchOptions?: SafeFetchOptions;
        discoveryItemsOverride?: RawDiscoveredApi[];
      } = {}
    ): Promise<CategoryRefreshResult> {
      const category = await db.apiCategory.findUnique({ where: { slug } });
      if (!category) {
        throw new ApiError(404, "CATEGORY_NOT_FOUND", "API category was not found");
      }

      const mode = options.mode ?? "manual";
      const now = Date.now();
      const lastRun = lastCategoryRefreshAt.get(slug) ?? 0;

      const coverageBefore = await coverageService.getCoverageBySlug(slug);

      // Avoid spamming external directories inside tight cooldown windows unless empty or forced
      if (
        !options.force &&
        !options.discoveryItemsOverride &&
        coverageBefore &&
        coverageBefore.totalDiscoveredApis > 0 &&
        now - lastRun < CATEGORY_REFRESH_COOLDOWN_MS
      ) {
        return {
          categorySlug: slug,
          categoryName: category.name,
          mode,
          skippedCooldown: true,
          ingestion: null,
          urlValidation: { checkedCount: 0, failedCount: 0 },
          coverageBefore,
          coverageAfter: coverageBefore,
        };
      }

      lastCategoryRefreshAt.set(slug, now);

      const ingestion = await ingestionService.populateCategory(slug, {
        limit: options.limit ?? 6,
        verifyUrls: options.verifyUrls ?? true,
        createCategoryIfMissing: false,
        safeFetchOptions: options.safeFetchOptions,
        discoveryItemsOverride: options.discoveryItemsOverride,
      });

      const urlValidation =
        options.validateExisting !== false && !options.discoveryItemsOverride
          ? await ingestionService.validateExistingCategoryEntries(category.id, {
              limit: 4,
              safeFetchOptions: options.safeFetchOptions,
            })
          : { checkedCount: 0, failedCount: 0 };

      const coverageAfter = await coverageService.getCoverageBySlug(slug);

      return {
        categorySlug: slug,
        categoryName: category.name,
        mode,
        skippedCooldown: false,
        ingestion,
        urlValidation,
        coverageBefore,
        coverageAfter,
      };
    },

    async ensureCategoryPopulated(
      slug: string,
      options: {
        minApis?: number;
        verifyUrls?: boolean;
        safeFetchOptions?: SafeFetchOptions;
        discoveryItemsOverride?: RawDiscoveredApi[];
      } = {}
    ): Promise<CategoryRefreshResult | null> {
      const coverage = await coverageService.getCoverageBySlug(slug);
      if (!coverage) return null;
      const minApis = options.minApis ?? 1;
      if (coverage.totalDiscoveredApis >= minApis) {
        return null;
      }
      return this.refreshCategory(slug, {
        mode: "auto",
        limit: Math.max(6, minApis),
        verifyUrls: options.verifyUrls ?? true,
        validateExisting: false,
        force: true,
        safeFetchOptions: options.safeFetchOptions,
        discoveryItemsOverride: options.discoveryItemsOverride,
      });
    },

    async discoverAndPopulateUnknownTopic(
      topicQuery: string,
      options: {
        limit?: number;
        verifyUrls?: boolean;
        safeFetchOptions?: SafeFetchOptions;
        discoveryItemsOverride?: RawDiscoveredApi[];
      } = {}
    ): Promise<IngestionRunReport> {
      return ingestionService.populateCategory(topicQuery, {
        limit: options.limit ?? 8,
        verifyUrls: options.verifyUrls ?? true,
        createCategoryIfMissing: true,
        safeFetchOptions: options.safeFetchOptions,
        discoveryItemsOverride: options.discoveryItemsOverride,
      });
    },

    async refreshCategoriesNeedingCoverage(options: {
      mode?: "auto" | "manual";
      maxCategories?: number;
      minApisPerCategory?: number;
      verifyUrls?: boolean;
      ensureExpansionCategories?: boolean;
      safeFetchOptions?: SafeFetchOptions;
    } = {}): Promise<BatchRefreshResult> {
      const startedAt = new Date().toISOString();
      const mode = options.mode ?? "manual";

      if (batchRefreshInFlight) {
        return {
          mode,
          startedAt,
          completedAt: new Date().toISOString(),
          categoriesProcessed: 0,
          totalAddedApis: 0,
          totalUpdatedApis: 0,
          skippedDueToLock: true,
          results: [],
        };
      }

      batchRefreshInFlight = true;
      let acquiredPgAdvisoryLock = false;
      const hasRawQuery = typeof (db as unknown as { $queryRaw?: unknown }).$queryRaw === "function";
      try {
        if (hasRawQuery) {
          try {
            const lockRows = await db.$queryRaw<Array<{ locked: boolean }>>`
              SELECT pg_try_advisory_lock(74839201) AS locked
            `;
            acquiredPgAdvisoryLock = Boolean(lockRows[0]?.locked);
            if (!acquiredPgAdvisoryLock) {
              return {
                mode,
                startedAt,
                completedAt: new Date().toISOString(),
                categoriesProcessed: 0,
                totalAddedApis: 0,
                totalUpdatedApis: 0,
                skippedDueToLock: true,
                results: [],
              };
            }
          } catch {
            // Non-PostgreSQL or mock adapter; local process lock remains active
          }
        }

        if (options.ensureExpansionCategories) {
          await ensureEcosystemCategories(db);
        }

        const needing = await coverageService.identifyCategoriesNeedingDiscovery({
          minApisThreshold: options.minApisPerCategory ?? 3,
          staleHours: 24,
        });

        const targets = needing.slice(0, options.maxCategories ?? 4);
        const results: CategoryRefreshResult[] = [];
        let totalAddedApis = 0;
        let totalUpdatedApis = 0;

        for (const target of targets) {
          try {
            const res = await this.refreshCategory(target.categorySlug, {
              mode,
              limit: target.totalDiscoveredApis === 0 ? 6 : 4,
              verifyUrls: options.verifyUrls ?? true,
              validateExisting: true,
              force: mode === "manual",
              safeFetchOptions: options.safeFetchOptions,
            });
            results.push(res);
            totalAddedApis += res.ingestion?.addedCount ?? 0;
            totalUpdatedApis += res.ingestion?.updatedCount ?? 0;
          } catch (err) {
            logger.warn("discovery.batch_category_refresh_failed", {
              categorySlug: target.categorySlug,
              error: err instanceof Error ? err.message : "Unknown refresh error",
            });
          }
        }

        return {
          mode,
          startedAt,
          completedAt: new Date().toISOString(),
          categoriesProcessed: results.length,
          totalAddedApis,
          totalUpdatedApis,
          skippedDueToLock: false,
          results,
        };
      } finally {
        if (acquiredPgAdvisoryLock && hasRawQuery) {
          await db.$queryRaw`SELECT pg_advisory_unlock(74839201)`.catch(() => null);
        }
        batchRefreshInFlight = false;
      }
    },

    startScheduledRefreshLoop(options: {
      intervalMs?: number;
      runInitialEmptyFill?: boolean;
    } = {}): void {
      if (schedulerTimer) return;
      const intervalMs = options.intervalMs ?? 15 * 60 * 1000;
      if (intervalMs <= 0) return;

      if (options.runInitialEmptyFill) {
        setTimeout(() => {
          void this.refreshCategoriesNeedingCoverage({
            mode: "auto",
            maxCategories: 3,
            minApisPerCategory: 3,
            verifyUrls: true,
            ensureExpansionCategories: false,
          }).catch((err) => {
            logger.warn("discovery.initial_auto_refresh_failed", {
              error: err instanceof Error ? err.message : "Initial refresh failed",
            });
          });
        }, 4000).unref();
      }

      schedulerTimer = setInterval(() => {
        void this.refreshCategoriesNeedingCoverage({
          mode: "auto",
          maxCategories: 3,
          minApisPerCategory: 3,
          verifyUrls: true,
        }).catch((err) => {
          logger.warn("discovery.scheduled_refresh_failed", {
            error: err instanceof Error ? err.message : "Scheduled refresh failed",
          });
        });
      }, intervalMs);
      schedulerTimer.unref();

      logger.info("discovery.scheduler_started", { intervalMs });
    },

    stopScheduledRefreshLoop(): void {
      if (schedulerTimer) {
        clearInterval(schedulerTimer);
        schedulerTimer = null;
        logger.info("discovery.scheduler_stopped", {});
      }
    },
  };
}
