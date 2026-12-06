import type { NextFunction, Request, Response } from "express";

import { getDatabaseHealth, getServerHealth } from "../services/healthService";
import { sendSuccess } from "../utils/response";

export function handleGetHealth(_req: Request, res: Response): void {
  const data = getServerHealth();
  sendSuccess(res, data, "MASTER_API backend is healthy");
}

export async function handleGetDatabaseHealth(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getDatabaseHealth();
    sendSuccess(res, data, "PostgreSQL database connection is healthy");
  } catch (err) {
    next(err);
  }
}
