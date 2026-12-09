import type { PrismaClient } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";

import { prisma as defaultPrisma } from "../../../config/database";
import { ACCESS_COOKIE_NAME } from "../../../utils/cookies";
import { verifyAccessToken } from "../../../utils/crypto";
import { sendSuccess } from "../../../utils/response";
import { createCatalogueRefreshService } from "../services/catalogueRefreshService";
import { createCategoryCoverageService } from "../services/categoryCoverageService";
import { createRecommendationService } from "../services/recommendationService";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import type {
  DiscoveryUpdatesQuery,
  RecommendApisQuery,
  RecommendationFeedbackInput,
  RefreshDiscoveryBody,
} from "../validators/recommendationValidator";

function resolveOptionalUserId(req: Request): string | undefined {
  const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  const authHeader = req.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : undefined;
  const candidate = token || bearer;
  if (!candidate) return undefined;
  try {
    return verifyAccessToken(candidate).sub;
  } catch {
    return undefined;
  }
}

export function createRecommendationController(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  const recommendationService = createRecommendationService(db, deps);
  const refreshService = createCatalogueRefreshService(db, deps);
  const coverageService = createCategoryCoverageService(db);

  return {
    async recommend(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const input = (
          req.method === "POST"
            ? res.locals.validatedBody
            : res.locals.validatedQuery
        ) as RecommendApisQuery;

        const userId = resolveOptionalUserId(req);
        const data = await recommendationService.recommendApis({
          ...input,
          userId,
        });
        sendSuccess(res, data, "Intelligent API recommendations generated");
      } catch (err) {
        next(err);
      }
    },

    async recordFeedback(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const body = res.locals.validatedBody as RecommendationFeedbackInput;
        const userId = resolveOptionalUserId(req);
        const data = await recommendationService.recordFeedback({
          ...body,
          userId,
        });
        sendSuccess(res, data, "Recommendation feedback recorded", 201);
      } catch (err) {
        next(err);
      }
    },

    async refreshBatch(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const body = res.locals.validatedBody as RefreshDiscoveryBody;
        const data = await refreshService.refreshCategoriesNeedingCoverage({
          mode: "manual",
          maxCategories: body.maxCategories,
          minApisPerCategory: body.minApisPerCategory,
          verifyUrls: body.verifyUrls,
          ensureExpansionCategories: body.ensureExpansionCategories,
        });
        sendSuccess(res, data, "Catalogue discovery refresh completed");
      } catch (err) {
        next(err);
      }
    },

    async listUpdates(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as DiscoveryUpdatesQuery;
        const [updates, coverage] = await Promise.all([
          db.providerUpdateHistory.findMany({
            where: query.categorySlug
              ? { categorySlug: query.categorySlug }
              : undefined,
            take: query.limit,
            orderBy: [{ checkedAt: "desc" }],
            include: {
              provider: { select: { name: true, slug: true } },
              catalogEntry: {
                select: {
                  name: true,
                  slug: true,
                  accessType: true,
                  verificationStatus: true,
                },
              },
            },
          }),
          coverageService.listAllCategoryCoverage(),
        ]);

        sendSuccess(
          res,
          { updates, coverage },
          "Discovery update history retrieved successfully"
        );
      } catch (err) {
        next(err);
      }
    },
  };
}
