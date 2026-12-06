import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { createDiscoveryRouter } from "../modules/discovery/routes/discoveryRoutes";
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
}

export function createV1Router(options: V1RouterOptions = {}): Router {
  const v1Router = Router();

  v1Router.use("/health", healthRoutes);
  v1Router.use("/categories", createCategoryRouter(options.db));
  v1Router.use("/providers", createProviderRouter(options.db));
  v1Router.use("/catalog", createCatalogRouter(options.db));
  v1Router.use("/discovery", createDiscoveryRouter(options.db));
  v1Router.use("/auth", createAuthRouter(options.db, options.authLimiter));
  v1Router.use("/projects", createProjectRouter(options.db));
  v1Router.use("/keys", createKeyRouter(options.db, options.keyLimiter));

  return v1Router;
}

export default createV1Router();
