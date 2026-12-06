import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../config/database";
import { ApiError } from "../utils/ApiError";
import type {
  CreateProjectInput,
  UpdateProjectInput,
} from "../validators/projectValidator";

export interface ProjectDto {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  apiKeyCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export function createProjectService(db: PrismaClient = defaultPrisma) {
  async function assertOwnedProject(projectId: string, userId: string) {
    const project = await db.project.findUnique({
      where: { id: projectId },
      include: {
        _count: {
          select: { apiKeys: true },
        },
      },
    });

    if (!project) {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project was not found");
    }

    if (project.ownerId !== userId) {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You do not have access to this project"
      );
    }

    return project;
  }

  function toDto(project: {
    id: string;
    name: string;
    description: string | null;
    ownerId: string;
    createdAt: Date;
    updatedAt: Date;
    _count?: { apiKeys: number };
  }): ProjectDto {
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      apiKeyCount: project._count?.apiKeys ?? 0,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  }

  return {
    async listUserProjects(userId: string): Promise<ProjectDto[]> {
      const rows = await db.project.findMany({
        where: { ownerId: userId },
        orderBy: { createdAt: "asc" },
        include: {
          _count: {
            select: { apiKeys: true },
          },
        },
      });
      return rows.map(toDto);
    },

    async createProject(
      userId: string,
      input: CreateProjectInput
    ): Promise<ProjectDto> {
      const created = await db.project.create({
        data: {
          name: input.name,
          description: input.description ?? null,
          ownerId: userId,
        },
        include: {
          _count: {
            select: { apiKeys: true },
          },
        },
      });
      return toDto(created);
    },

    async getOwnedProject(
      userId: string,
      projectId: string
    ): Promise<ProjectDto> {
      const project = await assertOwnedProject(projectId, userId);
      return toDto(project);
    },

    async updateOwnedProject(
      userId: string,
      projectId: string,
      input: UpdateProjectInput
    ): Promise<ProjectDto> {
      await assertOwnedProject(projectId, userId);

      const updated = await db.project.update({
        where: { id: projectId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined
            ? { description: input.description }
            : {}),
        },
        include: {
          _count: {
            select: { apiKeys: true },
          },
        },
      });

      return toDto(updated);
    },

    async deleteOwnedProject(userId: string, projectId: string): Promise<void> {
      await assertOwnedProject(projectId, userId);
      await db.project.delete({
        where: { id: projectId },
      });
    },
  };
}
