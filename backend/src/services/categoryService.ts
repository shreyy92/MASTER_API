import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../config/database";
import type { CategoryStatus } from "../models";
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
  createdAt: Date;
  updatedAt: Date;
}

export interface ListCategoriesResult {
  items: CategoryRecord[];
  pagination: PaginationMeta;
}

export function createCategoryService(db: PrismaClient = defaultPrisma) {
  const catalogService = createCatalogService(db);

  function toRecord(row: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    icon: string;
    displayOrder: number;
    status: CategoryStatus;
    createdAt: Date;
    updatedAt: Date;
    _count: { providers: number; catalogEntries: number };
  }): CategoryRecord {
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

      return {
        items: rows.map(toRecord),
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      };
    },

    async getCategoryBySlug(slug: string): Promise<CategoryRecord> {
      const row = await db.apiCategory.findUnique({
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

      return toRecord(row);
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
