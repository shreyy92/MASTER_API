import type { PrismaClient } from "@prisma/client";
import { Router } from "express";

import { createProviderController } from "../controllers/providerController";
import { validateParams, validateQuery } from "../middleware/validateRequest";
import { createProviderService } from "../services/providerService";
import { listCatalogQuerySchema } from "../validators/catalogValidator";
import {
  listProvidersQuerySchema,
  providerSlugParamSchema,
} from "../validators/providerValidator";

export function createProviderRouter(db?: PrismaClient): Router {
  const router = Router();
  const providerService = createProviderService(db);
  const controller = createProviderController(providerService);

  router.get("/", validateQuery(listProvidersQuerySchema), controller.list);
  router.get(
    "/:slug",
    validateParams(providerSlugParamSchema),
    controller.getBySlug
  );
  router.get(
    "/:slug/apis",
    validateParams(providerSlugParamSchema),
    validateQuery(listCatalogQuerySchema),
    controller.listApis
  );

  return router;
}

export default createProviderRouter();
