import type { NextFunction, Request, Response } from "express";

import type { createCategoryService } from "../services/categoryService";
import { sendSuccess } from "../utils/response";
import type { ListCatalogQuery } from "../validators/catalogValidator";
import type {
  CategorySlugParam,
  DiscoverCategoryBody,
  GetCategoryDetailQuery,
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
        const query = (res.locals.validatedQuery ?? {}) as Partial<GetCategoryDetailQuery>;
        const data = await categoryService.getCategoryBySlug(slug, {
          autoPopulate: Boolean(query.autoPopulate),
        });
        sendSuccess(res, data, "API category retrieved successfully");
      } catch (err) {
        next(err);
      }
    },

    async refresh(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const { slug } = res.locals.validatedParams as CategorySlugParam;
        const refresh = await categoryService.refreshCategoryBySlug(slug);
        const category = await categoryService.getCategoryBySlug(slug);
        sendSuccess(
          res,
          { refresh, category },
          "Category discovery refresh completed"
        );
      } catch (err) {
        next(err);
      }
    },

    async discoverTopic(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const body = res.locals.validatedBody as DiscoverCategoryBody;
        const result = await categoryService.discoverCategoryTopic(body);
        sendSuccess(
          res,
          result,
          result.addedCount > 0
            ? `Discovered ${result.addedCount} providers for ${result.categoryName}`
            : "Discovery scan completed"
        );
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
