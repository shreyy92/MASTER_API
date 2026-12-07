import type { NextFunction, Request, Response } from "express";

import {
  getDatabaseHealth,
  getLivenessStatus,
  getReadinessStatus,
  getServerHealth,
} from "../services/healthService";
import { sendSuccess } from "../utils/response";

export function createHealthController(deps: {
  pingDatabaseFn?: () => Promise<{ latencyMs: number }>;
} = {}) {
  return {
    handleGetHealth(_req: Request, res: Response): void {
      const data = getServerHealth();
      sendSuccess(res, data, "MASTER_API backend is healthy");
    },

    handleGetLiveness(_req: Request, res: Response): void {
      const data = getLivenessStatus();
      sendSuccess(res, data, "MASTER_API backend process is alive");
    },

    async handleGetReadiness(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const data = await getReadinessStatus(deps.pingDatabaseFn);
        sendSuccess(res, data, "MASTER_API backend is ready for traffic");
      } catch (err) {
        next(err);
      }
    },

    async handleGetDatabaseHealth(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const data = await getDatabaseHealth(deps.pingDatabaseFn);
        sendSuccess(res, data, "PostgreSQL database connection is healthy");
      } catch (err) {
        next(err);
      }
    },
  };
}

const defaultController = createHealthController();
export const handleGetHealth = defaultController.handleGetHealth;
export const handleGetLiveness = defaultController.handleGetLiveness;
export const handleGetReadiness = defaultController.handleGetReadiness;
export const handleGetDatabaseHealth = defaultController.handleGetDatabaseHealth;
