import type { NextFunction, Request, Response } from "express";

import type { createCatalogService } from "../services/catalogService";
import { sendSuccess } from "../utils/response";
import type {
  CatalogSlugParam,
  ListCatalogQuery,
} from "../validators/catalogValidator";

export function createCatalogController(
  catalogService: ReturnType<typeof createCatalogService>
) {
  return {
    async list(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as ListCatalogQuery;
        const data = await catalogService.listCatalogEntries(query);
        sendSuccess(res, data, "Catalogue retrieved successfully");
      } catch (err) {
        next(err);
      }
    },

    async search(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as ListCatalogQuery;
        const data = await catalogService.listCatalogEntries(query);
        sendSuccess(res, data, "Catalogue search completed successfully");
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
        const { slug } = res.locals.validatedParams as CatalogSlugParam;
        const data = await catalogService.getCatalogEntryBySlug(slug);
        sendSuccess(res, data, "Catalogue entry retrieved successfully");
      } catch (err) {
        next(err);
      }
    },
  };
}
