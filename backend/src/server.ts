import { createApp } from "./app";
import { disconnectDatabase } from "./config/database";
import { env } from "./config/env";

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.info(
    `[MASTER_API Backend] Listening on http://localhost:${env.PORT}/api/v1 (${env.NODE_ENV})`
  );
});

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.info(`[MASTER_API Backend] Received ${signal}, shutting down...`);

  server.close(async () => {
    try {
      await disconnectDatabase();
      console.info("[MASTER_API Backend] Shutdown complete.");
      process.exit(0);
    } catch (err) {
      console.error("[MASTER_API Backend] Error during shutdown:", err);
      process.exit(1);
    }
  });
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});
