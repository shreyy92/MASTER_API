import type { NextFunction, Request, Response } from "express";

import { listCategories } from "../services/categoryService";
import { sendSuccess } from "../utils/response";
import type { ListCategoriesQuery } from "../validators/categoryValidator";

export async function handleListCategories(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as ListCategoriesQuery;
    const data = await listCategories(query);
    sendSuccess(res, data, "API categories retrieved successfully");
  } catch (err) {
    next(err);
  }
}
