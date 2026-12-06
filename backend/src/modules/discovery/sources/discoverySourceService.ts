import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ApiError } from "../../../utils/ApiError";

export function createDiscoverySourceService(db: PrismaClient = defaultPrisma) {
  return {
    async listSources(options: { enabledOnly?: boolean } = {}) {
      const where = options.enabledOnly ? { enabled: true } : {};
      return db.discoverySource.findMany({
        where,
        orderBy: [{ enabled: "desc" }, { name: "asc" }],
      });
    },

    async getSourceBySlugOrThrow(slug: string) {
      const source = await db.discoverySource.findUnique({
        where: { slug },
      });
      if (!source) {
        throw new ApiError(
          404,
          "DISCOVERY_SOURCE_NOT_FOUND",
          `Discovery source "${slug}" was not found`
        );
      }
      return source;
    },

    async getEnabledSourceBySlugOrThrow(slug: string) {
      const source = await this.getSourceBySlugOrThrow(slug);
      if (!source.enabled) {
        throw new ApiError(
          409,
          "DISCOVERY_SOURCE_DISABLED",
          `Discovery source "${slug}" is currently disabled`
        );
      }
      return source;
    },
  };
}
