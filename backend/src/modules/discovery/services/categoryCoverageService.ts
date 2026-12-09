import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";

export interface ExpansionCategorySpec {
  name: string;
  slug: string;
  description: string;
  icon: string;
  displayOrder: number;
}

/**
 * Additional ecosystem domain categories beyond the 11 core seeded categories.
 * Kept separate from seedProviderCatalogue() so STEP 5 seed tests retain exact
 * initial fixture counts, while allowing live database seeding and automatic
 * discovery to populate these domains on demand.
 */
export const ECOSYSTEM_EXPANSION_CATEGORIES: ExpansionCategorySpec[] = [
  {
    name: "Machine Learning",
    slug: "machine-learning",
    description:
      "Model training, datasets, inference APIs, AutoML, and predictive ML tooling.",
    icon: "cpu",
    displayOrder: 12,
  },
  {
    name: "Image Processing & Vision",
    slug: "image-processing",
    description:
      "Computer vision, OCR, image transformation, optimization, and object detection APIs.",
    icon: "image",
    displayOrder: 13,
  },
  {
    name: "Natural Language Processing",
    slug: "natural-language-processing",
    description:
      "Text analysis, sentiment, tokenization, entity extraction, and language understanding.",
    icon: "sparkles",
    displayOrder: 14,
  },
  {
    name: "Cybersecurity & Threat Intel",
    slug: "cybersecurity",
    description:
      "Vulnerability lookups, breach intelligence, malware scanning, and security telemetry.",
    icon: "shield",
    displayOrder: 15,
  },
  {
    name: "Healthcare & Medical Data",
    slug: "healthcare",
    description:
      "Public health statistics, clinical terminology, drug databases, and medical research APIs.",
    icon: "heart-pulse",
    displayOrder: 16,
  },
  {
    name: "Education & Learning",
    slug: "education",
    description:
      "Academic repositories, course catalogues, library records, and educational datasets.",
    icon: "graduation-cap",
    displayOrder: 17,
  },
];

export interface CategoryCoverageMetrics {
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  totalDiscoveredApis: number;
  verifiedApis: number;
  partiallyVerifiedApis: number;
  unverifiedApis: number;
  freeNoKeyApis: number;
  freeTierApis: number;
  paidApis: number;
  unknownAccessApis: number;
  authRequiredCount: number;
  activeProviderCount: number;
  lastDiscoveryUpdate: string | null;
  needsPopulation: boolean;
}

export async function ensureEcosystemCategories(
  db: PrismaClient = defaultPrisma
): Promise<{ createdOrUpdated: number }> {
  let count = 0;
  for (const spec of ECOSYSTEM_EXPANSION_CATEGORIES) {
    await db.apiCategory.upsert({
      where: { slug: spec.slug },
      update: {
        name: spec.name,
        description: spec.description,
        icon: spec.icon,
        displayOrder: spec.displayOrder,
        status: "ACTIVE",
      },
      create: {
        name: spec.name,
        slug: spec.slug,
        description: spec.description,
        icon: spec.icon,
        displayOrder: spec.displayOrder,
        status: "ACTIVE",
      },
    });
    count += 1;
  }
  return { createdOrUpdated: count };
}

export function createCategoryCoverageService(
  db: PrismaClient = defaultPrisma
) {
  return {
    async getCoverageByCategoryIds(
      categoryIds?: string[],
      minTargetPerCategory = 3
    ): Promise<Map<string, CategoryCoverageMetrics>> {
      const categories = await db.apiCategory.findMany({
        where: categoryIds && categoryIds.length > 0 ? { status: "ACTIVE" } : {},
        orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      });

      const targetCategories =
        categoryIds && categoryIds.length > 0
          ? categories.filter((c) => categoryIds.includes(c.id))
          : categories;

      const allEntries = await db.apiCatalogEntry.findMany({
        where: { status: "ACTIVE" },
        select: {
          id: true,
          categoryId: true,
          providerId: true,
          accessType: true,
          authenticationType: true,
          verificationStatus: true,
          lastVerifiedAt: true,
          lastCheckedAt: true,
          updatedAt: true,
          provider: {
            select: { status: true },
          },
        },
      });

      const entriesByCategory = new Map<string, typeof allEntries>();
      for (const entry of allEntries) {
        const list = entriesByCategory.get(entry.categoryId);
        if (list) {
          list.push(entry);
        } else {
          entriesByCategory.set(entry.categoryId, [entry]);
        }
      }

      const result = new Map<string, CategoryCoverageMetrics>();

      for (const cat of targetCategories) {
        const rows = entriesByCategory.get(cat.id) ?? [];
        let verifiedApis = 0;
        let partiallyVerifiedApis = 0;
        let unverifiedApis = 0;
        let freeNoKeyApis = 0;
        let freeTierApis = 0;
        let paidApis = 0;
        let unknownAccessApis = 0;
        let authRequiredCount = 0;
        const activeProviderIds = new Set<string>();
        let latestTimestamp: number = cat.lastDiscoveryAt
          ? cat.lastDiscoveryAt.getTime()
          : 0;

        for (const row of rows) {
          if (row.verificationStatus === "VERIFIED") {
            verifiedApis += 1;
          } else if (row.verificationStatus === "PARTIALLY_VERIFIED") {
            partiallyVerifiedApis += 1;
          } else {
            unverifiedApis += 1;
          }

          if (row.accessType === "PUBLIC_NO_KEY") {
            freeNoKeyApis += 1;
          } else if (
            row.accessType === "FREE_TIER" ||
            row.accessType === "FREEMIUM"
          ) {
            freeTierApis += 1;
          } else if (row.accessType === "PAID") {
            paidApis += 1;
          } else {
            unknownAccessApis += 1;
          }

          if (
            row.authenticationType !== "NONE" &&
            row.accessType !== "PUBLIC_NO_KEY"
          ) {
            authRequiredCount += 1;
          }

          if (!row.provider || row.provider.status === "ACTIVE") {
            activeProviderIds.add(row.providerId);
          }

          const candidateTime = Math.max(
            row.lastCheckedAt ? row.lastCheckedAt.getTime() : 0,
            row.lastVerifiedAt ? row.lastVerifiedAt.getTime() : 0,
            row.updatedAt ? row.updatedAt.getTime() : 0
          );
          if (candidateTime > latestTimestamp) {
            latestTimestamp = candidateTime;
          }
        }

        const totalDiscoveredApis = rows.length;
        result.set(cat.id, {
          categoryId: cat.id,
          categorySlug: cat.slug,
          categoryName: cat.name,
          totalDiscoveredApis,
          verifiedApis,
          partiallyVerifiedApis,
          unverifiedApis,
          freeNoKeyApis,
          freeTierApis,
          paidApis,
          unknownAccessApis,
          authRequiredCount,
          activeProviderCount: activeProviderIds.size,
          lastDiscoveryUpdate:
            latestTimestamp > 0 ? new Date(latestTimestamp).toISOString() : null,
          needsPopulation: totalDiscoveredApis < minTargetPerCategory,
        });
      }

      return result;
    },

    async getCoverageBySlug(
      slug: string,
      minTargetPerCategory = 3
    ): Promise<CategoryCoverageMetrics | null> {
      const category = await db.apiCategory.findUnique({ where: { slug } });
      if (!category) return null;
      const map = await this.getCoverageByCategoryIds(
        [category.id],
        minTargetPerCategory
      );
      return map.get(category.id) ?? null;
    },

    async listAllCategoryCoverage(
      minTargetPerCategory = 3
    ): Promise<CategoryCoverageMetrics[]> {
      const map = await this.getCoverageByCategoryIds(
        undefined,
        minTargetPerCategory
      );
      return [...map.values()];
    },

    async identifyCategoriesNeedingDiscovery(options?: {
      minApisThreshold?: number;
      staleHours?: number;
    }): Promise<CategoryCoverageMetrics[]> {
      const threshold = options?.minApisThreshold ?? 3;
      const staleMs = (options?.staleHours ?? 24) * 60 * 60 * 1000;
      const cutoff = Date.now() - staleMs;
      const all = await this.listAllCategoryCoverage(threshold);

      return all
        .filter((item) => {
          if (item.totalDiscoveredApis < threshold) return true;
          if (!item.lastDiscoveryUpdate) return true;
          return new Date(item.lastDiscoveryUpdate).getTime() < cutoff;
        })
        .sort((a, b) => {
          // Always prioritize zero-API categories first, then lowest API count
          if (a.totalDiscoveredApis === 0 && b.totalDiscoveredApis > 0) {
            return -1;
          }
          if (b.totalDiscoveredApis === 0 && a.totalDiscoveredApis > 0) {
            return 1;
          }
          if (a.totalDiscoveredApis !== b.totalDiscoveredApis) {
            return a.totalDiscoveredApis - b.totalDiscoveredApis;
          }
          const timeA = a.lastDiscoveryUpdate
            ? new Date(a.lastDiscoveryUpdate).getTime()
            : 0;
          const timeB = b.lastDiscoveryUpdate
            ? new Date(b.lastDiscoveryUpdate).getTime()
            : 0;
          return timeA - timeB;
        });
    },
  };
}
