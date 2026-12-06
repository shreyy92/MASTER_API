import type { PrismaClient } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";

import { prisma as defaultPrisma } from "../config/database";
import { ApiError } from "../utils/ApiError";
import {
  extractApiKeyPrefix,
  hashMasterApiKey,
  timingSafeEqualHex,
} from "../utils/crypto";

export interface ApiKeyAuthOptions {
  requiredScopes?: string[];
  requiredAnyScopes?: string[];
  db?: PrismaClient;
}

export function requireApiKey(options: ApiKeyAuthOptions = {}) {
  const { requiredScopes = [], requiredAnyScopes = [], db = defaultPrisma } = options;

  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const authHeader = req.get("authorization");
      if (!authHeader) {
        throw new ApiError(
          401,
          "API_KEY_MISSING",
          "Authorization header with Bearer API key is required"
        );
      }

      const [scheme, rawToken, ...extra] = authHeader.trim().split(/\s+/);
      if (scheme !== "Bearer" || !rawToken || extra.length > 0) {
        throw new ApiError(
          401,
          "API_KEY_MALFORMED",
          "Authorization header must use format: Bearer <ma_live_key>"
        );
      }

      const prefix = extractApiKeyPrefix(rawToken);
      if (!prefix) {
        throw new ApiError(
          401,
          "API_KEY_INVALID_FORMAT",
          "API key format or prefix is invalid"
        );
      }

      const computedHash = hashMasterApiKey(rawToken);

      const record = await db.apiKey.findUnique({
        where: { keyHash: computedHash },
        select: {
          id: true,
          keyPrefix: true,
          keyHash: true,
          userId: true,
          projectId: true,
          status: true,
          scopes: true,
          expiresAt: true,
          revokedAt: true,
        },
      });

      if (!record || !timingSafeEqualHex(computedHash, record.keyHash)) {
        throw new ApiError(401, "INVALID_API_KEY", "Invalid MASTER_API key");
      }

      if (record.status === "REVOKED" || record.revokedAt !== null) {
        throw new ApiError(
          401,
          "API_KEY_REVOKED",
          "This MASTER_API key has been revoked"
        );
      }

      const now = new Date();
      if (
        record.status === "EXPIRED" ||
        (record.expiresAt !== null && record.expiresAt <= now)
      ) {
        if (record.status === "ACTIVE") {
          await db.apiKey
            .update({
              where: { id: record.id },
              data: { status: "EXPIRED" },
            })
            .catch(() => undefined);
        }
        throw new ApiError(
          401,
          "API_KEY_EXPIRED",
          "This MASTER_API key has expired"
        );
      }

      if (record.status !== "ACTIVE") {
        throw new ApiError(401, "API_KEY_INACTIVE", "MASTER_API key is not active");
      }

      const missingScope = requiredScopes.find(
        (scope) => !record.scopes.includes(scope)
      );
      if (missingScope) {
        throw new ApiError(
          403,
          "INSUFFICIENT_SCOPE",
          `API key lacks required scope: ${missingScope}`
        );
      }

      if (
        requiredAnyScopes.length > 0 &&
        !requiredAnyScopes.some((scope) => record.scopes.includes(scope))
      ) {
        throw new ApiError(
          403,
          "INSUFFICIENT_SCOPE",
          `API key requires one of scopes: ${requiredAnyScopes.join(", ")}`
        );
      }

      req.apiKeyContext = {
        keyId: record.id,
        keyPrefix: record.keyPrefix,
        userId: record.userId,
        projectId: record.projectId,
        scopes: record.scopes,
      };

      // Update lastUsedAt without blocking request or leaking raw secrets
      await db.apiKey
        .update({
          where: { id: record.id },
          data: { lastUsedAt: now },
        })
        .catch(() => undefined);

      next();
    } catch (err) {
      next(err);
    }
  };
}
