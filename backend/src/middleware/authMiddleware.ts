import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../utils/ApiError";
import { ACCESS_COOKIE_NAME } from "../utils/cookies";
import { verifyAccessToken } from "../utils/crypto";

export function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;

  if (!token) {
    next(
      new ApiError(
        401,
        "UNAUTHORIZED",
        "Authentication is required to access this resource"
      )
    );
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    };
    next();
  } catch {
    next(
      new ApiError(
        401,
        "INVALID_TOKEN",
        "Session access token is invalid or expired"
      )
    );
  }
}

export function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
  if (!token) {
    next();
    return;
  }
  try {
    const payload = verifyAccessToken(token);
    req.user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    };
  } catch {
    // Ignore expired/invalid optional cookie for public discovery endpoints
  }
  next();
}
