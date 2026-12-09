import type { PrismaClient } from "@prisma/client";
import { Router } from "express";

import { createCategoryController } from "../controllers/categoryController";
import { requireCsrfIfCookieSession } from "../middleware/csrfMiddleware";
import { discoveryRateLimiter } from "../middleware/rateLimiter";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validateRequest";
import type { SafeFetchOptions } from "../modules/discovery/types/discoveryTypes";
import { createCategoryService } from "../services/categoryService";
import { listCatalogQuerySchema } from "../validators/catalogValidator";
import {
  discoverCategoryBodySchema,
  getCategoryDetailQuerySchema,
  listCategoriesQuerySchema,
  slugParamSchema,
} from "../validators/categoryValidator";

export function createCategoryRouter(
  db?: PrismaClient,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
): Router {
  const router = Router();
  const categoryService = createCategoryService(db, deps);
  const controller = createCategoryController(categoryService);

  router.get("/", validateQuery(listCategoriesQuerySchema), controller.list);
  router.post(
    "/discover",
    discoveryRateLimiter,
    requireCsrfIfCookieSession,
    validateBody(discoverCategoryBodySchema),
    controller.discoverTopic
  );
  router.get(
    "/:slug",
    validateParams(slugParamSchema),
    validateQuery(getCategoryDetailQuerySchema),
    controller.getBySlug
  );
  router.post(
    "/:slug/refresh",
    discoveryRateLimiter,
    requireCsrfIfCookieSession,
    validateParams(slugParamSchema),
    controller.refresh
  );
  router.get(
    "/:slug/apis",
    validateParams(slugParamSchema),
    validateQuery(listCatalogQuerySchema),
    controller.listApis
  );

  return router;
}

export default createCategoryRouter();
