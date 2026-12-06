import { pingDatabase } from "../config/database";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";

export interface ServerHealthStatus {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface DatabaseHealthStatus {
  status: "connected";
  database: "postgresql";
  latencyMs: number;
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

export async function getDatabaseHealth(): Promise<DatabaseHealthStatus> {
  try {
    const { latencyMs } = await pingDatabase();
    return {
      status: "connected",
      database: "postgresql",
      latencyMs,
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    console.error(
      "[Database Health Check Failed]",
      err instanceof Error ? err.message : "Unknown database error"
    );
    throw new ApiError(
      503,
      "DATABASE_UNAVAILABLE",
      "PostgreSQL database connection is unavailable"
    );
  }
}
