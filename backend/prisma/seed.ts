import { PrismaClient } from "@prisma/client";

import { ensureEcosystemCategories } from "../src/modules/discovery/services/categoryCoverageService";
import { seedDiscoverySources } from "../src/modules/discovery/sources/discoverySourceSeed";
import {
  INITIAL_CATALOG_ENTRIES,
  INITIAL_CATEGORIES,
  INITIAL_PROVIDERS,
} from "./data/catalogueData";

export async function seedProviderCatalogue(prisma: PrismaClient): Promise<{
  categoriesCount: number;
  providersCount: number;
  catalogEntriesCount: number;
}> {
  const categoryIdBySlug = new Map<string, string>();
  for (const category of INITIAL_CATEGORIES) {
    const upserted = await prisma.apiCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        icon: category.icon,
        displayOrder: category.displayOrder,
        status: category.status,
      },
      create: category,
    });
    categoryIdBySlug.set(upserted.slug, upserted.id);
  }

  const providerIdBySlug = new Map<string, string>();
  for (const provider of INITIAL_PROVIDERS) {
    const { categorySlugs, ...providerFields } = provider;
    const upserted = await prisma.apiProvider.upsert({
      where: { slug: provider.slug },
      update: providerFields,
      create: providerFields,
    });
    providerIdBySlug.set(upserted.slug, upserted.id);

    for (const catSlug of categorySlugs) {
      const categoryId = categoryIdBySlug.get(catSlug);
      if (!categoryId) {
        throw new Error(`Missing category slug "${catSlug}" for provider "${provider.slug}"`);
      }
      await prisma.providerCategory.upsert({
        where: {
          providerId_categoryId: {
            providerId: upserted.id,
            categoryId,
          },
        },
        update: {},
        create: {
          providerId: upserted.id,
          categoryId,
        },
      });
    }
  }

  for (const entry of INITIAL_CATALOG_ENTRIES) {
    const providerId = providerIdBySlug.get(entry.providerSlug);
    const categoryId = categoryIdBySlug.get(entry.categorySlug);
    if (!providerId || !categoryId) {
      throw new Error(
        `Missing provider ("${entry.providerSlug}") or category ("${entry.categorySlug}") for "${entry.slug}"`
      );
    }

    const { providerSlug: _p, categorySlug: _c, inputParameters, ...rest } = entry;

    await prisma.apiCatalogEntry.upsert({
      where: { slug: entry.slug },
      update: {
        ...rest,
        inputParameters: inputParameters ?? undefined,
        providerId,
        categoryId,
      },
      create: {
        ...rest,
        inputParameters: inputParameters ?? undefined,
        providerId,
        categoryId,
      },
    });
  }

  return {
    categoriesCount: INITIAL_CATEGORIES.length,
    providersCount: INITIAL_PROVIDERS.length,
    catalogEntriesCount: INITIAL_CATALOG_ENTRIES.length,
  };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const summary = await seedProviderCatalogue(prisma);
    const sourcesSummary = await seedDiscoverySources(prisma);
    const expansionSummary = await ensureEcosystemCategories(prisma);
    console.info(
      `[MASTER_API Seed] Upserted ${summary.categoriesCount} core categories + ${expansionSummary.createdOrUpdated} ecosystem categories, ${summary.providersCount} providers, ${summary.catalogEntriesCount} catalogue entries, and ${sourcesSummary.sourcesCount} discovery sources.`
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("[MASTER_API Seed Failed]", err);
    process.exit(1);
  });
}
