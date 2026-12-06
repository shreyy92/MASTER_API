import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { createApiKeyController } from "../controllers/apiKeyController";
import { requireAuth } from "../middleware/authMiddleware";
import { requireCsrf } from "../middleware/csrfMiddleware";
import { keyMutationRateLimiter } from "../middleware/rateLimiter";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../middleware/validateRequest";
import { createApiKeyService } from "../services/apiKeyService";
import {
  createApiKeySchema,
  keyIdParamSchema,
  listKeysQuerySchema,
  rotateApiKeySchema,
  updateApiKeySchema,
} from "../validators/apiKeyValidator";

export function createKeyRouter(
  db?: PrismaClient,
  keyRateLimiter: RequestHandler = keyMutationRateLimiter
): Router {
  const router = Router();
  const apiKeyService = createApiKeyService(db);
  const controller = createApiKeyController(apiKeyService);

  router.use(requireAuth);

  router.get("/", validateQuery(listKeysQuerySchema), controller.list);
  router.post(
    "/",
    keyRateLimiter,
    requireCsrf,
    validateBody(createApiKeySchema),
    controller.create
  );
  router.get("/:id", validateParams(keyIdParamSchema), controller.getById);
  router.patch(
    "/:id",
    requireCsrf,
    validateParams(keyIdParamSchema),
    validateBody(updateApiKeySchema),
    controller.update
  );
  router.post(
    "/:id/revoke",
    requireCsrf,
    validateParams(keyIdParamSchema),
    controller.revoke
  );
  router.post(
    "/:id/rotate",
    keyRateLimiter,
    requireCsrf,
    validateParams(keyIdParamSchema),
    validateBody(rotateApiKeySchema),
    controller.rotate
  );

  return router;
}
