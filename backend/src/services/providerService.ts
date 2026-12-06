import type { Prisma } from "@prisma/client";

import { prisma } from "../config/database";
import type { ProviderAccessType, ProviderStatus } from "../models";
import type { PaginationMeta } from "../types/api";
import type { ListProvidersQuery } from "../validators/providerValidator";

export interface ProviderRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  accessType: ProviderAccessType;
  status: ProviderStatus;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ListProvidersResult {
  items: ProviderRecord[];
  pagination: PaginationMeta;
}

export async function listProviders(
  query: ListProvidersQuery
): Promise<ListProvidersResult> {
  const { page, limit, search, categorySlug, accessType, status } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ApiProviderWhereInput = {
    ...(accessType ? { accessType } : {}),
    ...(status ? { status } : {}),
    ...(categorySlug
      ? {
          categories: {
            some: {
              category: { slug: categorySlug },
            },
          },
        }
      : {}),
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
    prisma.apiProvider.findMany({
      where,
      skip,
      take: limit,
      // Honors MASTER_API's provider-selection ordering: PUBLIC_NO_KEY -> FREE_TIER -> PAID
      orderBy: [{ accessType: "asc" }, { name: "asc" }],
      include: {
        categories: {
          include: {
            category: {
              select: {
                id: true,
                name: true,
                slug: true,
              },
            },
          },
        },
      },
    }),
    prisma.apiProvider.count({ where }),
  ]);

  const items: ProviderRecord[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    baseUrl: row.baseUrl,
    documentationUrl: row.documentationUrl,
    accessType: row.accessType,
    status: row.status,
    categories: row.categories.map((entry) => entry.category),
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
