import type {
  ExecutionStatus,
  PrismaClient,
  ProviderAccessType,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";

export interface RecordExecutionInput {
  requestId: string;
  userId: string;
  projectId: string;
  apiKeyId: string;
  catalogEntryId: string;
  providerId: string;
  operation: string;
  accessType: ProviderAccessType;
  status: ExecutionStatus;
  httpStatus: number;
  durationMs: number;
  retryCount: number;
  errorCode: string | null;
  cached?: boolean;
  executedAt?: Date;
}

export class ExecutionUsageService {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient = defaultPrisma) {
    this.db = db;
  }

  public async recordExecution(input: RecordExecutionInput): Promise<void> {
    try {
      await this.db.apiExecution.create({
        data: {
          requestId: input.requestId,
          userId: input.userId,
          projectId: input.projectId,
          apiKeyId: input.apiKeyId,
          catalogEntryId: input.catalogEntryId,
          providerId: input.providerId,
          operation: input.operation,
          accessType: input.accessType,
          status: input.status,
          httpStatus: input.httpStatus,
          durationMs: Math.max(0, Math.round(input.durationMs)),
          retryCount: input.retryCount,
          errorCode: input.errorCode,
          cached: Boolean(input.cached),
          executedAt: input.executedAt ?? new Date(),
        },
      });
    } catch (err) {
      // Never leak provider secrets or crash the gateway on logging errors
      console.error(
        "[ExecutionUsageService] Failed to record ApiExecution metadata",
        err instanceof Error ? err.message : "unknown error"
      );
    }
  }

  public async getUserUsageSummary(
    userId: string,
    filters: { projectId?: string; apiKeyId?: string; limit?: number } = {}
  ) {
    const where = {
      userId,
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.apiKeyId ? { apiKeyId: filters.apiKeyId } : {}),
    };

    const [executions, userProjects, userKeys] = await Promise.all([
      this.db.apiExecution.findMany({
        where,
        orderBy: [{ executedAt: "desc" }],
        take: filters.limit ?? 100,
        include: {
          catalogEntry: {
            select: { id: true, name: true, slug: true },
          },
          provider: {
            select: { id: true, name: true, slug: true },
          },
          project: {
            select: { id: true, name: true },
          },
          apiKey: {
            select: { id: true, name: true, keyPrefix: true },
          },
        },
      }),
      this.db.project.findMany({
        where: { ownerId: userId },
        select: { id: true, name: true },
      }),
      this.db.apiKey.findMany({
        where: { userId },
        select: { id: true, name: true, keyPrefix: true, projectId: true },
      }),
    ]);

    const totalExecutions = executions.length;
    const successfulExecutions = executions.filter(
      (e) => e.status === "SUCCESS"
    ).length;
    const failedExecutions = totalExecutions - successfulExecutions;
    const averageDurationMs =
      totalExecutions > 0
        ? Math.round(
            executions.reduce((sum, e) => sum + e.durationMs, 0) /
              totalExecutions
          )
        : 0;

    // Aggregate top APIs
    const apiCounts = new Map<
      string,
      {
        catalogSlug: string;
        name: string;
        providerName: string;
        count: number;
        successCount: number;
      }
    >();
    const projectCounts = new Map<
      string,
      { projectId: string; projectName: string; count: number; failedCount: number }
    >();
    const keyCounts = new Map<
      string,
      {
        apiKeyId: string;
        keyName: string;
        keyPrefix: string;
        count: number;
        failedCount: number;
      }
    >();

    for (const proj of userProjects) {
      projectCounts.set(proj.id, {
        projectId: proj.id,
        projectName: proj.name,
        count: 0,
        failedCount: 0,
      });
    }
    for (const k of userKeys) {
      keyCounts.set(k.id, {
        apiKeyId: k.id,
        keyName: k.name,
        keyPrefix: k.keyPrefix,
        count: 0,
        failedCount: 0,
      });
    }

    for (const row of executions) {
      const apiKey = row.catalogEntry.slug;
      const existingApi = apiCounts.get(apiKey) ?? {
        catalogSlug: row.catalogEntry.slug,
        name: row.catalogEntry.name,
        providerName: row.provider.name,
        count: 0,
        successCount: 0,
      };
      existingApi.count += 1;
      if (row.status === "SUCCESS") existingApi.successCount += 1;
      apiCounts.set(apiKey, existingApi);

      const pStat = projectCounts.get(row.projectId);
      if (pStat) {
        pStat.count += 1;
        if (row.status !== "SUCCESS") pStat.failedCount += 1;
      }

      const kStat = keyCounts.get(row.apiKeyId);
      if (kStat) {
        kStat.count += 1;
        if (row.status !== "SUCCESS") kStat.failedCount += 1;
      }
    }

    return {
      totals: {
        totalExecutions,
        successfulExecutions,
        failedExecutions,
        averageDurationMs,
      },
      mostUsedApis: [...apiCounts.values()].sort((a, b) => b.count - a.count),
      usageByProject: [...projectCounts.values()].sort((a, b) => b.count - a.count),
      usageByApiKey: [...keyCounts.values()].sort((a, b) => b.count - a.count),
      recentExecutions: executions.slice(0, 25).map((row) => ({
        id: row.id,
        requestId: row.requestId,
        catalogSlug: row.catalogEntry.slug,
        catalogName: row.catalogEntry.name,
        providerSlug: row.provider.slug,
        providerName: row.provider.name,
        projectId: row.project.id,
        projectName: row.project.name,
        apiKeyId: row.apiKey.id,
        apiKeyName: row.apiKey.name,
        apiKeyPrefix: row.apiKey.keyPrefix,
        operation: row.operation,
        accessType: row.accessType,
        status: row.status,
        httpStatus: row.httpStatus,
        durationMs: row.durationMs,
        retryCount: row.retryCount,
        errorCode: row.errorCode,
        cached: row.cached,
        executedAt: row.executedAt.toISOString(),
      })),
    };
  }
}
