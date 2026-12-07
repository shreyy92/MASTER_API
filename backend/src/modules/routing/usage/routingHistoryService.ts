import type {
  PrismaClient,
  RoutingStatus,
  RoutingStrategy,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import type { RoutingAttemptSummary } from "../types/routingTypes";

export interface RecordRoutingExecutionInput {
  requestId: string;
  userId: string;
  projectId: string;
  apiKeyId: string;
  capability: string;
  strategy: RoutingStrategy;
  selectedProviderId: string | null;
  selectedCatalogEntryId: string | null;
  status: RoutingStatus;
  fallbackUsed: boolean;
  attemptCount: number;
  totalDurationMs: number;
  errorCode: string | null;
  selectionReason: string | null;
  attempts: RoutingAttemptSummary[];
  executedAt?: Date;
}

export class RoutingHistoryService {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient = defaultPrisma) {
    this.db = db;
  }

  public async recordRoutingExecution(
    input: RecordRoutingExecutionInput
  ): Promise<void> {
    try {
      await this.db.$transaction(async (tx) => {
        const created = await tx.routingExecution.create({
          data: {
            requestId: input.requestId,
            userId: input.userId,
            projectId: input.projectId,
            apiKeyId: input.apiKeyId,
            capability: input.capability,
            strategy: input.strategy,
            selectedProviderId: input.selectedProviderId,
            selectedCatalogEntryId: input.selectedCatalogEntryId,
            status: input.status,
            fallbackUsed: input.fallbackUsed,
            attemptCount: input.attemptCount,
            totalDurationMs: Math.max(0, Math.round(input.totalDurationMs)),
            errorCode: input.errorCode,
            selectionReason: input.selectionReason,
            executedAt: input.executedAt ?? new Date(),
          },
        });

        if (input.attempts.length > 0) {
          await tx.routingAttempt.createMany({
            data: input.attempts.map((attempt) => ({
              routingExecutionId: created.id,
              providerId: attempt.providerId,
              catalogEntryId: attempt.catalogEntryId,
              attemptNumber: attempt.attemptNumber,
              status: attempt.status,
              httpStatus: attempt.httpStatus,
              durationMs: Math.max(0, Math.round(attempt.durationMs)),
              errorCode: attempt.errorCode,
              circuitBreakerState: attempt.circuitBreakerState,
              accessType: attempt.accessType,
              costClassification: attempt.costClassification,
            })),
          });
        }
      });
    } catch (err) {
      console.error(
        "[RoutingHistoryService] Failed to record routing history",
        err instanceof Error ? err.message : "unknown error"
      );
    }
  }

  public async getUserRoutingAnalytics(
    userId: string,
    filters: { projectId?: string; limit?: number } = {}
  ) {
    const rows = await this.db.routingExecution.findMany({
      where: {
        userId,
        ...(filters.projectId ? { projectId: filters.projectId } : {}),
      },
      orderBy: [{ executedAt: "desc" }],
      take: filters.limit ?? 100,
      include: {
        selectedProvider: { select: { id: true, name: true, slug: true } },
        selectedCatalogEntry: { select: { id: true, name: true, slug: true } },
        project: { select: { id: true, name: true } },
        attempts: {
          orderBy: [{ attemptNumber: "asc" }],
          include: {
            provider: { select: { id: true, name: true, slug: true } },
          },
        },
      },
    });

    const totalRoutedRequests = rows.length;
    const successfulRoutedRequests = rows.filter(
      (r) => r.status === "SUCCESS"
    ).length;
    const failedRoutedRequests = totalRoutedRequests - successfulRoutedRequests;
    const fallbackCount = rows.filter((r) => r.fallbackUsed).length;
    const averageRoutingDurationMs =
      totalRoutedRequests > 0
        ? Math.round(
            rows.reduce((sum, r) => sum + r.totalDurationMs, 0) /
              totalRoutedRequests
          )
        : 0;

    const selectedProviderCounts = new Map<
      string,
      { providerSlug: string; providerName: string; count: number }
    >();
    const strategyDistribution = new Map<string, number>();
    const accessTierDistribution = new Map<string, number>();
    const providerAttemptStats = new Map<
      string,
      { providerSlug: string; providerName: string; totalAttempts: number; failedAttempts: number }
    >();

    for (const row of rows) {
      strategyDistribution.set(
        row.strategy,
        (strategyDistribution.get(row.strategy) ?? 0) + 1
      );

      if (row.selectedProvider) {
        const key = row.selectedProvider.slug;
        const cur = selectedProviderCounts.get(key) ?? {
          providerSlug: row.selectedProvider.slug,
          providerName: row.selectedProvider.name,
          count: 0,
        };
        cur.count += 1;
        selectedProviderCounts.set(key, cur);
      }

      for (const att of row.attempts) {
        if (att.status === "SUCCESS") {
          accessTierDistribution.set(
            att.accessType,
            (accessTierDistribution.get(att.accessType) ?? 0) + 1
          );
        }
        const pSlug = att.provider?.slug ?? "unknown";
        const pStat = providerAttemptStats.get(pSlug) ?? {
          providerSlug: pSlug,
          providerName: att.provider?.name ?? pSlug,
          totalAttempts: 0,
          failedAttempts: 0,
        };
        pStat.totalAttempts += 1;
        if (att.status !== "SUCCESS") {
          pStat.failedAttempts += 1;
        }
        providerAttemptStats.set(pSlug, pStat);
      }
    }

    return {
      totals: {
        totalRoutedRequests,
        successfulRoutedRequests,
        failedRoutedRequests,
        fallbackCount,
        averageRoutingDurationMs,
      },
      mostSelectedProviders: [...selectedProviderCounts.values()].sort(
        (a, b) => b.count - a.count
      ),
      providerFailureRates: [...providerAttemptStats.values()].map((p) => ({
        providerSlug: p.providerSlug,
        providerName: p.providerName,
        totalAttempts: p.totalAttempts,
        failedAttempts: p.failedAttempts,
        failureRate:
          p.totalAttempts > 0
            ? Number((p.failedAttempts / p.totalAttempts).toFixed(4))
            : 0,
      })),
      strategyDistribution: [...strategyDistribution.entries()].map(
        ([strategy, count]) => ({ strategy, count })
      ),
      accessTierDistribution: [...accessTierDistribution.entries()].map(
        ([accessType, count]) => ({ accessType, count })
      ),
      recentRoutedRequests: rows.slice(0, 30).map((row) => ({
        id: row.id,
        requestId: row.requestId,
        capability: row.capability,
        strategy: row.strategy,
        selectedProvider: row.selectedProvider?.slug ?? null,
        selectedProviderName: row.selectedProvider?.name ?? null,
        selectedCatalogSlug: row.selectedCatalogEntry?.slug ?? null,
        projectName: row.project.name,
        status: row.status,
        fallbackUsed: row.fallbackUsed,
        attemptCount: row.attemptCount,
        totalDurationMs: row.totalDurationMs,
        errorCode: row.errorCode,
        selectionReason: row.selectionReason,
        executedAt: row.executedAt.toISOString(),
        attempts: row.attempts.map((a) => ({
          attemptNumber: a.attemptNumber,
          providerSlug: a.provider?.slug ?? "unknown",
          status: a.status,
          httpStatus: a.httpStatus,
          durationMs: a.durationMs,
          errorCode: a.errorCode,
          accessType: a.accessType,
          costClassification: a.costClassification,
          circuitBreakerState: a.circuitBreakerState,
        })),
      })),
    };
  }
}
