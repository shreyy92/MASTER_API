import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { requireApiKey } from "../../middleware/apiKeyAuth";
import { requireAuth } from "../../middleware/authMiddleware";
import { requireCsrf } from "../../middleware/csrfMiddleware";
import { executionRateLimiter } from "../../middleware/rateLimiter";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../middleware/validateRequest";
import type { SafeFetchOptions } from "../discovery/types/discoveryTypes";
import type { SecretResolver } from "../execution/providers/providerConfigService";
import type { CircuitBreakerConfig } from "../routing/health/providerHealthService";
import { createRoutingService } from "../routing/services/routingService";
import { createUnifiedApiService } from "./unifiedApiService";
import { createUnifiedController } from "./unifiedController";
import {
  createUnifiedApiSchema,
  listUnifiedApisQuerySchema,
  unifiedApiIdParamSchema,
  unifiedPreviewQuerySchema,
  unifiedRuntimeBodySchema,
  updateUnifiedApiSchema,
} from "./unifiedValidator";

export interface UnifiedRouterOptions {
  db?: PrismaClient;
  executeRateLimiter?: RequestHandler;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
  routingService?: ReturnType<typeof createRoutingService>;
}

export function createUnifiedRouters(options: UnifiedRouterOptions = {}): {
  unifiedManagementRouter: Router;
  unifiedRuntimeRouter: Router;
} {
  const routingService =
    options.routingService ??
    createRoutingService({
      db: options.db,
      secretResolver: options.secretResolver,
      safeFetchOptions: options.safeFetchOptions,
      circuitBreakerConfig: options.circuitBreakerConfig,
    });

  const service = createUnifiedApiService(options.db, { routingService });
  const controller = createUnifiedController(service);

  const unifiedManagementRouter = Router();
  unifiedManagementRouter.use(requireAuth);

  unifiedManagementRouter.get(
    "/preview",
    validateQuery(unifiedPreviewQuerySchema),
    controller.preview
  );
  unifiedManagementRouter.get(
    "/",
    validateQuery(listUnifiedApisQuerySchema),
    controller.list
  );
  unifiedManagementRouter.post(
    "/",
    requireCsrf,
    validateBody(createUnifiedApiSchema),
    controller.create
  );
  unifiedManagementRouter.get(
    "/:id",
    validateParams(unifiedApiIdParamSchema),
    controller.getById
  );
  unifiedManagementRouter.patch(
    "/:id",
    requireCsrf,
    validateParams(unifiedApiIdParamSchema),
    validateBody(updateUnifiedApiSchema),
    controller.update
  );
  unifiedManagementRouter.delete(
    "/:id",
    requireCsrf,
    validateParams(unifiedApiIdParamSchema),
    controller.remove
  );

  const unifiedRuntimeRouter = Router();
  const rateLimiter = options.executeRateLimiter ?? executionRateLimiter;

  unifiedRuntimeRouter.post(
    "/:topicSlug/:capability",
    requireApiKey({
      requiredAnyScopes: ["api:execute", "api:route"],
      db: options.db,
    }),
    rateLimiter,
    validateBody(unifiedRuntimeBodySchema),
    controller.executeRuntime
  );

  unifiedRuntimeRouter.post(
    "/:topicSlug/:capability/:action",
    requireApiKey({
      requiredAnyScopes: ["api:execute", "api:route"],
      db: options.db,
    }),
    rateLimiter,
    validateBody(unifiedRuntimeBodySchema),
    controller.executeRuntime
  );

  return { unifiedManagementRouter, unifiedRuntimeRouter };
}
