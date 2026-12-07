import type { ApiKeyStatus, PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../config/database";
import { ApiError } from "../utils/ApiError";
import { generateMasterApiKey, maskApiKeyPrefix } from "../utils/crypto";
import type {
  CreateApiKeyInput,
  ListKeysQuery,
  RotateApiKeyInput,
  UpdateApiKeyInput,
} from "../validators/apiKeyValidator";

export interface ApiKeyMetadataDto {
  id: string;
  name: string;
  keyPrefix: string;
  maskedKey: string;
  projectId: string;
  projectName: string;
  status: ApiKeyStatus;
  scopes: string[];
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
}

export interface CreatedApiKeyResult {
  key: ApiKeyMetadataDto;
  rawKey: string;
  securityNotice: string;
}

export function createApiKeyService(db: PrismaClient = defaultPrisma) {
  function resolveEffectiveStatus(record: {
    status: ApiKeyStatus;
    expiresAt: Date | null;
    revokedAt: Date | null;
  }): ApiKeyStatus {
    if (record.status === "REVOKED" || record.revokedAt !== null) {
      return "REVOKED";
    }
    if (
      record.status === "EXPIRED" ||
      (record.expiresAt !== null && record.expiresAt <= new Date())
    ) {
      return "EXPIRED";
    }
    return "ACTIVE";
  }

  function toMetadataDto(record: {
    id: string;
    name: string;
    keyPrefix: string;
    projectId: string;
    project: { name: string };
    status: ApiKeyStatus;
    scopes: string[];
    lastUsedAt: Date | null;
    expiresAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    revokedAt: Date | null;
  }): ApiKeyMetadataDto {
    return {
      id: record.id,
      name: record.name,
      keyPrefix: record.keyPrefix,
      maskedKey: maskApiKeyPrefix(record.keyPrefix),
      projectId: record.projectId,
      projectName: record.project.name,
      status: resolveEffectiveStatus(record),
      scopes: record.scopes,
      lastUsedAt: record.lastUsedAt,
      expiresAt: record.expiresAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      revokedAt: record.revokedAt,
    };
  }

  async function assertOwnedKey(keyId: string, userId: string) {
    const key = await db.apiKey.findUnique({
      where: { id: keyId },
      include: {
        project: {
          select: { name: true },
        },
      },
    });

    if (!key) {
      throw new ApiError(404, "API_KEY_NOT_FOUND", "API key was not found");
    }

    if (key.userId !== userId) {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You do not have access to this API key"
      );
    }

    return key;
  }

  async function assertOwnedProject(projectId: string, userId: string) {
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, ownerId: true, name: true },
    });

    if (!project) {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project was not found");
    }

    if (project.ownerId !== userId) {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You cannot issue API keys for a project you do not own"
      );
    }

    return project;
  }

  return {
    async listUserKeys(
      userId: string,
      query: ListKeysQuery
    ): Promise<ApiKeyMetadataDto[]> {
      const rows = await db.apiKey.findMany({
        where: {
          userId,
          ...(query.projectId ? { projectId: query.projectId } : {}),
        },
        orderBy: { createdAt: "desc" },
        include: {
          project: {
            select: { name: true },
          },
        },
      });

      const dtos = rows.map(toMetadataDto);
      if (query.status) {
        return dtos.filter((item) => item.status === query.status);
      }
      return dtos;
    },

    async createKey(
      userId: string,
      input: CreateApiKeyInput
    ): Promise<CreatedApiKeyResult> {
      await assertOwnedProject(input.projectId, userId);

      const material = generateMasterApiKey();
      const created = await db.apiKey.create({
        data: {
          name: input.name,
          keyPrefix: material.keyPrefix,
          keyHash: material.keyHash,
          userId,
          projectId: input.projectId,
          status: "ACTIVE",
          scopes: input.scopes,
          expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        },
        include: {
          project: {
            select: { name: true },
          },
        },
      });

      return {
        key: toMetadataDto(created),
        rawKey: material.rawKey,
        securityNotice:
          "Copy and store this MASTER_API key now. For your security, it will never be displayed again.",
      };
    },

    async getKeyMetadata(
      userId: string,
      keyId: string
    ): Promise<ApiKeyMetadataDto> {
      const record = await assertOwnedKey(keyId, userId);
      return toMetadataDto(record);
    },

    async updateKeyMetadata(
      userId: string,
      keyId: string,
      input: UpdateApiKeyInput
    ): Promise<ApiKeyMetadataDto> {
      const existing = await assertOwnedKey(keyId, userId);
      const effectiveStatus = resolveEffectiveStatus(existing);

      if (effectiveStatus === "REVOKED") {
        throw new ApiError(
          400,
          "API_KEY_REVOKED",
          "Revoked API keys cannot be modified"
        );
      }

      const updated = await db.apiKey.update({
        where: { id: keyId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.scopes !== undefined ? { scopes: input.scopes } : {}),
        },
        include: {
          project: {
            select: { name: true },
          },
        },
      });

      return toMetadataDto(updated);
    },

    async revokeKey(
      userId: string,
      keyId: string
    ): Promise<ApiKeyMetadataDto> {
      const existing = await assertOwnedKey(keyId, userId);
      if (existing.status === "REVOKED" && existing.revokedAt !== null) {
        return toMetadataDto(existing);
      }

      const updated = await db.apiKey.update({
        where: { id: keyId },
        data: {
          status: "REVOKED",
          revokedAt: new Date(),
        },
        include: {
          project: {
            select: { name: true },
          },
        },
      });

      return toMetadataDto(updated);
    },

    async rotateKey(
      userId: string,
      keyId: string,
      input: RotateApiKeyInput
    ): Promise<CreatedApiKeyResult & { revokedKeyId: string }> {
      const existing = await assertOwnedKey(keyId, userId);
      if (existing.status === "REVOKED" || existing.revokedAt !== null) {
        throw new ApiError(
          400,
          "API_KEY_ALREADY_REVOKED",
          "Cannot rotate an already revoked API key"
        );
      }

      const material = generateMasterApiKey();
      const now = new Date();
      const nextExpiresAt =
        input.expiresAt !== undefined
          ? input.expiresAt
            ? new Date(input.expiresAt)
            : null
          : existing.expiresAt && existing.expiresAt > now
            ? existing.expiresAt
            : null;

      const replacement = await db.$transaction(async (tx) => {
        const claimed = await tx.apiKey.updateMany({
          where: {
            id: existing.id,
            userId,
            status: "ACTIVE",
            revokedAt: null,
          },
          data: {
            status: "REVOKED",
            revokedAt: now,
          },
        });

        if (claimed.count !== 1) {
          throw new ApiError(
            409,
            "API_KEY_ALREADY_REVOKED",
            "Cannot rotate an already revoked API key"
          );
        }

        return tx.apiKey.create({
          data: {
            name: input.name ?? existing.name,
            keyPrefix: material.keyPrefix,
            keyHash: material.keyHash,
            userId,
            projectId: existing.projectId,
            status: "ACTIVE",
            scopes: existing.scopes,
            expiresAt: nextExpiresAt,
          },
          include: {
            project: {
              select: { name: true },
            },
          },
        });
      });

      return {
        key: toMetadataDto(replacement),
        rawKey: material.rawKey,
        revokedKeyId: existing.id,
        securityNotice:
          "Copy and store your rotated MASTER_API key now. The previous key has been revoked immediately.",
      };
    },
  };
}
