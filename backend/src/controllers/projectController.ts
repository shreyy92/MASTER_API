import type { NextFunction, Request, Response } from "express";

import type { createProjectService } from "../services/projectService";
import { ApiError } from "../utils/ApiError";
import { sendSuccess } from "../utils/response";
import type {
  CreateProjectInput,
  ProjectIdParam,
  UpdateProjectInput,
} from "../validators/projectValidator";

export function createProjectController(
  projectService: ReturnType<typeof createProjectService>
) {
  return {
    async list(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const projects = await projectService.listUserProjects(req.user.id);
        sendSuccess(
          res,
          { items: projects },
          "Projects retrieved successfully"
        );
      } catch (err) {
        next(err);
      }
    },

    async create(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const input = res.locals.validatedBody as CreateProjectInput;
        const project = await projectService.createProject(req.user.id, input);
        sendSuccess(res, project, "Project created successfully", 201);
      } catch (err) {
        next(err);
      }
    },

    async getById(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as ProjectIdParam;
        const project = await projectService.getOwnedProject(req.user.id, id);
        sendSuccess(res, project, "Project retrieved successfully");
      } catch (err) {
        next(err);
      }
    },

    async update(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as ProjectIdParam;
        const input = res.locals.validatedBody as UpdateProjectInput;
        const project = await projectService.updateOwnedProject(
          req.user.id,
          id,
          input
        );
        sendSuccess(res, project, "Project updated successfully");
      } catch (err) {
        next(err);
      }
    },

    async remove(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as ProjectIdParam;
        await projectService.deleteOwnedProject(req.user.id, id);
        sendSuccess(res, { deleted: true, id }, "Project deleted successfully");
      } catch (err) {
        next(err);
      }
    },
  };
}
