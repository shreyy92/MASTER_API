import type { PrismaClient } from "@prisma/client";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler } from "express";
import helmet from "helmet";

import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFoundHandler";
import { requestLogger } from "./middleware/requestLogger";
import type { SafeFetchOptions } from "./modules/discovery/types/discoveryTypes";
import type { SecretResolver } from "./modules/execution/providers/providerConfigService";
import type { CircuitBreakerConfig } from "./modules/routing/health/providerHealthService";
import { createV1Router } from "./routes";
import { ApiError } from "./utils/ApiError";

export interface CreateAppOptions {
  db?: PrismaClient;
  authLimiter?: RequestHandler;
  keyLimiter?: RequestHandler;
  executeLimiter?: RequestHandler;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
  disableRequestLog?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new ApiError(
            403,
            "CORS_FORBIDDEN",
            "Origin is not allowed by CORS policy"
          )
        );
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: env.REQUEST_BODY_LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: env.REQUEST_BODY_LIMIT }));

  if (!options.disableRequestLog) {
    app.use(requestLogger);
  }

  app.use(
    "/api/v1",
    createV1Router({
      db: options.db,
      authLimiter: options.authLimiter,
      keyLimiter: options.keyLimiter,
      executeLimiter: options.executeLimiter,
      secretResolver: options.secretResolver,
      safeFetchOptions: options.safeFetchOptions,
      circuitBreakerConfig: options.circuitBreakerConfig,
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
