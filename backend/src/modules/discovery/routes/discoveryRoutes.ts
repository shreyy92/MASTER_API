import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { discoveryRateLimiter } from "../../../middleware/rateLimiter";
import { validateQuery } from "../../../middleware/validateRequest";
import { createDiscoveryController } from "../controllers/discoveryController";
import type { SafeFetchOptions } from "../types/discoveryTypes";
import {
  compareQuerySchema,
  discoverySearchQuerySchema,
} from "../validators/discoveryValidator";

export function createDiscoveryRouter(
  db?: PrismaClient,
  rateLimiter: RequestHandler = discoveryRateLimiter,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
): Router {
  const router = Router();
  const controller = createDiscoveryController(db, deps);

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

  return router;
}
