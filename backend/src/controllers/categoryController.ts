import type { NextFunction, Request, Response } from "express";

import type { createCategoryService } from "../services/categoryService";
import { sendSuccess } from "../utils/response";
import type { ListCatalogQuery } from "../validators/catalogValidator";
import type {
  CategorySlugParam,
  ListCategoriesQuery,
} from "../validators/categoryValidator";

export function createCategoryController(
  categoryService: ReturnType<typeof createCategoryService>
) {
  return {
    async list(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as ListCategoriesQuery;
        const data = await categoryService.listCategories(query);
        sendSuccess(res, data, "API categories retrieved successfully");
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
        const { slug } = res.locals.validatedParams as CategorySlugParam;
        const data = await categoryService.getCategoryBySlug(slug);
        sendSuccess(res, data, "API category retrieved successfully");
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
        const { slug } = res.locals.validatedParams as CategorySlugParam;
        const query = res.locals.validatedQuery as ListCatalogQuery;
        const data = await categoryService.listCategoryApis(slug, query);
        sendSuccess(res, data, "Category APIs retrieved successfully");
      } catch (err) {
        next(err);
      }
    },
  };
}
