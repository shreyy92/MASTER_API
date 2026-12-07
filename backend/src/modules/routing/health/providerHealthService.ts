import type {
  CircuitBreakerState,
  PrismaClient,
  ProviderHealthState,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import type { ProviderHealthSnapshot } from "../types/routingTypes";

export interface CircuitBreakerConfig {
  failureThreshold: number;
  cooldownMs: number;
}

const DEFAULT_CB_CONFIG: CircuitBreakerConfig = {
  failureThreshold: 3,
  cooldownMs: 30_000,
};

// Error codes that represent caller input or policy blocks rather than upstream provider health failures
const NON_PROVIDER_FAILURE_CODES = new Set([
  "INVALID_PARAMETERS",
  "PAID_CONSENT_REQUIRED",
  "OVERAGE_CONSENT_REQUIRED",
  "CATALOG_ENTRY_NOT_APPROVED",
  "PROVIDER_NOT_VERIFIED",
  "INSUFFICIENT_SCOPE",
  "INVALID_API_KEY",
  "API_KEY_REVOKED",
  "API_KEY_EXPIRED",
  "UNSUPPORTED_OPERATION",
  "TOO_MANY_REQUESTS",
  "EXECUTION_LIMIT_EXCEEDED",
]);

export class ProviderHealthService {
  private readonly db: PrismaClient;
  private readonly config: CircuitBreakerConfig;

  constructor(
    db: PrismaClient = defaultPrisma,
    config: Partial<CircuitBreakerConfig> = {}
  ) {
    this.db = db;
    this.config = {
      failureThreshold: config.failureThreshold ?? DEFAULT_CB_CONFIG.failureThreshold,
      cooldownMs: config.cooldownMs ?? DEFAULT_CB_CONFIG.cooldownMs,
    };
  }

  private async ensureBreakerRow(providerId: string) {
    const existing = await this.db.providerCircuitBreaker.findUnique({
      where: { providerId },
    });
    if (existing) return existing;

    try {
      return await this.db.providerCircuitBreaker.create({
        data: {
          providerId,
          state: "CLOSED",
          consecutiveFailures: 0,
          halfOpenProbeInFlight: false,
        },
      });
    } catch (err) {
      const raced = await this.db.providerCircuitBreaker.findUnique({
        where: { providerId },
      });
      if (raced) return raced;
      throw err;
    }
  }

  private resolveEffectiveState(
    row: {
      state: CircuitBreakerState;
      openedAt: Date | null;
    },
    nowMs: number
  ): CircuitBreakerState {
    if (row.state === "OPEN" && row.openedAt !== null) {
      if (nowMs - row.openedAt.getTime() >= this.config.cooldownMs) {
        return "HALF_OPEN";
      }
    }
    return row.state;
  }

  public async getEffectiveCircuitState(
    providerId: string,
    nowMs = Date.now()
  ): Promise<CircuitBreakerState> {
    const row = await this.db.providerCircuitBreaker.findUnique({
      where: { providerId },
    });
    if (!row) return "CLOSED";
    return this.resolveEffectiveState(row, nowMs);
  }

  /**
   * Concurrency-safe and cross-instance persistent admission check:
   * - CLOSED: allow
   * - OPEN: block until cooldown elapsed; atomically transition to HALF_OPEN for 1 caller
   * - HALF_OPEN: allow at most 1 concurrent recovery probe via conditional database CAS
   */
  public async tryAcquireExecutionSlot(
    providerId: string,
    nowMs = Date.now()
  ): Promise<{ allowed: boolean; circuitState: CircuitBreakerState }> {
    const row = await this.ensureBreakerRow(providerId);
    const effective = this.resolveEffectiveState(row, nowMs);

    if (effective === "CLOSED") {
      return { allowed: true, circuitState: "CLOSED" };
    }
    if (effective === "OPEN") {
      return { allowed: false, circuitState: "OPEN" };
    }

    if (row.state === "OPEN") {
      const claimedFromOpen = await this.db.providerCircuitBreaker.updateMany({
        where: {
          providerId,
          state: "OPEN",
          halfOpenProbeInFlight: false,
        },
        data: {
          state: "HALF_OPEN",
          halfOpenProbeInFlight: true,
          halfOpenProbeStartedAt: new Date(nowMs),
        },
      });
      return {
        allowed: claimedFromOpen.count === 1,
        circuitState: "HALF_OPEN",
      };
    }

    if (row.halfOpenProbeInFlight) {
      return { allowed: false, circuitState: "HALF_OPEN" };
    }

    const claimedHalfOpen = await this.db.providerCircuitBreaker.updateMany({
      where: {
        providerId,
        state: "HALF_OPEN",
        halfOpenProbeInFlight: false,
      },
      data: {
        halfOpenProbeInFlight: true,
        halfOpenProbeStartedAt: new Date(nowMs),
      },
    });

    return {
      allowed: claimedHalfOpen.count === 1,
      circuitState: "HALF_OPEN",
    };
  }

  public async recordExecutionOutcome(input: {
    providerId: string;
    succeeded: boolean;
    errorCode: string | null;
    nowMs?: number;
  }): Promise<CircuitBreakerState> {
    const now = input.nowMs ?? Date.now();
    await this.ensureBreakerRow(input.providerId);

    if (input.succeeded) {
      await this.db.providerCircuitBreaker.update({
        where: { providerId: input.providerId },
        data: {
          state: "CLOSED",
          consecutiveFailures: 0,
          openedAt: null,
          halfOpenProbeInFlight: false,
          halfOpenProbeStartedAt: null,
          lastSuccessAt: new Date(now),
        },
      });
      return "CLOSED";
    }

    // Do not open circuit breaker for caller validation or consent/policy errors
    if (input.errorCode && NON_PROVIDER_FAILURE_CODES.has(input.errorCode)) {
      await this.db.providerCircuitBreaker.updateMany({
        where: {
          providerId: input.providerId,
          halfOpenProbeInFlight: true,
        },
        data: {
          halfOpenProbeInFlight: false,
          halfOpenProbeStartedAt: null,
        },
      });
      return this.getEffectiveCircuitState(input.providerId, now);
    }

    return this.db.$transaction(async (tx) => {
      const current = await tx.providerCircuitBreaker.findUnique({
        where: { providerId: input.providerId },
      });
      const currentFailures = current?.consecutiveFailures ?? 0;
      const nextFailures = currentFailures + 1;
      const shouldOpen =
        current?.state === "HALF_OPEN" ||
        nextFailures >= this.config.failureThreshold;
      const nextState: CircuitBreakerState = shouldOpen ? "OPEN" : "CLOSED";

      await tx.providerCircuitBreaker.update({
        where: { providerId: input.providerId },
        data: {
          state: nextState,
          consecutiveFailures: nextFailures,
          openedAt: shouldOpen ? new Date(now) : current?.openedAt ?? null,
          halfOpenProbeInFlight: false,
          halfOpenProbeStartedAt: null,
          lastFailureAt: new Date(now),
        },
      });

      return nextState;
    });
  }

  public async getProviderHealthSnapshot(
    provider: { id: string; slug: string; name: string },
    nowMs = Date.now()
  ): Promise<ProviderHealthSnapshot> {
    const [recentExecs, breakerRow] = await Promise.all([
      this.db.apiExecution.findMany({
        where: { providerId: provider.id },
        orderBy: [{ executedAt: "desc" }],
        take: 50,
      }),
      this.db.providerCircuitBreaker.findUnique({
        where: { providerId: provider.id },
      }),
    ]);

    // Exclude policy-blocked and caller parameter-error records from provider health calculation
    const observations = recentExecs.filter(
      (e) =>
        e.status !== "BLOCKED_POLICY" &&
        (!e.errorCode || !NON_PROVIDER_FAILURE_CODES.has(e.errorCode))
    );

    const circuitState = breakerRow
      ? this.resolveEffectiveState(breakerRow, nowMs)
      : "CLOSED";
    const persistedConsecutiveFailures = breakerRow?.consecutiveFailures ?? 0;

    if (observations.length === 0) {
      return {
        providerId: provider.id,
        providerSlug: provider.slug,
        providerName: provider.name,
        healthState:
          circuitState === "OPEN" ? "UNAVAILABLE" : "UNKNOWN",
        circuitBreakerState: circuitState,
        totalObservations: 0,
        successCount: 0,
        failureCount: 0,
        timeoutCount: 0,
        rateLimitCount: 0,
        authFailureCount: 0,
        successRate: null,
        averageLatencyMs: null,
        recentLatencyMs: null,
        consecutiveFailures: persistedConsecutiveFailures,
        lastSuccessAt: null,
        lastFailureAt: null,
      };
    }

    let successCount = 0;
    let failureCount = 0;
    let timeoutCount = 0;
    let rateLimitCount = 0;
    let authFailureCount = 0;
    let totalLatency = 0;
    let lastSuccessAt: Date | null = null;
    let lastFailureAt: Date | null = null;
    let consecutiveFailures = 0;
    let countingConsecutive = true;

    for (const row of observations) {
      totalLatency += row.durationMs;
      if (row.status === "SUCCESS") {
        successCount += 1;
        if (!lastSuccessAt) lastSuccessAt = row.executedAt;
        countingConsecutive = false;
      } else {
        failureCount += 1;
        if (!lastFailureAt) lastFailureAt = row.executedAt;
        if (countingConsecutive) consecutiveFailures += 1;
        if (row.status === "TIMEOUT" || row.errorCode === "PROVIDER_TIMEOUT") {
          timeoutCount += 1;
        }
        if (
          row.status === "RATE_LIMITED" ||
          row.errorCode === "PROVIDER_RATE_LIMITED"
        ) {
          rateLimitCount += 1;
        }
        if (row.errorCode === "PROVIDER_AUTHENTICATION_FAILED") {
          authFailureCount += 1;
        }
      }
    }

    const totalObservations = observations.length;
    const successRate = Number((successCount / totalObservations).toFixed(4));
    const averageLatencyMs = Math.round(totalLatency / totalObservations);
    const recentLatencyMs = observations[0]?.durationMs ?? null;

    let healthState: ProviderHealthState;
    if (circuitState === "OPEN") {
      healthState = "UNAVAILABLE";
    } else if (circuitState === "HALF_OPEN" || successRate < 0.85 || consecutiveFailures >= 1) {
      healthState = "DEGRADED";
    } else {
      healthState = "HEALTHY";
    }

    return {
      providerId: provider.id,
      providerSlug: provider.slug,
      providerName: provider.name,
      healthState,
      circuitBreakerState: circuitState,
      totalObservations,
      successCount,
      failureCount,
      timeoutCount,
      rateLimitCount,
      authFailureCount,
      successRate,
      averageLatencyMs,
      recentLatencyMs,
      consecutiveFailures: Math.max(
        consecutiveFailures,
        persistedConsecutiveFailures
      ),
      lastSuccessAt: lastSuccessAt ? lastSuccessAt.toISOString() : null,
      lastFailureAt: lastFailureAt ? lastFailureAt.toISOString() : null,
    };
  }
}
