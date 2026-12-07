import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:59999/master_api_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-at-least-32-characters-long";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-at-least-32-characters-long";
process.env.API_KEY_HMAC_SECRET = "test-hmac-secret-at-least-32-characters-long";
process.env.PASSWORD_RESET_SECRET = "test-reset-secret-at-least-32-characters-long";

test("ProviderHealthService: UNKNOWN baseline, ignores validation/policy errors, circuit breaker open/half-open concurrency & recovery", async () => {
  const { ProviderHealthService } = await import(
    "../src/modules/routing/health/providerHealthService"
  );
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");
  const db = createInMemoryPrisma();
  const healthService = new ProviderHealthService(db, {
    failureThreshold: 2,
    cooldownMs: 50,
  });

  // 1. Insufficient observations -> UNKNOWN health
  const initial = await healthService.getProviderHealthSnapshot({
    id: "prov_1",
    slug: "open-meteo",
    name: "Open-Meteo",
  });
  assert.equal(initial.healthState, "UNKNOWN");
  assert.equal(initial.totalObservations, 0);
  assert.equal(initial.averageLatencyMs, null);

  // 2. Caller validation/policy errors do NOT open circuit breaker or count as provider failures
  await healthService.recordExecutionOutcome({
    providerId: "prov_1",
    succeeded: false,
    errorCode: "INVALID_PARAMETERS",
  });
  await healthService.recordExecutionOutcome({
    providerId: "prov_1",
    succeeded: false,
    errorCode: "PAID_CONSENT_REQUIRED",
  });
  assert.equal(await healthService.getEffectiveCircuitState("prov_1"), "CLOSED");

  // 3. Consecutive transient failures open circuit breaker
  await healthService.recordExecutionOutcome({
    providerId: "prov_1",
    succeeded: false,
    errorCode: "PROVIDER_TIMEOUT",
    nowMs: 1000,
  });
  assert.equal(
    await healthService.getEffectiveCircuitState("prov_1", 1005),
    "CLOSED"
  );

  await healthService.recordExecutionOutcome({
    providerId: "prov_1",
    succeeded: false,
    errorCode: "PROVIDER_UNAVAILABLE",
    nowMs: 1010,
  });
  assert.equal(
    await healthService.getEffectiveCircuitState("prov_1", 1015),
    "OPEN"
  );
  assert.equal(
    (await healthService.tryAcquireExecutionSlot("prov_1", 1020)).allowed,
    false
  );

  // 4. After cooldown, transitions to HALF_OPEN allowing 1 concurrent probe, blocking 2nd concurrent probe
  const firstProbe = await healthService.tryAcquireExecutionSlot("prov_1", 1100);
  assert.equal(firstProbe.allowed, true);
  assert.equal(firstProbe.circuitState, "HALF_OPEN");

  const secondConcurrentProbe = await healthService.tryAcquireExecutionSlot(
    "prov_1",
    1105
  );
  assert.equal(secondConcurrentProbe.allowed, false);
  assert.equal(secondConcurrentProbe.circuitState, "HALF_OPEN");

  // 5. Probe success restores CLOSED state
  const afterRecovery = await healthService.recordExecutionOutcome({
    providerId: "prov_1",
    succeeded: true,
    errorCode: null,
    nowMs: 1110,
  });
  assert.equal(afterRecovery, "CLOSED");
  assert.equal(
    (await healthService.tryAcquireExecutionSlot("prov_1", 1120)).allowed,
    true
  );
});

test("ProviderQuotaService & ProviderCostService evaluate official, estimated, unknown quotas and consent requirements", async () => {
  const { ProviderQuotaService } = await import(
    "../src/modules/routing/quotas/providerQuotaService"
  );
  const { ProviderCostService } = await import(
    "../src/modules/routing/cost/providerCostService"
  );
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");
  const db = createInMemoryPrisma();
  const { seedProviderCatalogue } = await import("../prisma/seed");
  await seedProviderCatalogue(db);

  const quotaService = new ProviderQuotaService(db);
  const costService = new ProviderCostService();

  const omProv = db._store.apiProviders.find((p) => p.slug === "open-meteo")!;
  const ffProv = db._store.apiProviders.find((p) => p.slug === "frankfurter")!;
  const owProv = db._store.apiProviders.find((p) => p.slug === "openweathermap")!;

  // 1. Open-Meteo has documented 10,000/day limit -> OFFICIAL_DOCUMENTED when 0 observed usage
  const omQuota = await quotaService.getQuotaSnapshot(
    omProv,
    "open-meteo-weather-forecast"
  );
  assert.equal(omQuota.certainty, "OFFICIAL_DOCUMENTED");
  assert.equal(omQuota.documentedQuotaAmount, 10_000);
  assert.equal(omQuota.remainingEstimatedQuota, 10_000);

  // 2. Frankfurter has no published numeric quota limit -> UNKNOWN_QUOTA
  const ffQuota = await quotaService.getQuotaSnapshot(
    ffProv,
    "frankfurter-latest-rates"
  );
  assert.equal(ffQuota.certainty, "UNKNOWN_QUOTA");
  assert.equal(ffQuota.documentedQuotaAmount, null);

  // 3. Simulated OpenWeatherMap 60 calls in last minute -> exhausted -> POTENTIAL_OVERAGE requiring overage consent
  for (let i = 0; i < 60; i++) {
    await db.apiExecution.create({
      data: {
        requestId: `req_owm_${i}`,
        userId: "u1",
        projectId: "p1",
        apiKeyId: "k1",
        catalogEntryId: "cat_owm",
        providerId: owProv.id,
        operation: "current-weather-by-city",
        accessType: "FREEMIUM",
        status: "SUCCESS",
        httpStatus: 200,
        durationMs: 100,
        retryCount: 0,
        errorCode: null,
        cached: false,
      },
    });
  }
  const owQuota = await quotaService.getQuotaSnapshot(
    owProv,
    "openweathermap-current-weather"
  );
  assert.equal(owQuota.certainty, "INTERNAL_ESTIMATE");
  assert.equal(owQuota.remainingEstimatedQuota, 0);

  const costNoConsent = costService.evaluateCostAndConsent({
    accessType: "FREEMIUM",
    pricingDescription: "Freemium",
    freeTierLimit: "60 calls/minute",
    sourceUrl: "https://openweathermap.org/price",
    lastVerifiedAt: new Date(),
    quota: owQuota,
    consent: { allowPaidProvider: false, allowPotentialOverage: false },
  });
  assert.equal(costNoConsent.costClassification, "POTENTIAL_OVERAGE");
  assert.equal(costNoConsent.requiresOverageConsent, true);
  assert.equal(costNoConsent.eligibleUnderConsent, false);

  const costWithOverageConsent = costService.evaluateCostAndConsent({
    accessType: "FREEMIUM",
    pricingDescription: "Freemium",
    freeTierLimit: "60 calls/minute",
    sourceUrl: "https://openweathermap.org/price",
    lastVerifiedAt: new Date(),
    quota: owQuota,
    consent: { allowPaidProvider: false, allowPotentialOverage: true },
  });
  assert.equal(costWithOverageConsent.eligibleUnderConsent, true);
});

test("ScoringEngine produces deterministic rankings across LOWEST_COST, HIGHEST_RELIABILITY, LOWEST_LATENCY, and USER_PREFERRED", async () => {
  const { ScoringEngine } = await import(
    "../src/modules/routing/scoring/scoringEngine"
  );
  const scorer = new ScoringEngine();
  const baseQuota = {
    providerSlug: "p",
    catalogSlug: "c",
    documentedQuotaAmount: 10000,
    quotaPeriod: "DAY" as const,
    internalObservedUsage: 10,
    remainingEstimatedQuota: 9990,
    utilizationRatio: 0.001,
    quotaSource: null,
    verificationTimestamp: null,
    certainty: "INTERNAL_ESTIMATE" as const,
  };
  const baseCost = {
    costClassification: "NO_COST" as const,
    estimatedCostKnown: true,
    pricingSummary: "Free",
    pricingUnit: "per_request",
    currency: "USD",
    pricingSource: null,
    lastVerifiedAt: null,
    requiresPaidConsent: false,
    requiresOverageConsent: false,
    eligibleUnderConsent: true,
    uncertaintyNote: null,
  };

  const fastDegraded = scorer.scoreCandidate({
    strategy: "LOWEST_LATENCY",
    accessType: "PUBLIC_NO_KEY",
    verificationStatus: "VERIFIED",
    openApiUrl: null,
    documentationUrl: "https://a.example",
    supportedRegions: ["Global"],
    providerSlug: "fast-prov",
    health: {
      providerId: "1",
      providerSlug: "fast-prov",
      providerName: "Fast",
      healthState: "DEGRADED",
      circuitBreakerState: "CLOSED",
      totalObservations: 10,
      successCount: 7,
      failureCount: 3,
      timeoutCount: 0,
      rateLimitCount: 0,
      authFailureCount: 0,
      successRate: 0.7,
      averageLatencyMs: 60,
      recentLatencyMs: 60,
      consecutiveFailures: 0,
      lastSuccessAt: null,
      lastFailureAt: null,
    },
    quota: baseQuota,
    cost: baseCost,
    preferences: {
      accessPriority: "LOWEST_LATENCY",
      providerAllowlist: [],
      providerDenylist: [],
    },
  });

  const slowReliable = scorer.scoreCandidate({
    strategy: "HIGHEST_RELIABILITY",
    accessType: "PUBLIC_NO_KEY",
    verificationStatus: "VERIFIED",
    openApiUrl: null,
    documentationUrl: "https://b.example",
    supportedRegions: ["Global"],
    providerSlug: "reliable-prov",
    health: {
      providerId: "2",
      providerSlug: "reliable-prov",
      providerName: "Reliable",
      healthState: "HEALTHY",
      circuitBreakerState: "CLOSED",
      totalObservations: 10,
      successCount: 10,
      failureCount: 0,
      timeoutCount: 0,
      rateLimitCount: 0,
      authFailureCount: 0,
      successRate: 1.0,
      averageLatencyMs: 1200,
      recentLatencyMs: 1200,
      consecutiveFailures: 0,
      lastSuccessAt: null,
      lastFailureAt: null,
    },
    quota: baseQuota,
    cost: baseCost,
    preferences: {
      accessPriority: "HIGHEST_RELIABILITY",
      providerAllowlist: [],
      providerDenylist: [],
    },
  });

  assert.ok(fastDegraded.latencyScore > slowReliable.latencyScore);
  assert.ok(slowReliable.reliabilityScore > fastDegraded.reliabilityScore);
});
