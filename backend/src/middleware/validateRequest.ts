import type { NextFunction, Request, Response } from "express";
import type { ZodTypeAny } from "zod";

import { ApiError } from "../utils/ApiError";

function formatIssues(issues: Array<{ path: (string | number)[]; message: string }>) {
  return issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

export function validateBody<T extends ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Invalid request body",
          formatIssues(result.error.issues)
        )
      );
      return;
    }

    res.locals.validatedBody = result.data;
    next();
  };
}

export function validateQuery<T extends ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      next(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Invalid query parameters",
          formatIssues(result.error.issues)
        )
      );
      return;
    }

    res.locals.validatedQuery = result.data;
    next();
  };
}

export function validateParams<T extends ZodTypeAny>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.params);
    if (!result.success) {
      next(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Invalid route parameters",
          formatIssues(result.error.issues)
        )
      );
      return;
    }

    res.locals.validatedParams = result.data;
    next();
  };
}
