import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { requireApiKey } from "../../../middleware/apiKeyAuth";
import { requireAuth } from "../../../middleware/authMiddleware";
import {
  validateBody,
  validateQuery,
} from "../../../middleware/validateRequest";
import type { SafeFetchOptions } from "../../discovery/types/discoveryTypes";
import type { SecretResolver } from "../../execution/providers/providerConfigService";
import { createExecutionService } from "../../execution/services/executionService";
import { createRoutingController } from "../controllers/routingController";
import type { CircuitBreakerConfig } from "../health/providerHealthService";
import { createRoutingService } from "../services/routingService";
import {
  routeRequestBodySchema,
  routingUsageQuerySchema,
} from "../validators/routingValidator";

export interface RoutingRouterOptions {
  db?: PrismaClient;
  routeRateLimiter?: RequestHandler;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
  executionService?: ReturnType<typeof createExecutionService>;
}

export function createRoutingRouter(options: RoutingRouterOptions = {}): {
  routeRouter: Router;
  routingUsageHandler: RequestHandler[];
} {
  const routingService = createRoutingService({
    db: options.db,
    secretResolver: options.secretResolver,
    safeFetchOptions: options.safeFetchOptions,
    circuitBreakerConfig: options.circuitBreakerConfig,
    executionService: options.executionService,
  });

  const controller = createRoutingController(routingService);
  const routeRouter = Router();

  // Read-only capability & health transparency metadata (no internal breaker write controls)
  routeRouter.get("/capabilities", controller.listCapabilities);
  routeRouter.get("/health", controller.listProviderHealth);

  // Intelligent capability routing & automatic fallback (mandatory API key with api:execute or api:route)
  routeRouter.post(
    "/",
    ...(options.routeRateLimiter ? [options.routeRateLimiter] : []),
    requireApiKey({
      requiredAnyScopes: ["api:execute", "api:route"],
      db: options.db,
    }),
    validateBody(routeRequestBodySchema),
    controller.route
  );

  // Session-authenticated user-scoped routing history & analytics
  const routingUsageHandler: RequestHandler[] = [
    requireAuth,
    validateQuery(routingUsageQuerySchema),
    controller.getRoutingUsage,
  ];

  return { routeRouter, routingUsageHandler };
}
