import { pingDatabase } from "../config/database";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";
import { logger } from "../utils/logger";

export interface ServerHealthStatus {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface LivenessStatus {
  status: "alive";
  service: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface DatabaseHealthStatus {
  status: "connected";
  database: "postgresql";
  latencyMs: number;
  timestamp: string;
}

export interface ReadinessStatus {
  status: "ready";
  service: string;
  checks: {
    database: {
      status: "up";
      latencyMs: number;
    };
  };
  timestamp: string;
}

export function getServerHealth(): ServerHealthStatus {
  return {
    status: "ok",
    service: "master-api-backend",
    version: "v1",
    environment: env.NODE_ENV,
    uptimeSeconds: Math.round(process.uptime() * 100) / 100,
    timestamp: new Date().toISOString(),
  };
}

export function getLivenessStatus(): LivenessStatus {
  return {
    status: "alive",
    service: "master-api-backend",
    uptimeSeconds: Math.round(process.uptime() * 100) / 100,
    timestamp: new Date().toISOString(),
  };
}

export async function getDatabaseHealth(
  pingFn: () => Promise<{ latencyMs: number }> = pingDatabase
): Promise<DatabaseHealthStatus> {
  try {
    const { latencyMs } = await pingFn();
    return {
      status: "connected",
      database: "postgresql",
      latencyMs,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    logger.error("health.database_unavailable", { error: err });
    throw new ApiError(
      503,
      "DATABASE_UNAVAILABLE",
      "PostgreSQL database connection is unavailable"
    );
  }
}

export async function getReadinessStatus(
  pingFn: () => Promise<{ latencyMs: number }> = pingDatabase
): Promise<ReadinessStatus> {
  const dbHealth = await getDatabaseHealth(pingFn);
  return {
    status: "ready",
    service: "master-api-backend",
    checks: {
      database: {
        status: "up",
        latencyMs: dbHealth.latencyMs,
      },
    },
    timestamp: dbHealth.timestamp,
  };
}
