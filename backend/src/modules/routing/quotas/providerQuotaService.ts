import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import type { ProviderQuotaSnapshot } from "../types/routingTypes";

interface DocumentedQuotaSpec {
  documentedQuotaAmount: number | null;
  quotaPeriod: "MINUTE" | "DAY" | "MONTH" | "UNKNOWN";
  quotaSource: string | null;
}

const DOCUMENTED_QUOTA_BY_PROVIDER: Record<string, DocumentedQuotaSpec> = {
  "open-meteo": {
    documentedQuotaAmount: 10_000,
    quotaPeriod: "DAY",
    quotaSource: "https://open-meteo.com/en/docs (10,000 calls/day non-commercial)",
  },
  openweathermap: {
    documentedQuotaAmount: 60,
    quotaPeriod: "MINUTE",
    quotaSource: "https://openweathermap.org/price (60 calls/minute Free tier)",
  },
  frankfurter: {
    documentedQuotaAmount: null,
    quotaPeriod: "UNKNOWN",
    quotaSource: "https://frankfurter.dev/ (no published numeric quota limit)",
  },
  "rest-countries": {
    documentedQuotaAmount: null,
    quotaPeriod: "UNKNOWN",
    quotaSource: "https://restcountries.com/ (no published numeric quota limit)",
  },
  ipify: {
    documentedQuotaAmount: null,
    quotaPeriod: "UNKNOWN",
    quotaSource: "https://www.ipify.org/ (no published numeric quota limit)",
  },
};

export class ProviderQuotaService {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient = defaultPrisma) {
    this.db = db;
  }

  public async getQuotaSnapshot(
    provider: { id: string; slug: string; lastVerifiedAt: Date | null },
    catalogSlug: string,
    now = new Date()
  ): Promise<ProviderQuotaSnapshot> {
    const spec = DOCUMENTED_QUOTA_BY_PROVIDER[provider.slug] ?? {
      documentedQuotaAmount: null,
      quotaPeriod: "UNKNOWN",
      quotaSource: null,
    };

    const windowMs =
      spec.quotaPeriod === "MINUTE"
        ? 60 * 1000
        : spec.quotaPeriod === "DAY"
          ? 24 * 60 * 60 * 1000
          : spec.quotaPeriod === "MONTH"
            ? 30 * 24 * 60 * 60 * 1000
            : 24 * 60 * 60 * 1000;

    const cutoff = new Date(now.getTime() - windowMs);
    const providerRows = await this.db.apiExecution.findMany({
      where: { providerId: provider.id },
      orderBy: [{ executedAt: "desc" }],
      take: 1000,
    });

    const internalObservedUsage = providerRows.filter(
      (row) => row.status !== "BLOCKED_POLICY" && row.executedAt >= cutoff
    ).length;

    if (spec.documentedQuotaAmount === null) {
      return {
        providerSlug: provider.slug,
        catalogSlug,
        documentedQuotaAmount: null,
        quotaPeriod: "UNKNOWN",
        internalObservedUsage,
        remainingEstimatedQuota: null,
        utilizationRatio: null,
        quotaSource: spec.quotaSource,
        verificationTimestamp: provider.lastVerifiedAt
          ? provider.lastVerifiedAt.toISOString()
          : null,
        certainty: "UNKNOWN_QUOTA",
      };
    }

    const remainingEstimatedQuota = Math.max(
      0,
      spec.documentedQuotaAmount - internalObservedUsage
    );
    const utilizationRatio = Number(
      (internalObservedUsage / spec.documentedQuotaAmount).toFixed(4)
    );

    return {
      providerSlug: provider.slug,
      catalogSlug,
      documentedQuotaAmount: spec.documentedQuotaAmount,
      quotaPeriod: spec.quotaPeriod,
      internalObservedUsage,
      remainingEstimatedQuota,
      utilizationRatio,
      quotaSource: spec.quotaSource,
      verificationTimestamp: provider.lastVerifiedAt
        ? provider.lastVerifiedAt.toISOString()
        : null,
      certainty:
        internalObservedUsage > 0 ? "INTERNAL_ESTIMATE" : "OFFICIAL_DOCUMENTED",
    };
  }
}
