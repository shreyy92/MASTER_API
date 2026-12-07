import type { PrismaClient } from "@prisma/client";
import { Router, type RequestHandler } from "express";

import { discoveryRateLimiter } from "../../../middleware/rateLimiter";
import { validateQuery } from "../../../middleware/validateRequest";
import { createDiscoveryController } from "../controllers/discoveryController";
import { compareQuerySchema } from "../validators/discoveryValidator";

export function createDiscoveryRouter(
  db?: PrismaClient,
  rateLimiter: RequestHandler = discoveryRateLimiter
): Router {
  const router = Router();
  const controller = createDiscoveryController(db);

  router.use(rateLimiter);

  // Public read-only discovery status, enabled source metadata, and provider comparison
  router.get("/status", controller.getStatus);
  router.get("/sources", controller.listSources);
  router.get(
    "/compare",
    validateQuery(compareQuerySchema),
    controller.compareProviders
  );

  return router;
}
