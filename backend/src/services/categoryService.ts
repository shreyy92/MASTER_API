import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../config/database";
import type { CategoryStatus } from "../models";
import { createCatalogueRefreshService } from "../modules/discovery/services/catalogueRefreshService";
import {
  type CategoryCoverageMetrics,
  createCategoryCoverageService,
} from "../modules/discovery/services/categoryCoverageService";
import type { SafeFetchOptions } from "../modules/discovery/types/discoveryTypes";
import type { PaginationMeta } from "../types/api";
import { ApiError } from "../utils/ApiError";
import type { ListCatalogQuery } from "../validators/catalogValidator";
import type { ListCategoriesQuery } from "../validators/categoryValidator";
import { createCatalogService } from "./catalogService";

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  displayOrder: number;
  status: CategoryStatus;
  providerCount: number;
  apiCount: number;
  lastDiscoveryAt: Date | null;
  coverage?: CategoryCoverageMetrics;
  recentUpdates?: Array<{
    id: string;
    eventType: string;
    sourceName: string;
    sourceUrl: string | null;
    summary: string;
    checkedAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListCategoriesResult {
  items: CategoryRecord[];
  pagination: PaginationMeta;
}

export function createCategoryService(
  db: PrismaClient = defaultPrisma,
  deps: { safeFetchOptions?: SafeFetchOptions } = {}
) {
  const catalogService = createCatalogService(db);
  const coverageService = createCategoryCoverageService(db);
  const refreshService = createCatalogueRefreshService(db, deps);

  function toRecord(
    row: {
      id: string;
      name: string;
      slug: string;
      description: string | null;
      icon: string;
      displayOrder: number;
      status: CategoryStatus;
      lastDiscoveryAt?: Date | null;
      createdAt: Date;
      updatedAt: Date;
      _count: { providers: number; catalogEntries: number };
    },
    coverage?: CategoryCoverageMetrics,
    recentUpdates?: CategoryRecord["recentUpdates"]
  ): CategoryRecord {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      icon: row.icon,
      displayOrder: row.displayOrder,
      status: row.status,
      providerCount: row._count.providers,
      apiCount: row._count.catalogEntries,
      lastDiscoveryAt: row.lastDiscoveryAt ?? null,
      ...(coverage ? { coverage } : {}),
      ...(recentUpdates ? { recentUpdates } : {}),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  return {
    async listCategories(
      query: ListCategoriesQuery
    ): Promise<ListCategoriesResult> {
      const { page, limit, search, status } = query;
      const skip = (page - 1) * limit;

      const where: Prisma.ApiCategoryWhereInput = {
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
                { slug: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      };

      const [rows, total] = await Promise.all([
        db.apiCategory.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
          include: {
            _count: {
              select: { providers: true, catalogEntries: true },
            },
          },
        }),
        db.apiCategory.count({ where }),
      ]);

      const coverageMap = await coverageService.getCoverageByCategoryIds(
        rows.map((r) => r.id)
      );

      return {
        items: rows.map((row) => toRecord(row, coverageMap.get(row.id))),
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      };
    },

    async getCategoryBySlug(
      slug: string,
      options: { autoPopulate?: boolean } = {}
    ): Promise<CategoryRecord> {
      let row = await db.apiCategory.findUnique({
        where: { slug },
        include: {
          _count: {
            select: { providers: true, catalogEntries: true },
          },
        },
      });

      if (!row) {
        throw new ApiError(404, "CATEGORY_NOT_FOUND", "API category was not found");
      }

      if (options.autoPopulate && row._count.catalogEntries === 0) {
        await refreshService.ensureCategoryPopulated(slug, {
          minApis: 4,
          verifyUrls: true,
        });
        const refreshedRow = await db.apiCategory.findUnique({
          where: { slug },
          include: {
            _count: {
              select: { providers: true, catalogEntries: true },
            },
          },
        });
        if (refreshedRow) {
          row = refreshedRow;
        }
      }

      const [coverage, recentUpdates] = await Promise.all([
        coverageService.getCoverageBySlug(slug),
        db.providerUpdateHistory.findMany({
          where: { categorySlug: slug },
          take: 10,
          orderBy: [{ checkedAt: "desc" }],
        }),
      ]);

      return toRecord(
        row,
        coverage ?? undefined,
        recentUpdates.map((u) => ({
          id: u.id,
          eventType: u.eventType,
          sourceName: u.sourceName,
          sourceUrl: u.sourceUrl,
          summary: u.summary,
          checkedAt: u.checkedAt,
        }))
      );
    },

    async refreshCategoryBySlug(slug: string) {
      return refreshService.refreshCategory(slug, {
        mode: "manual",
        limit: 8,
        verifyUrls: true,
        validateExisting: true,
        force: true,
      });
    },

    async discoverCategoryTopic(input: {
      topic: string;
      limit?: number;
      verifyUrls?: boolean;
    }) {
      return refreshService.discoverAndPopulateUnknownTopic(input.topic, {
        limit: input.limit ?? 8,
        verifyUrls: input.verifyUrls ?? true,
      });
    },

    async listCategoryApis(slug: string, query: ListCatalogQuery) {
      await this.getCategoryBySlug(slug);
      return catalogService.listCatalogEntries({
        ...query,
        category: slug,
      });
    },
  };
}
