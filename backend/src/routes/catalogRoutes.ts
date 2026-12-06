import type { PrismaClient } from "@prisma/client";
import { Router } from "express";

import { createCatalogController } from "../controllers/catalogController";
import { validateParams, validateQuery } from "../middleware/validateRequest";
import { createCatalogService } from "../services/catalogService";
import {
  catalogSlugParamSchema,
  listCatalogQuerySchema,
} from "../validators/catalogValidator";

export function createCatalogRouter(db?: PrismaClient): Router {
  const router = Router();
  const catalogService = createCatalogService(db);
  const controller = createCatalogController(catalogService);

  router.get("/", validateQuery(listCatalogQuerySchema), controller.list);
  // Keep /search before /:slug so "search" is never matched as an entry slug
  router.get(
    "/search",
    validateQuery(listCatalogQuerySchema),
    controller.search
  );
  router.get(
    "/:slug",
    validateParams(catalogSlugParamSchema),
    controller.getBySlug
  );

  return router;
}

export default createCatalogRouter();
