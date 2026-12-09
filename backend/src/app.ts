import type { PrismaClient } from "@prisma/client";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type RequestHandler } from "express";
import helmet from "helmet";

import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFoundHandler";
import { requestContextMiddleware } from "./middleware/requestContext";
import { requestLogger } from "./middleware/requestLogger";
import type { SafeFetchOptions } from "./modules/discovery/types/discoveryTypes";
import type { SecretResolver } from "./modules/execution/providers/providerConfigService";
import type { CircuitBreakerConfig } from "./modules/routing/health/providerHealthService";
import { createV1Router } from "./routes";
import { getLivenessStatus } from "./services/healthService";
import { ApiError } from "./utils/ApiError";

const LOCAL_LAN_ORIGIN_RE =
  /^https?:\/\/(localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})(:\d{1,5})?$/i;

export function isAllowedCorsOrigin(origin: string): boolean {
  const normalized = origin.trim().replace(/\/+$/, "");
  if (env.corsOrigins.includes(normalized)) {
    return true;
  }
  if (env.allowLocalLanCors && LOCAL_LAN_ORIGIN_RE.test(normalized)) {
    return true;
  }
  return false;
}

export interface CreateAppOptions {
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
  disableRequestLog?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", env.trustProxy);
  app.use(helmet());
  app.use(requestContextMiddleware);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || isAllowedCorsOrigin(origin)) {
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
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "X-Request-Id",
      ],
      exposedHeaders: ["X-Request-Id", "Retry-After", "X-CSRF-Token"],
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: env.REQUEST_BODY_LIMIT }));
  app.use(express.urlencoded({ extended: false, limit: env.REQUEST_BODY_LIMIT }));

  if (!options.disableRequestLog) {
    app.use(requestLogger);
  }

  // Root container/orchestrator liveness shortcut
  app.get("/healthz", (_req, res) => {
    res.status(200).json({
      success: true,
      data: getLivenessStatus(),
      message: "MASTER_API backend process is alive",
    });
  });

  app.use(
    "/api/v1",
    createV1Router({
      db: options.db,
      authLimiter: options.authLimiter,
      resetLimiter: options.resetLimiter,
      keyLimiter: options.keyLimiter,
      executeLimiter: options.executeLimiter,
      discoveryLimiter: options.discoveryLimiter,
      generalLimiter: options.generalLimiter,
      pingDatabaseFn: options.pingDatabaseFn,
      secretResolver: options.secretResolver,
      safeFetchOptions: options.safeFetchOptions,
      circuitBreakerConfig: options.circuitBreakerConfig,
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
