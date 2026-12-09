import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../utils/ApiError";
import { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from "../utils/cookies";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireCsrf(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.get("x-csrf-token");

  if (!cookieToken || !headerToken) {
    next(
      new ApiError(403, "CSRF_TOKEN_MISSING", "CSRF protection token is required")
    );
    return;
  }

  const bufCookie = Buffer.from(cookieToken, "utf8");
  const bufHeader = Buffer.from(headerToken, "utf8");

  if (
    bufCookie.length !== bufHeader.length ||
    !crypto.timingSafeEqual(bufCookie, bufHeader)
  ) {
    next(
      new ApiError(403, "CSRF_TOKEN_INVALID", "CSRF protection token is invalid")
    );
    return;
  }

  next();
}

export function requireCsrfIfCookieSession(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const hasSessionCookie = Boolean(
    req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME]
  );
  if (!hasSessionCookie) {
    next();
    return;
  }
  requireCsrf(req, res, next);
}
