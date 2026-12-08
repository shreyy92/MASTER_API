import type { PrismaClient } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";

import { prisma as defaultPrisma } from "../../../config/database";
import { ACCESS_COOKIE_NAME } from "../../../utils/cookies";
import { verifyAccessToken } from "../../../utils/crypto";
import { sendSuccess } from "../../../utils/response";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import { createComparisonService } from "../services/comparisonService";
import { createDiscoveryEngineService } from "../services/discoveryEngineService";
import { createDiscoverySearchService } from "../services/discoverySearchService";
import { createDiscoverySourceService } from "../sources/discoverySourceService";
import type {
  CompareQueryInput,
  DiscoverySearchQuery,
} from "../validators/discoveryValidator";

function resolveOptionalUserId(req: Request): string | undefined {
  if (req.user?.id) return req.user.id;
  const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  if (!token) return undefined;
  try {
    return verifyAccessToken(token).sub;
  } catch {
    return undefined;
  }
}

export function createDiscoveryController(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  const engine = createDiscoveryEngineService(db);
  const sourceService = createDiscoverySourceService(db);
  const comparisonService = createComparisonService(db);
  const searchService = createDiscoverySearchService(db, {
    safeFetchOptions: deps.safeFetchOptions,
  });

  return {
    async getStatus(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const snapshot = await engine.getDiscoveryStatusSnapshot();
        sendSuccess(res, snapshot, "Discovery and catalogue status retrieved");
      } catch (err) {
        next(err);
      }
    },

    async listSources(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const sources = await sourceService.listSources({ enabledOnly: true });
        sendSuccess(
          res,
          {
            items: sources.map((s) => ({
              id: s.id,
              name: s.name,
              slug: s.slug,
              sourceType: s.sourceType,
              documentationUrl: s.documentationUrl,
              licenseName: s.licenseName,
              trustLevel: s.trustLevel,
              lastRunAt: s.lastRunAt,
              lastSuccessfulRunAt: s.lastSuccessfulRunAt,
            })),
          },
          "Enabled discovery sources retrieved"
        );
      } catch (err) {
        next(err);
      }
    },

    async compareProviders(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as CompareQueryInput;
        const slugs = query.slugs
          ? query.slugs
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

        const comparison = await comparisonService.compareProviders({
          search: query.search,
          category: query.category,
          slugs,
          limit: query.limit,
        });

        sendSuccess(res, comparison, "Provider comparison retrieved");
      } catch (err) {
        next(err);
      }
    },

    async search(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as DiscoverySearchQuery;
        const userId = resolveOptionalUserId(req);
        const result = await searchService.searchApis(query, { userId });
        sendSuccess(res, result, "API discovery search results retrieved");
      } catch (err) {
        next(err);
      }
    },

    async listSearches(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const userId = resolveOptionalUserId(req);
        const result = await searchService.getSearchSuggestionsAndHistory(userId);
        sendSuccess(res, result, "Discovery search suggestions and history retrieved");
      } catch (err) {
        next(err);
      }
    },

    async listDynamicCategories(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const result = await searchService.getDynamicCategories();
        sendSuccess(res, result, "Dynamic API categories retrieved");
      } catch (err) {
        next(err);
      }
    },
  };
}
