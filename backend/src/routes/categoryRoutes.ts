import type { PrismaClient } from "@prisma/client";
import { Router } from "express";

import { createCategoryController } from "../controllers/categoryController";
import { validateParams, validateQuery } from "../middleware/validateRequest";
import { createCategoryService } from "../services/categoryService";
import { listCatalogQuerySchema } from "../validators/catalogValidator";
import {
  listCategoriesQuerySchema,
  slugParamSchema,
} from "../validators/categoryValidator";

export function createCategoryRouter(db?: PrismaClient): Router {
  const router = Router();
  const categoryService = createCategoryService(db);
  const controller = createCategoryController(categoryService);

  router.get("/", validateQuery(listCategoriesQuerySchema), controller.list);
  router.get("/:slug", validateParams(slugParamSchema), controller.getBySlug);
  router.get(
    "/:slug/apis",
    validateParams(slugParamSchema),
    validateQuery(listCatalogQuerySchema),
    controller.listApis
  );

  return router;
}

export default createCategoryRouter();
