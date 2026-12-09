import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { requireAuth } from "../../middleware/authMiddleware";
import { requireCsrf } from "../../middleware/csrfMiddleware";
import { keyMutationRateLimiter } from "../../middleware/rateLimiter";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../middleware/validateRequest";
import { createCredentialController } from "./credentialController";
import {
  credentialIdParamSchema,
  listCredentialsQuerySchema,
  setupOverviewQuerySchema,
  upsertCredentialSchema,
} from "./credentialValidator";
import { createProviderCredentialService } from "./providerCredentialService";

export function createCredentialRouter(
  db?: PrismaClient,
  mutationLimiter: RequestHandler = keyMutationRateLimiter
): Router {
  const router = Router();
  const service = createProviderCredentialService(db);
  const controller = createCredentialController(service);

  router.use(requireAuth);

  router.get("/", validateQuery(listCredentialsQuerySchema), controller.list);
  router.get(
    "/providers",
    validateQuery(setupOverviewQuerySchema),
    controller.setupOverview
  );
  router.post(
    "/",
    mutationLimiter,
    requireCsrf,
    validateBody(upsertCredentialSchema),
    controller.upsert
  );
  router.post(
    "/:id/reveal",
    mutationLimiter,
    requireCsrf,
    validateParams(credentialIdParamSchema),
    controller.reveal
  );
  router.delete(
    "/:id",
    requireCsrf,
    validateParams(credentialIdParamSchema),
    controller.remove
  );

  return router;
}
