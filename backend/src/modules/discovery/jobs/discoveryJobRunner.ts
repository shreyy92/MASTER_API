import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { createDiscoveryEngineService, type RunDiscoveryInput } from "../services/discoveryEngineService";
import type { SafeFetchOptions } from "../types/discoveryTypes";

export function createDiscoveryJobRunner(db: PrismaClient = defaultPrisma) {
  const engine = createDiscoveryEngineService(db);

  return {
    async triggerSourceDiscovery(input: RunDiscoveryInput) {
      return engine.runDiscoveryForSource(input);
    },

    async triggerReverificationBatch(options?: {
      limit?: number;
      safeFetchOptions?: SafeFetchOptions;
    }) {
      return engine.reverifyPendingOrFailed(options);
    },

    async listRunHistory(limit = 20) {
      return db.discoveryRun.findMany({
        orderBy: [{ startedAt: "desc" }],
        take: limit,
        include: {
          source: { select: { name: true, slug: true, sourceType: true } },
        },
      });
    },
  };
}
