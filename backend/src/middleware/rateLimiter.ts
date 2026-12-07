import type { Request, RequestHandler } from "express";
import rateLimit from "express-rate-limit";

import { env } from "../config/env";
import { logger } from "../utils/logger";

export interface RateLimiterFactoryOptions {
  windowMs: number;
  max: number;
  message: string;
  scope: string;
  keyBy?: (req: Request) => string;
}

function defaultIdentityKey(req: Request): string {
  if (req.apiKeyContext?.keyId) {
    return `key:${req.apiKeyContext.keyId}`;
  }
  if (req.user?.id) {
    return `user:${req.user.id}`;
  }
  return `ip:${req.ip || "unknown"}`;
}

export function createConfigurableRateLimiter(
  options: RateLimiterFactoryOptions
): RequestHandler {
  const windowSeconds = Math.max(1, Math.ceil(options.windowMs / 1000));

  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) =>
      options.keyBy ? options.keyBy(req) : defaultIdentityKey(req),
    handler: (req, res) => {
      const existingRetryAfter = res.getHeader("Retry-After");
      const retryAfterSeconds = existingRetryAfter
        ? Number.parseInt(String(existingRetryAfter), 10) || windowSeconds
        : windowSeconds;

      res.setHeader("Retry-After", String(retryAfterSeconds));
      logger.warn("security.rate_limited", {
        requestId: req.requestId ?? null,
        scope: options.scope,
        method: req.method,
        route: req.path,
        retryAfterSeconds,
        userId: req.user?.id ?? req.apiKeyContext?.userId ?? null,
        projectId: req.apiKeyContext?.projectId ?? null,
      });

      res.status(429).json({
        success: false,
        error: {
          code: "TOO_MANY_REQUESTS",
          message: options.message,
          details: {
            scope: options.scope,
            retryAfterSeconds,
            limitStore: env.RATE_LIMIT_STORE,
          },
        },
      });
    },
  });
}

export const authRateLimiter = createConfigurableRateLimiter({
  windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
  max: env.isTest ? 200 : env.RATE_LIMIT_AUTH_MAX,
  scope: "authentication",
  message: "Too many authentication requests. Please retry after the cooldown window.",
});

export const passwordResetRateLimiter = createConfigurableRateLimiter({
  windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
  max: env.isTest ? 100 : env.RATE_LIMIT_RESET_MAX,
  scope: "password_reset",
  message: "Too many password reset requests. Please try again later.",
});

export const keyMutationRateLimiter = createConfigurableRateLimiter({
  windowMs: env.RATE_LIMIT_AUTH_WINDOW_MS,
  max: env.isTest ? 200 : env.RATE_LIMIT_KEY_MAX,
  scope: "api_key_mutation",
  message: "Too many API key creation or rotation requests. Please try again later.",
});

export const executionRateLimiter = createConfigurableRateLimiter({
  windowMs: env.RATE_LIMIT_EXECUTION_WINDOW_MS,
  max: env.isTest ? 300 : env.RATE_LIMIT_EXECUTION_MAX,
  scope: "api_gateway_execution",
  message: "Too many API execution or routing requests. Please slow down.",
});

export const discoveryRateLimiter = createConfigurableRateLimiter({
  windowMs: 60 * 1000,
  max: env.isTest ? 300 : env.RATE_LIMIT_DISCOVERY_MAX,
  scope: "discovery",
  message: "Too many discovery catalogue queries. Please try again shortly.",
});

export const generalApiRateLimiter = createConfigurableRateLimiter({
  windowMs: 60 * 1000,
  max: env.isTest ? 1000 : env.RATE_LIMIT_GENERAL_MAX,
  scope: "general_api",
  message: "API request rate limit exceeded. Please retry later.",
});
