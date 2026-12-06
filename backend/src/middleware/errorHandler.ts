import { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";
import { sendError } from "../utils/response";

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ApiError) {
    sendError(res, err.code, err.message, err.statusCode, err.details);
    return;
  }

  if (err instanceof ZodError) {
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
    console.error("[Prisma Initialization Error]", err.message);
    sendError(
      res,
      "DATABASE_UNAVAILABLE",
      "Database service is currently unavailable",
      503
    );
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error("[Prisma Known Error]", err.code, err.message);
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

  console.error("[Unhandled Backend Error]", err);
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
