import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import {
  executionRateLimiter as defaultExecuteRateLimiter,
  generalApiRateLimiter as defaultGeneralLimiter,
} from "../middleware/rateLimiter";
import { createDiscoveryRouter } from "../modules/discovery/routes/discoveryRoutes";
import type { SafeFetchOptions } from "../modules/discovery/types/discoveryTypes";
import { createCredentialRouter } from "../modules/credentials/credentialRoutes";
import type { SecretResolver } from "../modules/execution/providers/providerConfigService";
import { createExecutionRouter } from "../modules/execution/routes/executionRoutes";
import type { CircuitBreakerConfig } from "../modules/routing/health/providerHealthService";
import { createRoutingRouter } from "../modules/routing/routes/routingRoutes";
import { createUnifiedRouters } from "../modules/unified/unifiedRoutes";
import { createAuthRouter } from "./authRoutes";
import { createCatalogRouter } from "./catalogRoutes";
import { createCategoryRouter } from "./categoryRoutes";
import { createHealthRouter } from "./healthRoutes";
import { createKeyRouter } from "./keyRoutes";
import { createProjectRouter } from "./projectRoutes";
import { createProviderRouter } from "./providerRoutes";

export interface V1RouterOptions {
  db?: PrismaClient;
  authLimiter?: RequestHandler;
  resetLimiter?: RequestHandler;
  keyLimiter?: RequestHandler;
  executeLimiter?: RequestHandler;
  discoveryLimiter?: RequestHandler;
  generalLimiter?: RequestHandler;
  pingDatabaseFn?: () => Promise<{ latencyMs: number }>;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
}

export function createV1Router(options: V1RouterOptions = {}): Router {
  const v1Router = Router();

  // Keep liveness & readiness health probes unaffected by general rate limits
  v1Router.use(
    "/health",
    createHealthRouter({ pingDatabaseFn: options.pingDatabaseFn })
  );

  v1Router.use(options.generalLimiter ?? defaultGeneralLimiter);

  const { executeRouter, usageRouter } = createExecutionRouter({
    db: options.db,
    executeRateLimiter: options.executeLimiter ?? defaultExecuteRateLimiter,
    secretResolver: options.secretResolver,
    safeFetchOptions: options.safeFetchOptions,
  });

  const { routeRouter, routingUsageHandler } = createRoutingRouter({
    db: options.db,
    routeRateLimiter: options.executeLimiter ?? defaultExecuteRateLimiter,
    secretResolver: options.secretResolver,
    safeFetchOptions: options.safeFetchOptions,
    circuitBreakerConfig: options.circuitBreakerConfig,
  });

  const { unifiedManagementRouter, unifiedRuntimeRouter } = createUnifiedRouters({
    db: options.db,
    executeRateLimiter: options.executeLimiter ?? defaultExecuteRateLimiter,
    secretResolver: options.secretResolver,
    safeFetchOptions: options.safeFetchOptions,
    circuitBreakerConfig: options.circuitBreakerConfig,
  });

  usageRouter.get("/routing", ...routingUsageHandler);

  v1Router.use(
    "/categories",
    createCategoryRouter(options.db, {
      safeFetchOptions: options.safeFetchOptions,
    })
  );
  v1Router.use("/providers", createProviderRouter(options.db));
  v1Router.use("/catalog", createCatalogRouter(options.db));
  v1Router.use(
    "/discovery",
    createDiscoveryRouter(options.db, options.discoveryLimiter, {
      safeFetchOptions: options.safeFetchOptions,
    })
  );
  v1Router.use("/execute", executeRouter);
  v1Router.use("/route", routeRouter);
  v1Router.use("/usage", usageRouter);
  v1Router.use(
    "/auth",
    createAuthRouter(options.db, options.authLimiter, options.resetLimiter)
  );
  v1Router.use("/projects", createProjectRouter(options.db));
  v1Router.use("/keys", createKeyRouter(options.db, options.keyLimiter));
  v1Router.use(
    "/credentials",
    createCredentialRouter(options.db, options.keyLimiter)
  );
  v1Router.use("/unified-apis", unifiedManagementRouter);
  v1Router.use("/unified", unifiedRuntimeRouter);

  return v1Router;
}

export default createV1Router();
