import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { requireApiKey } from "../../../middleware/apiKeyAuth";
import { requireAuth } from "../../../middleware/authMiddleware";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../../middleware/validateRequest";
import type { SafeFetchOptions } from "../../discovery/types/discoveryTypes";
import { createExecutionController } from "../controllers/executionController";
import type { SecretResolver } from "../providers/providerConfigService";
import { createExecutionService } from "../services/executionService";
import {
  executeCatalogSlugParamSchema,
  executeRequestBodySchema,
  usageQuerySchema,
} from "../validators/executionValidator";

export interface ExecutionRouterOptions {
  db?: PrismaClient;
  executeRateLimiter?: RequestHandler;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
}

export function createExecutionRouter(
  options: ExecutionRouterOptions = {}
): {
  executeRouter: Router;
  usageRouter: Router;
} {
  const executionService = createExecutionService({
    db: options.db,
    secretResolver: options.secretResolver,
    safeFetchOptions: options.safeFetchOptions,
  });
  const controller = createExecutionController(executionService);

  const executeRouter = Router();

  // Safe read-only metadata describing executable catalogue entries and operations (no secrets)
  executeRouter.get("/catalog", controller.listExecutableCatalog);

  // Explicit catalogue-entry execution protected by mandatory ma_live_ API key + api:execute scope
  executeRouter.post(
    "/:catalogSlug",
    ...(options.executeRateLimiter ? [options.executeRateLimiter] : []),
    requireApiKey({ requiredScopes: ["api:execute"], db: options.db }),
    validateParams(executeCatalogSlugParamSchema),
    validateBody(executeRequestBodySchema),
    controller.execute
  );

  // User-scoped execution telemetry & history endpoints (session authenticated)
  const usageRouter = Router();
  usageRouter.use(requireAuth);
  usageRouter.get(
    "/summary",
    validateQuery(usageQuerySchema),
    controller.getUsageSummary
  );

  return { executeRouter, usageRouter };
}
