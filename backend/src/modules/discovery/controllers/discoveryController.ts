import type { PrismaClient } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";

import { prisma as defaultPrisma } from "../../../config/database";
import { sendSuccess } from "../../../utils/response";
import { createComparisonService } from "../services/comparisonService";
import { createDiscoveryEngineService } from "../services/discoveryEngineService";
import { createDiscoverySourceService } from "../sources/discoverySourceService";
import { type CompareQueryInput } from "../validators/discoveryValidator";

export function createDiscoveryController(db: PrismaClient = defaultPrisma) {
  const engine = createDiscoveryEngineService(db);
  const sourceService = createDiscoverySourceService(db);
  const comparisonService = createComparisonService(db);

  return {
    async getStatus(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const snapshot = await engine.getDiscoveryStatusSnapshot();
        sendSuccess(res, snapshot, "Discovery and catalogue status retrieved");
      } catch (err) {
        next(err);
      }
    },

    async listSources(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const sources = await sourceService.listSources({ enabledOnly: true });
        sendSuccess(
          res,
          {
            items: sources.map((s) => ({
              id: s.id,
              name: s.name,
              slug: s.slug,
              sourceType: s.sourceType,
              documentationUrl: s.documentationUrl,
              licenseName: s.licenseName,
              trustLevel: s.trustLevel,
              lastRunAt: s.lastRunAt,
              lastSuccessfulRunAt: s.lastSuccessfulRunAt,
            })),
          },
          "Enabled discovery sources retrieved"
        );
      } catch (err) {
        next(err);
      }
    },

    async compareProviders(
      _req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> {
      try {
        const query = res.locals.validatedQuery as CompareQueryInput;
        const slugs = query.slugs
          ? query.slugs
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;

        const comparison = await comparisonService.compareProviders({
          search: query.search,
          category: query.category,
          slugs,
          limit: query.limit,
        });

        sendSuccess(res, comparison, "Provider comparison retrieved");
      } catch (err) {
        next(err);
      }
    },
  };
}
