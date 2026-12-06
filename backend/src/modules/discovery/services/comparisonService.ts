import type {
  Prisma,
  PrismaClient,
  ProviderAccessType,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import type { ComparisonEntry } from "../types/discoveryTypes";

function selectionPriorityRank(accessType: ProviderAccessType): {
  rank: number;
  label: string;
  requiresConsent: boolean;
} {
  switch (accessType) {
    case "PUBLIC_NO_KEY":
      return { rank: 1, label: "Priority 1 · Public / No Key", requiresConsent: false };
    case "FREE_TIER":
      return { rank: 2, label: "Priority 2 · Free Tier", requiresConsent: false };
    case "FREEMIUM":
      return { rank: 3, label: "Priority 3 · Freemium", requiresConsent: false };
    case "PAID":
      return {
        rank: 4,
        label: "Priority 4 · Paid (Requires Developer Consent)",
        requiresConsent: true,
      };
    case "UNKNOWN":
    default:
      return {
        rank: 5,
        label: "Priority 5 · Access Model Unknown",
        requiresConsent: true,
      };
  }
}

export interface CompareApisQuery {
  search?: string;
  category?: string;
  slugs?: string[];
  limit?: number;
}

export function createComparisonService(db: PrismaClient = defaultPrisma) {
  return {
    async compareProviders(query: CompareApisQuery): Promise<{
      selectionPolicy: string;
      totalCompared: number;
      items: ComparisonEntry[];
    }> {
      const trimmedSearch = query.search?.trim();
      const slugs = query.slugs?.filter(Boolean);

      const where: Prisma.ApiCatalogEntryWhereInput = {
        status: "ACTIVE",
        ...(slugs && slugs.length > 0 ? { slug: { in: slugs } } : {}),
        ...(query.category ? { category: { slug: query.category } } : {}),
        ...(trimmedSearch
          ? {
              OR: [
                { name: { contains: trimmedSearch, mode: "insensitive" } },
                { description: { contains: trimmedSearch, mode: "insensitive" } },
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

      const rows = await db.apiCatalogEntry.findMany({
        where,
        take: query.limit ?? 20,
        include: {
          provider: {
            select: { id: true, name: true, slug: true, websiteUrl: true },
          },
          category: {
            select: { id: true, name: true, slug: true },
          },
        },
      });

      const entries: ComparisonEntry[] = rows.map((row) => {
        const tier = selectionPriorityRank(row.accessType);
        const missingFields: string[] = [];
        if (!row.rateLimit) missingFields.push("rateLimit");
        if (!row.freeTierLimit && row.accessType !== "PAID") {
          missingFields.push("freeTierLimit");
        }
        if (!row.pricingDescription) missingFields.push("pricingDescription");
        if (row.supportedRegions.length === 0) missingFields.push("supportedRegions");
        if (!row.termsUrl) missingFields.push("termsUrl");
        if (!row.openApiUrl) missingFields.push("openApiUrl");

        const docQuality: "HIGH" | "MEDIUM" | "LIMITED" =
          row.documentationUrl &&
          row.openApiUrl &&
          row.verificationStatus === "VERIFIED"
            ? "HIGH"
            : row.documentationUrl && row.verificationStatus === "VERIFIED"
              ? "MEDIUM"
              : "LIMITED";

        const comparisonNotes: string[] = [];
        if (row.accessType === "PUBLIC_NO_KEY") {
          comparisonNotes.push("No API key or account signup required for access.");
        } else if (row.accessType === "PAID") {
          comparisonNotes.push(
            "Commercial payment or subscription required; requires explicit developer consent."
          );
        } else if (row.accessType === "UNKNOWN") {
          comparisonNotes.push(
            "Access requirements are unverified or incomplete; inspect official documentation before use."
          );
        }
        if (row.verificationStatus === "STALE") {
          comparisonNotes.push("Verification metadata is stale and due for re-verification.");
        }
        if (missingFields.length > 0) {
          comparisonNotes.push(
            `Undocumented fields: ${missingFields.join(", ")} (not assumed).`
          );
        }

        return {
          id: row.id,
          slug: row.slug,
          name: row.name,
          provider: row.provider,
          category: row.category,
          selectionPriorityRank: tier.rank,
          selectionTierLabel: tier.label,
          requiresExplicitConsent: tier.requiresConsent,
          accessType: row.accessType,
          authenticationType: row.authenticationType,
          freeTierLimit: row.freeTierLimit,
          rateLimit: row.rateLimit,
          pricingDescription: row.pricingDescription,
          supportedRegions: row.supportedRegions,
          verificationStatus: row.verificationStatus,
          lastVerifiedAt: row.lastVerifiedAt
            ? row.lastVerifiedAt.toISOString()
            : null,
          documentationUrl: row.documentationUrl,
          openApiUrl: row.openApiUrl,
          termsUrl: row.termsUrl,
          usageRestrictions: row.usageRestrictions,
          documentationQuality: docQuality,
          capabilities: row.capabilities,
          missingFields,
          comparisonNotes,
        };
      });

      // Prioritize: Access Priority (PUBLIC_NO_KEY -> FREE_TIER -> FREEMIUM -> PAID)
      // Secondary: VERIFIED before UNVERIFIED/STALE, then documentation richness, then name
      entries.sort((a, b) => {
        if (a.selectionPriorityRank !== b.selectionPriorityRank) {
          return a.selectionPriorityRank - b.selectionPriorityRank;
        }
        const aVer = a.verificationStatus === "VERIFIED" ? 0 : 1;
        const bVer = b.verificationStatus === "VERIFIED" ? 0 : 1;
        if (aVer !== bVer) return aVer - bVer;
        if (a.missingFields.length !== b.missingFields.length) {
          return a.missingFields.length - b.missingFields.length;
        }
        return a.name.localeCompare(b.name);
      });

      return {
        selectionPolicy:
          "MASTER_API prioritizes Public/No-Key APIs first, Free-Tier/Freemium APIs second, and Paid APIs only with explicit developer consent. Latency and uptime metrics are excluded unless directly measured.",
        totalCompared: entries.length,
        items: entries,
      };
    },
  };
}
