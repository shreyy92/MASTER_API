import type { NextFunction, Request, Response } from "express";

import type { createApiKeyService } from "../services/apiKeyService";
import { ApiError } from "../utils/ApiError";
import { sendSuccess } from "../utils/response";
import type {
  CreateApiKeyInput,
  KeyIdParam,
  ListKeysQuery,
  RotateApiKeyInput,
  UpdateApiKeyInput,
} from "../validators/apiKeyValidator";

export function createApiKeyController(
  apiKeyService: ReturnType<typeof createApiKeyService>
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
        const query = res.locals.validatedQuery as ListKeysQuery;
        const keys = await apiKeyService.listUserKeys(req.user.id, query);
        sendSuccess(res, { items: keys }, "API keys retrieved successfully");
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
        const input = res.locals.validatedBody as CreateApiKeyInput;
        const created = await apiKeyService.createKey(req.user.id, input);
        sendSuccess(res, created, "API key generated successfully", 201);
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
        const { id } = res.locals.validatedParams as KeyIdParam;
        const key = await apiKeyService.getKeyMetadata(req.user.id, id);
        sendSuccess(res, key, "API key metadata retrieved successfully");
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
        const { id } = res.locals.validatedParams as KeyIdParam;
        const input = res.locals.validatedBody as UpdateApiKeyInput;
        const updated = await apiKeyService.updateKeyMetadata(
          req.user.id,
          id,
          input
        );
        sendSuccess(res, updated, "API key updated successfully");
      } catch (err) {
        next(err);
      }
    },

    async revoke(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as KeyIdParam;
        const revoked = await apiKeyService.revokeKey(req.user.id, id);
        sendSuccess(res, revoked, "API key revoked successfully");
      } catch (err) {
        next(err);
      }
    },

    async rotate(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const { id } = res.locals.validatedParams as KeyIdParam;
        const input = (res.locals.validatedBody ?? {}) as RotateApiKeyInput;
        const rotated = await apiKeyService.rotateKey(req.user.id, id, input);
        sendSuccess(res, rotated, "API key rotated successfully", 201);
      } catch (err) {
        next(err);
      }
    },
  };
}
