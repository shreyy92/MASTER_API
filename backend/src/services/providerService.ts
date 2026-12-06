import type { Prisma, PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../config/database";
import type {
  AuthenticationType,
  CatalogVerificationStatus,
  ProviderAccessType,
  ProviderStatus,
} from "../models";
import type { PaginationMeta } from "../types/api";
import { ApiError } from "../utils/ApiError";
import type { ListCatalogQuery } from "../validators/catalogValidator";
import type { ListProvidersQuery } from "../validators/providerValidator";
import { createCatalogService, type CatalogEntrySummary } from "./catalogService";

export interface ProviderSummaryRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  websiteUrl: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  logoUrl: string | null;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  status: ProviderStatus;
  supportedRegions: string[];
  termsUrl: string | null;
  privacyUrl: string | null;
  verificationStatus: CatalogVerificationStatus;
  sourceUrl: string | null;
  lastVerifiedAt: Date | null;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
  apiCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProviderDetailRecord extends ProviderSummaryRecord {
  apis: CatalogEntrySummary[];
}

export interface ListProvidersResult {
  items: ProviderSummaryRecord[];
  pagination: PaginationMeta;
}

export function createProviderService(db: PrismaClient = defaultPrisma) {
  const catalogService = createCatalogService(db);

  function toSummary(row: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    websiteUrl: string | null;
    baseUrl: string;
    documentationUrl: string | null;
    logoUrl: string | null;
    accessType: ProviderAccessType;
    authenticationType: AuthenticationType;
    status: ProviderStatus;
    supportedRegions: string[];
    termsUrl: string | null;
    privacyUrl: string | null;
    verificationStatus: CatalogVerificationStatus;
    sourceUrl: string | null;
    lastVerifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    categories: Array<{
      category: { id: string; name: string; slug: string };
    }>;
    _count: { catalogEntries: number };
  }): ProviderSummaryRecord {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      websiteUrl: row.websiteUrl,
      baseUrl: row.baseUrl,
      documentationUrl: row.documentationUrl,
      logoUrl: row.logoUrl,
      accessType: row.accessType,
      authenticationType: row.authenticationType,
      status: row.status,
      supportedRegions: row.supportedRegions,
      termsUrl: row.termsUrl,
      privacyUrl: row.privacyUrl,
      verificationStatus: row.verificationStatus,
      sourceUrl: row.sourceUrl,
      lastVerifiedAt: row.lastVerifiedAt,
      categories: row.categories.map((entry) => entry.category),
      apiCount: row._count.catalogEntries,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  return {
    async listProviders(
      query: ListProvidersQuery
    ): Promise<ListProvidersResult> {
      const {
        page,
        limit,
        search,
        category,
        categorySlug,
        accessType,
        authenticationType,
        status,
        sortBy,
        sortOrder,
      } = query;
      const skip = (page - 1) * limit;
      const resolvedCategory = category ?? categorySlug;

      const where: Prisma.ApiProviderWhereInput = {
        ...(accessType ? { accessType } : {}),
        ...(authenticationType ? { authenticationType } : {}),
        ...(status ? { status } : {}),
        ...(resolvedCategory
          ? {
              categories: {
                some: {
                  category: { slug: resolvedCategory },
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

      const orderBy: Prisma.ApiProviderOrderByWithRelationInput[] =
        sortBy === "accessType"
          ? [{ accessType: sortOrder }, { name: "asc" }]
          : [{ [sortBy]: sortOrder }, { name: "asc" }];

      const [rows, total] = await Promise.all([
        db.apiProvider.findMany({
          where,
          skip,
          take: limit,
          orderBy,
          include: {
            categories: {
              include: {
                category: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
            _count: {
              select: { catalogEntries: true },
            },
          },
        }),
        db.apiProvider.count({ where }),
      ]);

      return {
        items: rows.map(toSummary),
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      };
    },

    async getProviderBySlug(slug: string): Promise<ProviderDetailRecord> {
      const row = await db.apiProvider.findUnique({
        where: { slug },
        include: {
          categories: {
            include: {
              category: {
                select: { id: true, name: true, slug: true },
              },
            },
          },
          _count: {
            select: { catalogEntries: true },
          },
        },
      });

      if (!row) {
        throw new ApiError(404, "PROVIDER_NOT_FOUND", "API provider was not found");
      }

      const apisResult = await catalogService.listCatalogEntries({
        provider: slug,
        page: 1,
        limit: 50,
        sortBy: "accessType",
        sortOrder: "asc",
      });

      return {
        ...toSummary(row),
        apis: apisResult.items,
      };
    },

    async listProviderApis(slug: string, query: ListCatalogQuery) {
      const exists = await db.apiProvider.findUnique({
        where: { slug },
        select: { id: true },
      });

      if (!exists) {
        throw new ApiError(404, "PROVIDER_NOT_FOUND", "API provider was not found");
      }

      return catalogService.listCatalogEntries({
        ...query,
        provider: slug,
      });
    },
  };
}
