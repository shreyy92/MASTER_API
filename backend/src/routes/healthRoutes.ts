import { Router } from "express";

import { createHealthController } from "../controllers/healthController";

export function createHealthRouter(deps: {
  pingDatabaseFn?: () => Promise<{ latencyMs: number }>;
} = {}): Router {
  const router = Router();
  const controller = createHealthController(deps);

  router.get("/", controller.handleGetHealth);
  router.get("/live", controller.handleGetLiveness);
  router.get("/ready", controller.handleGetReadiness);
  router.get("/database", controller.handleGetDatabaseHealth);

  return router;
}

export default createHealthRouter();
