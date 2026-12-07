import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../../../utils/ApiError";
import { sendSuccess } from "../../../utils/response";
import type { createExecutionService } from "../services/executionService";
import type {
  ExecuteCatalogSlugParam,
  ExecuteRequestBody,
  UsageQueryInput,
} from "../validators/executionValidator";

export function createExecutionController(
  executionService: ReturnType<typeof createExecutionService>
) {
  const usageService = executionService.getUsageService();

  return {
    async listExecutableCatalog(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const items = await executionService.listExecutableCatalog();
        sendSuccess(
          res,
          { items },
          "Executable catalogue entries retrieved"
        );
      } catch (err) {
        next(err);
      }
    },

    async execute(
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

        const { catalogSlug } = res.locals
          .validatedParams as ExecuteCatalogSlugParam;
        const body = res.locals.validatedBody as ExecuteRequestBody;

        const payload = await executionService.executeCatalogEntry({
          catalogSlug,
          operation: body.operation,
          parameters: body.parameters,
          headers: body.headers,
          consent: body.consent,
          includeRaw: body.includeRaw,
          correlationRequestId: req.requestId,
          apiKeyContext: req.apiKeyContext,
        });

        res.status(200).json(payload);
      } catch (err) {
        next(err);
      }
    },

    async getUsageSummary(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const query = res.locals.validatedQuery as UsageQueryInput;
        const data = await usageService.getUserUsageSummary(req.user.id, query);
        sendSuccess(res, data, "Execution usage telemetry retrieved");
      } catch (err) {
        next(err);
      }
    },
  };
}
