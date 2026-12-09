import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { requireCsrfIfCookieSession } from "../../../middleware/csrfMiddleware";
import { discoveryRateLimiter } from "../../../middleware/rateLimiter";
import { validateBody, validateQuery } from "../../../middleware/validateRequest";
import { createDiscoveryController } from "../controllers/discoveryController";
import { createRecommendationController } from "../controllers/recommendationController";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import {
  compareQuerySchema,
  discoverySearchQuerySchema,
} from "../validators/discoveryValidator";
import {
  discoveryUpdatesQuerySchema,
  recommendationFeedbackSchema,
  recommendApisQuerySchema,
  refreshDiscoveryBodySchema,
} from "../validators/recommendationValidator";

export function createDiscoveryRouter(
  db?: PrismaClient,
  rateLimiter: RequestHandler = discoveryRateLimiter,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
): Router {
  const router = Router();
  const controller = createDiscoveryController(db, deps);
  const recController = createRecommendationController(db, deps);

  router.use(rateLimiter);

  router.get("/status", controller.getStatus);
  router.get("/sources", controller.listSources);
  router.get(
    "/compare",
    validateQuery(compareQuerySchema),
    controller.compareProviders
  );
  router.get(
    "/search",
    validateQuery(discoverySearchQuerySchema),
    controller.search
  );
  router.get("/searches", controller.listSearches);
  router.get("/categories", controller.listDynamicCategories);
  router.get(
    "/recommend",
    validateQuery(recommendApisQuerySchema),
    recController.recommend
  );
  router.post(
    "/recommend",
    requireCsrfIfCookieSession,
    validateBody(recommendApisQuerySchema),
    recController.recommend
  );
  router.post(
    "/feedback",
    requireCsrfIfCookieSession,
    validateBody(recommendationFeedbackSchema),
    recController.recordFeedback
  );
  router.post(
    "/refresh",
    requireCsrfIfCookieSession,
    validateBody(refreshDiscoveryBodySchema),
    recController.refreshBatch
  );
  router.get(
    "/updates",
    validateQuery(discoveryUpdatesQuerySchema),
    recController.listUpdates
  );

  return router;
}
