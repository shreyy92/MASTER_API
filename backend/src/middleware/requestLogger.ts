import type { NextFunction, Request, Response } from "express";

import { logger } from "../utils/logger";

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = performance.now();
  // Strip query strings and never log headers, cookies, bodies, or tokens
  const safeRoute = req.path;

  res.on("finish", () => {
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    const level =
      res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    logger[level]("http.request", {
      requestId: req.requestId ?? null,
      method: req.method,
      route: safeRoute,
      statusCode: res.statusCode,
      durationMs,
      userId: req.user?.id ?? req.apiKeyContext?.userId ?? null,
      projectId: req.apiKeyContext?.projectId ?? null,
      apiKeyPrefix: req.apiKeyContext?.keyPrefix ?? null,
    });
  });

  next();
}
