import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9_.-]{8,64}$/;

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incoming = req.get("x-request-id")?.trim();
  const requestId =
    incoming && SAFE_REQUEST_ID_RE.test(incoming)
      ? incoming
      : `req_${crypto.randomBytes(8).toString("hex")}`;

  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
