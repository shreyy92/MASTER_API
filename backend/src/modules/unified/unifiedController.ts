import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../../utils/ApiError";
import { sendSuccess } from "../../utils/response";
import type { createUnifiedApiService } from "./unifiedApiService";
import type {
  CreateUnifiedApiInput,
  ListUnifiedApisQuery,
  UnifiedApiIdParam,
  UnifiedPreviewQuery,
  UnifiedRuntimeBody,
  UpdateUnifiedApiInput,
} from "./unifiedValidator";

export function createUnifiedController(
  unifiedService: ReturnType<typeof createUnifiedApiService>
) {
  return {
    async preview(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const query = res.locals.validatedQuery as UnifiedPreviewQuery;
        const catalogSlugs = query.catalogSlugs
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const result = await unifiedService.previewBuilderSelection(
          req.user.id,
          query.projectId,
          catalogSlugs
        );
        sendSuccess(res, result, "Unified API builder preview retrieved");
      } catch (err) {
        next(err);
      }
    },

    async list(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const query = res.locals.validatedQuery as ListUnifiedApisQuery;
        const data = await unifiedService.listConfigurations(req.user.id, query);
        sendSuccess(res, data, "Unified API configurations retrieved");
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
        const body = res.locals.validatedBody as CreateUnifiedApiInput;
        const created = await unifiedService.createConfiguration(
          req.user.id,
          body
        );
        sendSuccess(
          res,
          { unifiedApi: created },
          "Unified API configuration created",
          201
        );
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
        const { id } = res.locals.validatedParams as UnifiedApiIdParam;
        const unifiedApi = await unifiedService.getConfigurationById(
          req.user.id,
          id
        );
        sendSuccess(res, { unifiedApi }, "Unified API configuration retrieved");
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
        const { id } = res.locals.validatedParams as UnifiedApiIdParam;
        const body = res.locals.validatedBody as UpdateUnifiedApiInput;
        const unifiedApi = await unifiedService.updateConfiguration(
          req.user.id,
          id,
          body
        );
        sendSuccess(res, { unifiedApi }, "Unified API configuration updated");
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
        const { id } = res.locals.validatedParams as UnifiedApiIdParam;
        const result = await unifiedService.deleteConfiguration(
          req.user.id,
          id
        );
        sendSuccess(res, result, "Unified API configuration deleted");
      } catch (err) {
        next(err);
      }
    },

    async executeRuntime(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.apiKeyContext) {
          throw new ApiError(
            401,
            "API_KEY_MISSING",
            "Authenticated MASTER_API key context is required"
          );
        }

        const topicSlug = String(req.params.topicSlug ?? "").trim();
        const capabilitySegment = req.params.action
          ? `${String(req.params.capability)}.${String(req.params.action)}`
          : String(req.params.capability ?? "").trim();

        const body = res.locals.validatedBody as UnifiedRuntimeBody;

        const payload = await unifiedService.executeUnifiedCapability({
          topicSlug,
          rawCapabilitySegment: capabilitySegment,
          parameters: body.parameters,
          headers: body.headers,
          consent: body.consent,
          includeRaw: body.includeRaw,
          apiKeyContext: req.apiKeyContext,
        });

        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },
  };
}
