import type { Prisma } from "@prisma/client";

import { prisma } from "../config/database";
import type { PaginationMeta } from "../types/api";
import type { ListCategoriesQuery } from "../validators/categoryValidator";

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  providerCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListCategoriesResult {
  items: CategoryRecord[];
  pagination: PaginationMeta;
}

export async function listCategories(
  query: ListCategoriesQuery
): Promise<ListCategoriesResult> {
  const { page, limit, search } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ApiCategoryWhereInput = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
          { slug: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const [rows, total] = await Promise.all([
    prisma.apiCategory.findMany({
      where,
      skip,
      take: limit,
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: { providers: true },
        },
      },
    }),
    prisma.apiCategory.count({ where }),
  ]);

  const items: CategoryRecord[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    providerCount: row._count.providers,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }));

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
