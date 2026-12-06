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

interface BreakerRuntimeState {
  state: CircuitBreakerState;
  consecutiveFailures: number;
  openedAtMs: number | null;
  halfOpenInFlight: boolean;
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
  "EXECUTION_LIMIT_EXCEEDED",
]);

export class ProviderHealthService {
  private readonly db: PrismaClient;
  private readonly config: CircuitBreakerConfig;
  private readonly breakers = new Map<string, BreakerRuntimeState>();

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

  private getBreakerEntry(providerId: string): BreakerRuntimeState {
    const existing = this.breakers.get(providerId);
    if (existing) return existing;
    const created: BreakerRuntimeState = {
      state: "CLOSED",
      consecutiveFailures: 0,
      openedAtMs: null,
      halfOpenInFlight: false,
    };
    this.breakers.set(providerId, created);
    return created;
  }

  public getEffectiveCircuitState(
    providerId: string,
    nowMs = Date.now()
  ): CircuitBreakerState {
    const entry = this.getBreakerEntry(providerId);
    if (entry.state === "OPEN" && entry.openedAtMs !== null) {
      if (nowMs - entry.openedAtMs >= this.config.cooldownMs) {
        entry.state = "HALF_OPEN";
      }
    }
    return entry.state;
  }

  /**
   * Concurrency-safe traffic admission check for circuit breaker:
   * - CLOSED: allow
   * - OPEN: block until cooldown elapsed
   * - HALF_OPEN: allow at most one concurrent probe (`halfOpenInFlight`)
   */
  public tryAcquireExecutionSlot(
    providerId: string,
    nowMs = Date.now()
  ): { allowed: boolean; circuitState: CircuitBreakerState } {
    const effective = this.getEffectiveCircuitState(providerId, nowMs);
    const entry = this.getBreakerEntry(providerId);

    if (effective === "CLOSED") {
      return { allowed: true, circuitState: "CLOSED" };
    }
    if (effective === "OPEN") {
      return { allowed: false, circuitState: "OPEN" };
    }

    // HALF_OPEN: only 1 concurrent recovery probe allowed
    if (entry.halfOpenInFlight) {
      return { allowed: false, circuitState: "HALF_OPEN" };
    }
    entry.halfOpenInFlight = true;
    return { allowed: true, circuitState: "HALF_OPEN" };
  }

  public recordExecutionOutcome(input: {
    providerId: string;
    succeeded: boolean;
    errorCode: string | null;
    nowMs?: number;
  }): CircuitBreakerState {
    const entry = this.getBreakerEntry(input.providerId);
    const now = input.nowMs ?? Date.now();
    entry.halfOpenInFlight = false;

    if (input.succeeded) {
      entry.state = "CLOSED";
      entry.consecutiveFailures = 0;
      entry.openedAtMs = null;
      return entry.state;
    }

    // Do not open circuit breaker for caller validation or consent/policy errors
    if (input.errorCode && NON_PROVIDER_FAILURE_CODES.has(input.errorCode)) {
      return this.getEffectiveCircuitState(input.providerId, now);
    }

    entry.consecutiveFailures += 1;
    if (
      entry.state === "HALF_OPEN" ||
      entry.consecutiveFailures >= this.config.failureThreshold
    ) {
      entry.state = "OPEN";
      entry.openedAtMs = now;
    }

    return entry.state;
  }

  public async getProviderHealthSnapshot(
    provider: { id: string; slug: string; name: string },
    nowMs = Date.now()
  ): Promise<ProviderHealthSnapshot> {
    const recentExecs = await this.db.apiExecution.findMany({
      where: { providerId: provider.id },
      orderBy: [{ executedAt: "desc" }],
      take: 50,
    });

    // Exclude policy-blocked and caller parameter-error records from provider health calculation
    const observations = recentExecs.filter(
      (e) =>
        e.status !== "BLOCKED_POLICY" &&
        (!e.errorCode || !NON_PROVIDER_FAILURE_CODES.has(e.errorCode))
    );

    const circuitState = this.getEffectiveCircuitState(provider.id, nowMs);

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
        consecutiveFailures: this.getBreakerEntry(provider.id).consecutiveFailures,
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
        this.getBreakerEntry(provider.id).consecutiveFailures
      ),
      lastSuccessAt: lastSuccessAt ? lastSuccessAt.toISOString() : null,
      lastFailureAt: lastFailureAt ? lastFailureAt.toISOString() : null,
    };
  }
}
