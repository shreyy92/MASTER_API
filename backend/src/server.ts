import type http from "node:http";

import { createApp } from "./app";
import { disconnectDatabase } from "./config/database";
import { env } from "./config/env";
import { createCatalogueRefreshService } from "./modules/discovery/services/catalogueRefreshService";
import { logger } from "./utils/logger";

export interface ShutdownControllerDeps {
  server: http.Server;
  disconnectDb?: () => Promise<void>;
  onShutdown?: () => void;
  exitFn?: (code: number) => void;
  timeoutMs?: number;
}

export function createGracefulShutdownHandler(deps: ShutdownControllerDeps) {
  let shuttingDown = false;
  const disconnectDb = deps.disconnectDb ?? disconnectDatabase;
  const exitFn = deps.exitFn ?? ((code: number) => process.exit(code));
  const timeoutMs = deps.timeoutMs ?? env.SHUTDOWN_TIMEOUT_MS;

  return async function shutdown(signal: string): Promise<void> {
    if (shuttingDown) return;
    shuttingDown = true;

    deps.onShutdown?.();
    logger.info("server.shutdown_initiated", { signal, timeoutMs });

    const forceTimer = setTimeout(() => {
      logger.error("server.shutdown_forced_timeout", { signal, timeoutMs });
      exitFn(1);
    }, timeoutMs);
    forceTimer.unref();

    await new Promise<void>((resolve) => {
      deps.server.close(async (closeErr) => {
        clearTimeout(forceTimer);
        if (closeErr) {
          logger.error("server.close_error", { error: closeErr });
          exitFn(1);
          resolve();
          return;
        }
        try {
          await disconnectDb();
          logger.info("server.shutdown_complete", { signal });
          exitFn(0);
        } catch (err) {
          logger.error("server.disconnect_db_error", { error: err });
          exitFn(1);
        } finally {
          resolve();
        }
      });

      if (typeof deps.server.closeIdleConnections === "function") {
        deps.server.closeIdleConnections();
      }
    });
  };
}

if (require.main === module) {
  const app = createApp();
  const refreshService = createCatalogueRefreshService();
  const server = app.listen(env.PORT, env.HOST, () => {
    logger.info("server.listening", {
      host: env.HOST,
      port: env.PORT,
      environment: env.NODE_ENV,
      trustProxy: env.trustProxy,
      rateLimitStore: env.RATE_LIMIT_STORE,
    });
    if (env.autoDiscoveryRefreshIntervalMs > 0) {
      refreshService.startScheduledRefreshLoop({
        intervalMs: env.autoDiscoveryRefreshIntervalMs,
        runInitialEmptyFill: true,
      });
    }
  });

  const shutdown = createGracefulShutdownHandler({
    server,
    onShutdown: () => refreshService.stopScheduledRefreshLoop(),
  });

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  process.on("unhandledRejection", (reason) => {
    logger.error("process.unhandled_rejection", { error: reason });
  });

  process.on("uncaughtException", (err) => {
    logger.error("process.uncaught_exception", { error: err });
    void shutdown("uncaughtException");
  });
}
