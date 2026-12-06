import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { createDiscoveryRouter } from "../modules/discovery/routes/discoveryRoutes";
import type { SafeFetchOptions } from "../modules/discovery/types/discoveryTypes";
import type { SecretResolver } from "../modules/execution/providers/providerConfigService";
import { createExecutionRouter } from "../modules/execution/routes/executionRoutes";
import type { CircuitBreakerConfig } from "../modules/routing/health/providerHealthService";
import { createRoutingRouter } from "../modules/routing/routes/routingRoutes";
import { executionRateLimiter as defaultExecuteRateLimiter } from "../middleware/rateLimiter";
import { createAuthRouter } from "./authRoutes";
import { createCatalogRouter } from "./catalogRoutes";
import { createCategoryRouter } from "./categoryRoutes";
import healthRoutes from "./healthRoutes";
import { createKeyRouter } from "./keyRoutes";
import { createProjectRouter } from "./projectRoutes";
import { createProviderRouter } from "./providerRoutes";

export interface V1RouterOptions {
  db?: PrismaClient;
  authLimiter?: RequestHandler;
  keyLimiter?: RequestHandler;
  executeLimiter?: RequestHandler;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
}

export function createV1Router(options: V1RouterOptions = {}): Router {
  const v1Router = Router();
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

  usageRouter.get("/routing", ...routingUsageHandler);

  v1Router.use("/health", healthRoutes);
  v1Router.use("/categories", createCategoryRouter(options.db));
  v1Router.use("/providers", createProviderRouter(options.db));
  v1Router.use("/catalog", createCatalogRouter(options.db));
  v1Router.use("/discovery", createDiscoveryRouter(options.db));
  v1Router.use("/execute", executeRouter);
  v1Router.use("/route", routeRouter);
  v1Router.use("/usage", usageRouter);
  v1Router.use("/auth", createAuthRouter(options.db, options.authLimiter));
  v1Router.use("/projects", createProjectRouter(options.db));
  v1Router.use("/keys", createKeyRouter(options.db, options.keyLimiter));

  return v1Router;
}

export default createV1Router();
