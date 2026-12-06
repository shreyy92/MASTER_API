import type { NextFunction, Request, Response } from "express";

import { listProviders } from "../services/providerService";
import { sendSuccess } from "../utils/response";
import type { ListProvidersQuery } from "../validators/providerValidator";

export async function handleListProviders(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = res.locals.validatedQuery as ListProvidersQuery;
    const data = await listProviders(query);
    sendSuccess(res, data, "API providers retrieved successfully");
  } catch (err) {
    next(err);
  }
}
