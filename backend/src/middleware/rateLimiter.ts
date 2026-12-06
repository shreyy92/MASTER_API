import rateLimit from "express-rate-limit";

import { env } from "../config/env";

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 200 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many authentication requests. Please try again later.",
      },
    });
  },
});

export const keyMutationRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.isTest ? 200 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "RATE_LIMITED",
        message: "Too many API key generation requests. Please try again later.",
      },
    });
  },
});

export const executionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.isTest ? 300 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: "EXECUTION_LIMIT_EXCEEDED",
        message: "Too many API execution requests. Please slow down.",
      },
    });
  },
});
