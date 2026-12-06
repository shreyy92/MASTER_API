import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../../../utils/ApiError";
import { sendSuccess } from "../../../utils/response";
import type { createRoutingService } from "../services/routingService";
import type {
  RouteRequestBody,
  RoutingUsageQuery,
} from "../validators/routingValidator";

export function createRoutingController(
  routingService: ReturnType<typeof createRoutingService>
) {
  const historyService = routingService.getHistoryService();

  return {
    async listCapabilities(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const items = await routingService.listCapabilitiesWithEligibility();
        sendSuccess(res, { items }, "Supported routing capabilities retrieved");
      } catch (err) {
        next(err);
      }
    },

    async listProviderHealth(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const items = await routingService.getAllProviderHealthOverview();
        sendSuccess(res, { items }, "Provider health overview retrieved");
      } catch (err) {
        next(err);
      }
    },

    async route(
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

        const body = res.locals.validatedBody as RouteRequestBody;
        const result = await routingService.routeRequest({
          capability: body.capability,
          parameters: body.parameters,
          headers: body.headers,
          preferences: body.preferences,
          consent: body.consent,
          fallback: body.fallback,
          includeRaw: body.includeRaw,
          apiKeyContext: req.apiKeyContext,
        });

        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    },

    async getRoutingUsage(
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        if (!req.user) {
          throw new ApiError(401, "UNAUTHORIZED", "Authentication required");
        }
        const query = res.locals.validatedQuery as RoutingUsageQuery;
        const data = await historyService.getUserRoutingAnalytics(
          req.user.id,
          query
        );
        sendSuccess(res, data, "Routing history and analytics retrieved");
      } catch (err) {
        next(err);
      }
    },
  };
}
