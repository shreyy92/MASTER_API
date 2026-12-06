import type { PrismaClient } from "@prisma/client";
import { Router } from "express";

import { createProjectController } from "../controllers/projectController";
import { requireAuth } from "../middleware/authMiddleware";
import { requireCsrf } from "../middleware/csrfMiddleware";
import { validateBody, validateParams } from "../middleware/validateRequest";
import { createProjectService } from "../services/projectService";
import {
  createProjectSchema,
  projectIdParamSchema,
  updateProjectSchema,
} from "../validators/projectValidator";

export function createProjectRouter(db?: PrismaClient): Router {
  const router = Router();
  const projectService = createProjectService(db);
  const controller = createProjectController(projectService);

  router.use(requireAuth);

  router.get("/", controller.list);
  router.post(
    "/",
    requireCsrf,
    validateBody(createProjectSchema),
    controller.create
  );
  router.get(
    "/:id",
    validateParams(projectIdParamSchema),
    controller.getById
  );
  router.patch(
    "/:id",
    requireCsrf,
    validateParams(projectIdParamSchema),
    validateBody(updateProjectSchema),
    controller.update
  );
  router.delete(
    "/:id",
    requireCsrf,
    validateParams(projectIdParamSchema),
    controller.remove
  );

  return router;
}
