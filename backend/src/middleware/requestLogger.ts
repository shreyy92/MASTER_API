import type { NextFunction, Request, Response } from "express";

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = performance.now();
  // Strip query strings and never log headers, cookies, bodies, or tokens
  const safePath = req.path;

  res.on("finish", () => {
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    console.info(
      `[${new Date().toISOString()}] ${req.method} ${safePath} -> ${res.statusCode} (${durationMs}ms)`
    );
  });

  next();
}
