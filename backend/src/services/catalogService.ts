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

export interface CatalogEntrySummary {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  requestMethod: string | null;
  endpointPath: string | null;
  status: ProviderStatus;
  rateLimit: string | null;
  freeTierLimit: string | null;
  pricingDescription: string | null;
  supportedRegions: string[];
  tags: string[];
  verificationStatus: CatalogVerificationStatus;
  openApiUrl: string | null;
  sourceUrl: string | null;
  lastVerifiedAt: Date | null;
  provider: {
    id: string;
    name: string;
    slug: string;
    websiteUrl: string | null;
  };
  category: {
    id: string;
    name: string;
    slug: string;
    icon: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface CatalogEntryDetail extends CatalogEntrySummary {
  capabilities: string[];
  inputParameters: Prisma.JsonValue | null;
  outputFormats: string[];
  supportedOperations: string[];
  usageRestrictions: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  deprecationNotes: string | null;
}

export interface ListCatalogResult {
  items: CatalogEntrySummary[];
  pagination: PaginationMeta;
}

export function createCatalogService(db: PrismaClient = defaultPrisma) {
  function toSummary(row: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    baseUrl: string;
    documentationUrl: string | null;
    accessType: ProviderAccessType;
    authenticationType: AuthenticationType;
    requestMethod: string | null;
    endpointPath: string | null;
    status: ProviderStatus;
    rateLimit: string | null;
    freeTierLimit: string | null;
    pricingDescription: string | null;
    supportedRegions: string[];
    tags: string[];
    verificationStatus: CatalogVerificationStatus;
    openApiUrl?: string | null;
    sourceUrl: string | null;
    lastVerifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    provider: {
      id: string;
      name: string;
      slug: string;
      websiteUrl: string | null;
    };
    category: {
      id: string;
      name: string;
      slug: string;
      icon: string;
    };
  }): CatalogEntrySummary {
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      description: row.description,
      baseUrl: row.baseUrl,
      documentationUrl: row.documentationUrl,
      accessType: row.accessType,
      authenticationType: row.authenticationType,
      requestMethod: row.requestMethod,
      endpointPath: row.endpointPath,
      status: row.status,
      rateLimit: row.rateLimit,
      freeTierLimit: row.freeTierLimit,
      pricingDescription: row.pricingDescription,
      supportedRegions: row.supportedRegions,
      tags: row.tags,
      verificationStatus: row.verificationStatus,
      openApiUrl: row.openApiUrl ?? null,
      sourceUrl: row.sourceUrl,
      lastVerifiedAt: row.lastVerifiedAt,
      provider: row.provider,
      category: row.category,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  return {
    async listCatalogEntries(
      query: ListCatalogQuery
    ): Promise<ListCatalogResult> {
      const {
        category,
        provider,
        accessType,
        authenticationType,
        status,
        search,
        page,
        limit,
        sortBy,
        sortOrder,
      } = query;

      const skip = (page - 1) * limit;
      const trimmedSearch = search?.trim();

      const where: Prisma.ApiCatalogEntryWhereInput = {
        ...(category ? { category: { slug: category } } : {}),
        ...(provider ? { provider: { slug: provider } } : {}),
        ...(accessType ? { accessType } : {}),
        ...(authenticationType ? { authenticationType } : {}),
        ...(status ? { status } : {}),
        ...(trimmedSearch
          ? {
              OR: [
                { name: { contains: trimmedSearch, mode: "insensitive" } },
                { description: { contains: trimmedSearch, mode: "insensitive" } },
                { slug: { contains: trimmedSearch, mode: "insensitive" } },
                { tags: { has: trimmedSearch.toLowerCase() } },
                {
                  provider: {
                    name: { contains: trimmedSearch, mode: "insensitive" },
                  },
                },
                {
                  category: {
                    name: { contains: trimmedSearch, mode: "insensitive" },
                  },
                },
              ],
            }
          : {}),
      };

      const orderBy: Prisma.ApiCatalogEntryOrderByWithRelationInput[] =
        sortBy === "accessType"
          ? [{ accessType: sortOrder }, { name: "asc" }]
          : [{ [sortBy]: sortOrder }, { name: "asc" }];

      const [rows, total] = await Promise.all([
        db.apiCatalogEntry.findMany({
          where,
          skip,
          take: limit,
          orderBy,
          include: {
            provider: {
              select: {
                id: true,
                name: true,
                slug: true,
                websiteUrl: true,
              },
            },
            category: {
              select: {
                id: true,
                name: true,
                slug: true,
                icon: true,
              },
            },
          },
        }),
        db.apiCatalogEntry.count({ where }),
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

    async getCatalogEntryBySlug(slug: string): Promise<CatalogEntryDetail> {
      const row = await db.apiCatalogEntry.findUnique({
        where: { slug },
        include: {
          provider: {
            select: {
              id: true,
              name: true,
              slug: true,
              websiteUrl: true,
            },
          },
          category: {
            select: {
              id: true,
              name: true,
              slug: true,
              icon: true,
            },
          },
        },
      });

      if (!row) {
        throw new ApiError(
          404,
          "CATALOG_ENTRY_NOT_FOUND",
          "Catalogue API entry was not found"
        );
      }

      return {
        ...toSummary(row),
        capabilities: row.capabilities,
        inputParameters: row.inputParameters,
        outputFormats: row.outputFormats,
        supportedOperations: row.supportedOperations,
        usageRestrictions: row.usageRestrictions,
        termsUrl: row.termsUrl,
        privacyUrl: row.privacyUrl,
        deprecationNotes: row.deprecationNotes,
      };
    },
  };
}
