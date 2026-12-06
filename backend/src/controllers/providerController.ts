import type { NextFunction, Request, Response } from "express";

import type { createProviderService } from "../services/providerService";
import { sendSuccess } from "../utils/response";
import type { ListCatalogQuery } from "../validators/catalogValidator";
import type {
  ListProvidersQuery,
  ProviderSlugParam,
} from "../validators/providerValidator";

export function createProviderController(
  providerService: ReturnType<typeof createProviderService>
) {
  return {
    async list(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as ListProvidersQuery;
        const data = await providerService.listProviders(query);
        sendSuccess(res, data, "API providers retrieved successfully");
      } catch (err) {
        next(err);
      }
    },

    async getBySlug(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const { slug } = res.locals.validatedParams as ProviderSlugParam;
        const data = await providerService.getProviderBySlug(slug);
        sendSuccess(res, data, "API provider retrieved successfully");
      } catch (err) {
        next(err);
      }
    },

    async listApis(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const { slug } = res.locals.validatedParams as ProviderSlugParam;
        const query = res.locals.validatedQuery as ListCatalogQuery;
        const data = await providerService.listProviderApis(slug, query);
        sendSuccess(res, data, "Provider APIs retrieved successfully");
      } catch (err) {
        next(err);
      }
    },
  };
}
