import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";
import { logger } from "../utils/logger";
import { sendError } from "../utils/response";

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.requestId ?? null;

  if (err instanceof ApiError) {
    if (
      err.statusCode === 429 &&
      err.details &&
      typeof err.details === "object" &&
      "retryAfterSeconds" in err.details
    ) {
      const retryAfter = Number(
        (err.details as { retryAfterSeconds?: unknown }).retryAfterSeconds
      );
      if (Number.isFinite(retryAfter) && retryAfter > 0 && !res.getHeader("Retry-After")) {
        res.setHeader("Retry-After", String(Math.ceil(retryAfter)));
      }
    }

    const logLevel = err.statusCode >= 500 ? "error" : "warn";
    logger[logLevel]("api.error", {
      requestId,
      method: req.method,
      route: req.path,
      statusCode: err.statusCode,
      errorCode: err.code,
      userId: req.user?.id ?? req.apiKeyContext?.userId ?? null,
      projectId: req.apiKeyContext?.projectId ?? null,
    });

    sendError(res, err.code, err.message, err.statusCode, err.details);
    return;
  }

  if (err instanceof ZodError) {
    logger.warn("api.validation_error", {
      requestId,
      method: req.method,
      route: req.path,
      statusCode: 400,
      errorCode: "VALIDATION_ERROR",
    });
    sendError(
      res,
      "VALIDATION_ERROR",
      "Request validation failed",
      400,
      err.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }))
    );
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    sendError(res, "INVALID_JSON", "Malformed JSON request body", 400);
    return;
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    logger.error("database.unavailable", {
      requestId,
      method: req.method,
      route: req.path,
      errorCode: "DATABASE_UNAVAILABLE",
      error: err,
    });
    sendError(
      res,
      "DATABASE_UNAVAILABLE",
      "Database service is currently unavailable",
      503
    );
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    logger.error("database.known_error", {
      requestId,
      method: req.method,
      route: req.path,
      prismaCode: err.code,
    });
    if (err.code === "P2002") {
      sendError(
        res,
        "CONFLICT",
        "A record with the provided unique identifier already exists",
        409
      );
      return;
    }
    if (err.code === "P2025") {
      sendError(res, "NOT_FOUND", "Requested record was not found", 404);
      return;
    }
    sendError(res, "DATABASE_ERROR", "Database operation failed", 500);
    return;
  }

  logger.error("api.unhandled_error", {
    requestId,
    method: req.method,
    route: req.path,
    errorCode: "INTERNAL_SERVER_ERROR",
    error: err,
  });

  sendError(
    res,
    "INTERNAL_SERVER_ERROR",
    "An unexpected server error occurred",
    500,
    env.NODE_ENV === "development" && err instanceof Error
      ? { name: err.name }
      : undefined
  );
}
