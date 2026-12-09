import assert from "node:assert/strict";
import crypto from "node:crypto";
import http from "node:http";
import test from "node:test";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import type { NextFunction, Request, Response } from "express";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

const TEST_DB_URL =
  process.env.DATABASE_TEST_URL ??
  "postgresql://postgres:postgres@localhost:5432/master_api_test?schema=public";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = TEST_DB_URL;
process.env.JWT_ACCESS_SECRET =
  process.env.JWT_ACCESS_SECRET || "pg-integration-access-secret-32chars-minimum";
process.env.REFRESH_TOKEN_SECRET =
  process.env.REFRESH_TOKEN_SECRET || "pg-integration-refresh-secret-32chars-min";
process.env.API_KEY_HMAC_SECRET =
  process.env.API_KEY_HMAC_SECRET || "pg-integration-hmac-secret-32chars-minimum";
process.env.PASSWORD_RESET_SECRET =
  process.env.PASSWORD_RESET_SECRET || "pg-integration-reset-secret-32chars-min";

const noopLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

function parseCookieJar(setCookieHeaders: string[]): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(";");
    if (!pair) continue;
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    jar[pair.slice(0, idx).trim()] = decodeURIComponent(
      pair.slice(idx + 1).trim()
    );
  }
  return jar;
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");
}

test("Real PostgreSQL integration: auth, projects/keys, catalogue, discovery, execution, routing, circuit breakers & concurrency", async (t) => {
  const { PrismaClient } = await import("@prisma/client");
  const { createApp } = await import("../../src/app");
  const { seedProviderCatalogue } = await import("../../prisma/seed");
  const { seedDiscoverySources } = await import(
    "../../src/modules/discovery/sources/discoverySourceSeed"
  );
  const { createCandidateReviewService } = await import(
    "../../src/modules/discovery/services/candidateReviewService"
  );
  const { ProviderHealthService } = await import(
    "../../src/modules/routing/health/providerHealthService"
  );
  const { ProviderQuotaService } = await import(
    "../../src/modules/routing/quotas/providerQuotaService"
  );
  const { ProviderCostService } = await import(
    "../../src/modules/routing/cost/providerCostService"
  );

  const prismaA = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });
  const prismaB = new PrismaClient({ datasources: { db: { url: TEST_DB_URL } } });

  const runId = crypto.randomBytes(4).toString("hex");
  const emailA = `pg_user_a_${runId}@example.com`;
  const emailB = `pg_user_b_${runId}@example.com`;
  const createdCandidateIds: string[] = [];
  const createdRunIds: string[] = [];
  const createdEntrySlugs: string[] = [];
  const createdProviderSlugs: string[] = [];

  t.after(async () => {
    try {
      await prismaA.providerCircuitBreaker.deleteMany({});
      if (createdEntrySlugs.length > 0) {
        await prismaA.apiCatalogEntry.deleteMany({
          where: { slug: { in: createdEntrySlugs } },
        });
      }
      if (createdProviderSlugs.length > 0) {
        await prismaA.apiProvider.deleteMany({
          where: { slug: { in: createdProviderSlugs } },
        });
      }
      if (createdCandidateIds.length > 0) {
        await prismaA.discoveredCandidate.deleteMany({
          where: { id: { in: createdCandidateIds } },
        });
      }
      if (createdRunIds.length > 0) {
        await prismaA.discoveryRun.deleteMany({
          where: { id: { in: createdRunIds } },
        });
      }
      await prismaA.discoverySearchHistory.deleteMany({
        where: { query: { contains: runId } },
      });
      await prismaA.user.deleteMany({
        where: { email: { in: [emailA, emailB] } },
      });
    } finally {
      await prismaA.$disconnect();
      await prismaB.$disconnect();
    }
  });

  // Verify live PostgreSQL connectivity and idempotent seeding
  await prismaA.$queryRaw`SELECT 1`;
  await seedProviderCatalogue(prismaA);
  await seedDiscoverySources(prismaA);
  await seedProviderCatalogue(prismaA);
  await seedDiscoverySources(prismaA);

  let openMeteoMode: "ok" | "unavailable" = "ok";
  let openWeatherMode: "ok" | "unavailable" = "ok";

  const app = createApp({
    db: prismaA,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    executeLimiter: noopLimiter,
    disableRequestLog: true,
    circuitBreakerConfig: { failureThreshold: 2, cooldownMs: 120 },
    secretResolver: (name) =>
      name === "OPENWEATHER_API_KEY" ? "owm-pg-test-secret" : null,
    safeFetchOptions: {
      dnsLookup: async () => [{ address: "93.184.216.34" }],
      fetchImpl: async (input) => {
        const url = String(input);
        if (url.includes("api.open-meteo.com")) {
          if (openMeteoMode === "unavailable") {
            return new Response("upstream unavailable", { status: 503 });
          }
          return new Response(
            JSON.stringify({
              latitude: 35.6762,
              longitude: 139.6503,
              timezone: "Asia/Tokyo",
              current_units: { temperature_2m: "°C", wind_speed_10m: "km/h" },
              current: {
                time: "2026-12-07T15:00",
                temperature_2m: 12.8,
                wind_speed_10m: 6.4,
                relative_humidity_2m: 58,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        if (url.includes("api.openweathermap.org")) {
          if (openWeatherMode === "unavailable") {
            return new Response("owm down", { status: 503 });
          }
          return new Response(
            JSON.stringify({
              name: "Tokyo",
              coord: { lat: 35.6762, lon: 139.6503 },
              dt: 1796655600,
              timezone: 32400,
              main: { temp: 13.2, humidity: 55 },
              wind: { speed: 4.1 },
              weather: [{ id: 801, description: "few clouds" }],
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        return new Response("unexpected mock URL", { status: 500 });
      },
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.closeAllConnections?.();
    server.close();
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION PERSISTENCE, ROTATION, REUSE DETECTION & RACE SAFETY
  // -------------------------------------------------------------------------
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "PG Integration User A",
      email: emailA,
      password: "Password123!",
    }),
  });
  assert.equal(regRes.status, 201);
  const regBody = (await regRes.json()) as {
    data: { user: { id: string }; defaultProject: { id: string } };
  };
  const userIdA = regBody.data.user.id;
  let jarA = parseCookieJar(regRes.headers.getSetCookie());

  // Verify DB persisted hashed RefreshToken cleanly
  const storedTokensAfterReg = await prismaA.refreshToken.findMany({
    where: { userId: userIdA },
  });
  assert.equal(storedTokensAfterReg.length, 1);
  assert.notEqual(
    storedTokensAfterReg[0]!.tokenHash,
    jarA["ma_refresh_token"]
  );

  // Login creates another persisted refresh token
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: emailA, password: "Password123!" }),
  });
  assert.equal(loginRes.status, 200);
  jarA = parseCookieJar(loginRes.headers.getSetCookie());
  const firstRefreshCookie = jarA["ma_refresh_token"]!;

  // Rotate refresh token normally
  const refreshRes = await fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    headers: {
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
  });
  assert.equal(refreshRes.status, 200);
  const rotatedJar = parseCookieJar(refreshRes.headers.getSetCookie());
  assert.notEqual(rotatedJar["ma_refresh_token"], firstRefreshCookie);

  // Concurrent refresh race with the SAME valid rotated token -> at most 1 succeeds!
  const [race1, race2] = await Promise.all([
    fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        cookie: cookieHeader(rotatedJar),
        "x-csrf-token": rotatedJar["ma_csrf_token"]!,
      },
    }),
    fetch(`${baseUrl}/auth/refresh`, {
      method: "POST",
      headers: {
        cookie: cookieHeader(rotatedJar),
        "x-csrf-token": rotatedJar["ma_csrf_token"]!,
      },
    }),
  ]);
  const raceStatuses = [race1.status, race2.status].sort((a, b) => a - b);
  assert.deepEqual(raceStatuses, [200, 401]);

  // Replaying an already-revoked refresh token triggers reuse detection & revokes ALL user sessions
  const replayRes = await fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    headers: {
      cookie: `ma_refresh_token=${encodeURIComponent(firstRefreshCookie)}; ma_csrf_token=${encodeURIComponent(rotatedJar["ma_csrf_token"]!)}`,
      "x-csrf-token": rotatedJar["ma_csrf_token"]!,
    },
  });
  assert.equal(replayRes.status, 401);
  const replayErr = (await replayRes.json()) as { error: { code: string } };
  assert.equal(replayErr.error.code, "REFRESH_TOKEN_REUSED");

  const activeTokensAfterReplay = await prismaA.refreshToken.count({
    where: { userId: userIdA, revokedAt: null },
  });
  assert.equal(activeTokensAfterReplay, 0);

  // Re-login & logout verifies revocation
  const login2 = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: emailA, password: "Password123!" }),
  });
  assert.equal(login2.status, 200);
  jarA = parseCookieJar(login2.headers.getSetCookie());

  const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
    method: "POST",
    headers: {
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
  });
  assert.equal(logoutRes.status, 200);
  const refreshAfterLogout = await fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    headers: {
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
  });
  assert.equal(refreshAfterLogout.status, 401);

  // Fresh login for remaining steps + second user for isolation checks
  const freshLoginA = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: emailA, password: "Password123!" }),
  });
  jarA = parseCookieJar(freshLoginA.headers.getSetCookie());

  const regB = await fetch(`${baseUrl}/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "PG Integration User B",
      email: emailB,
      password: "Password123!",
    }),
  });
  assert.equal(regB.status, 201);
  const jarB = parseCookieJar(regB.headers.getSetCookie());

  // -------------------------------------------------------------------------
  // 2. PROJECTS, API KEYS, HASHING, CONCURRENT ROTATION & REVOCATION
  // -------------------------------------------------------------------------
  const projRes = await fetch(`${baseUrl}/projects`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
    body: JSON.stringify({
      name: `PG Test Project ${runId}`,
      description: "PostgreSQL persistence verification project",
    }),
  });
  assert.equal(projRes.status, 201);
  const projBody = (await projRes.json()) as {
    data: { id: string };
  };
  const projectIdA = projBody.data.id;

  const keyRes = await fetch(`${baseUrl}/keys`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
    body: JSON.stringify({
      name: "PG Primary Key",
      projectId: projectIdA,
      scopes: ["api:read", "api:execute", "api:route", "usage:read"],
    }),
  });
  assert.equal(keyRes.status, 201);
  const keyBody = (await keyRes.json()) as {
    data: { key: { id: string }; rawKey: string };
  };
  const rawKeyA = keyBody.data.rawKey;
  const keyIdA = keyBody.data.key.id;

  // Verify raw key is NOT stored in DB, only 64-char HMAC hash, and GET /keys never returns rawKey
  const dbKeyRow = await prismaA.apiKey.findUnique({ where: { id: keyIdA } });
  assert.ok(dbKeyRow);
  assert.notEqual(dbKeyRow.keyHash, rawKeyA);
  assert.equal(dbKeyRow.keyHash.length, 64);

  const listKeysRes = await fetch(`${baseUrl}/keys`, {
    headers: { cookie: cookieHeader(jarA) },
  });
  assert.equal(listKeysRes.status, 200);
  const listKeysText = await listKeysRes.text();
  assert.equal(listKeysText.includes(rawKeyA), false);

  // Create a second key specifically to test concurrent rotation race & revocation
  const key2Res = await fetch(`${baseUrl}/keys`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
    body: JSON.stringify({
      name: "PG Rotate Target Key",
      projectId: projectIdA,
      scopes: ["api:execute"],
    }),
  });
  assert.equal(key2Res.status, 201);
  const key2Body = (await key2Res.json()) as {
    data: { key: { id: string }; rawKey: string };
  };

  // Concurrent rotation race: only 1 succeeds, other gets 409 API_KEY_ALREADY_REVOKED
  const [rot1, rot2] = await Promise.all([
    fetch(`${baseUrl}/keys/${key2Body.data.key.id}/rotate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
        "x-csrf-token": jarA["ma_csrf_token"]!,
      },
      body: JSON.stringify({}),
    }),
    fetch(`${baseUrl}/keys/${key2Body.data.key.id}/rotate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
        "x-csrf-token": jarA["ma_csrf_token"]!,
      },
      body: JSON.stringify({}),
    }),
  ]);
  const rotStatuses = [rot1.status, rot2.status].sort((a, b) => a - b);
  assert.deepEqual(rotStatuses, [201, 409]);

  // Revoking key prevents execution immediately
  const winningRotBody = (await (rot1.status === 201 ? rot1 : rot2).json()) as {
    data: { key: { id: string }; rawKey: string };
  };
  const revokeRes = await fetch(
    `${baseUrl}/keys/${winningRotBody.data.key.id}/revoke`,
    {
      method: "POST",
      headers: {
        cookie: cookieHeader(jarA),
        "x-csrf-token": jarA["ma_csrf_token"]!,
      },
    }
  );
  assert.equal(revokeRes.status, 200);

  const revokedExecRes = await fetch(
    `${baseUrl}/execute/open-meteo-weather-forecast`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${winningRotBody.data.rawKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 35.6762, longitude: 139.6503 },
      }),
    }
  );
  assert.equal(revokedExecRes.status, 401);
  const revokedExecErr = (await revokedExecRes.json()) as {
    error: { code: string };
  };
  assert.equal(revokedExecErr.error.code, "API_KEY_REVOKED");

  // -------------------------------------------------------------------------
  // 3. SEEDED CATEGORIES, PROVIDERS & CATALOGUE RELATIONSHIPS (REAL PG)
  // -------------------------------------------------------------------------
  const [catsRes, provsRes, catalogRes] = await Promise.all([
    fetch(`${baseUrl}/categories?limit=50`),
    fetch(`${baseUrl}/providers?limit=50`),
    fetch(`${baseUrl}/catalog?limit=50`),
  ]);
  assert.equal(catsRes.status, 200);
  assert.equal(provsRes.status, 200);
  assert.equal(catalogRes.status, 200);
  const catsBody = (await catsRes.json()) as { data: { items: unknown[] } };
  const provsBody = (await provsRes.json()) as {
    data: { items: Array<{ slug: string; categories: unknown[] }> };
  };
  const catalogBody = (await catalogRes.json()) as {
    data: { items: unknown[]; pagination: { total: number } };
  };
  assert.ok(catsBody.data.items.length >= 11);
  assert.ok(provsBody.data.items.length >= 24);
  assert.ok(catalogBody.data.pagination.total >= 28);
  const omProvider = provsBody.data.items.find((p) => p.slug === "open-meteo");
  assert.ok(omProvider && omProvider.categories.length >= 1);

  // -------------------------------------------------------------------------
  // 4. DISCOVERY PERSISTENCE & CONCURRENT APPROVAL TRANSACTION SAFETY
  // -------------------------------------------------------------------------
  const sourceRow = await prismaA.discoverySource.findFirst();
  assert.ok(sourceRow);
  const discRun = await prismaA.discoveryRun.create({
    data: {
      sourceId: sourceRow.id,
      status: "COMPLETED",
      discoveredCount: 2,
      normalizedCount: 2,
    },
  });
  createdRunIds.push(discRun.id);

  const reviewService = createCandidateReviewService(prismaA);

  const unverifiedCand = await prismaA.discoveredCandidate.create({
    data: {
      discoveryRunId: discRun.id,
      sourceId: sourceRow.id,
      providerName: `Unverified PG Prov ${runId}`,
      providerSlug: `unverified-pg-${runId}`,
      providerDomain: `unverified-${runId}.example.com`,
      apiName: "Unverified PG API",
      apiSlug: `unverified-pg-api-${runId}`,
      baseUrl: `https://unverified-${runId}.example.com`,
      categorySuggestion: "developer-tools",
      verificationStatus: "UNVERIFIED",
      reviewStatus: "PENDING",
    },
  });
  createdCandidateIds.push(unverifiedCand.id);

  await assert.rejects(
    () => reviewService.approveAndPublishCandidate(unverifiedCand.id, "pg-test"),
    (err: unknown) =>
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code: string }).code === "CANDIDATE_NOT_VERIFIED"
  );

  const verifiedSlug = `pg-verified-api-${runId}`;
  const verifiedProvSlug = `pg-verified-prov-${runId}`;
  createdEntrySlugs.push(verifiedSlug);
  createdProviderSlugs.push(verifiedProvSlug);

  const verifiedCand = await prismaA.discoveredCandidate.create({
    data: {
      discoveryRunId: discRun.id,
      sourceId: sourceRow.id,
      providerName: `Verified PG Prov ${runId}`,
      providerSlug: verifiedProvSlug,
      providerDomain: `verified-${runId}.example.com`,
      apiName: "Verified PG API",
      apiSlug: verifiedSlug,
      baseUrl: `https://verified-${runId}.example.com`,
      documentationUrl: `https://verified-${runId}.example.com/docs`,
      categorySuggestion: "developer-tools",
      authenticationType: "NONE",
      accessType: "PUBLIC_NO_KEY",
      verificationStatus: "VERIFIED",
      verificationConfidence: 0.95,
      reviewStatus: "PENDING",
    },
  });
  createdCandidateIds.push(verifiedCand.id);

  await prismaA.discoveryEvidence.create({
    data: {
      candidateId: verifiedCand.id,
      fieldName: "accessType",
      extractedValue: "PUBLIC_NO_KEY",
      sourceUrl: `https://verified-${runId}.example.com/docs`,
      sourceType: "OFFICIAL_DOCUMENTATION",
      evidenceType: "DOCUMENTATION_PAGE",
      confidence: 0.95,
    },
  });
  await prismaA.verificationCheck.create({
    data: {
      candidateId: verifiedCand.id,
      checkType: "DOCUMENTATION_REACHABILITY",
      status: "PASS",
      result: "200 OK",
      confidence: 0.95,
    },
  });

  // Concurrent approval race: only 1 transaction publishes, other gets 409 conflict
  const [app1, app2] = await Promise.allSettled([
    reviewService.approveAndPublishCandidate(verifiedCand.id, "reviewer-1"),
    reviewService.approveAndPublishCandidate(verifiedCand.id, "reviewer-2"),
  ]);
  const fulfilled = [app1, app2].filter((r) => r.status === "fulfilled");
  const rejected = [app1, app2].filter((r) => r.status === "rejected");
  assert.equal(fulfilled.length, 1);
  assert.equal(rejected.length, 1);

  const publishedCount = await prismaA.apiCatalogEntry.count({
    where: { slug: verifiedSlug },
  });
  assert.equal(publishedCount, 1);

  // -------------------------------------------------------------------------
  // 5. EXECUTION PERSISTENCE & USER/PROJECT ISOLATION (REAL PG)
  // -------------------------------------------------------------------------
  const directRes = await fetch(
    `${baseUrl}/execute/open-meteo-weather-forecast`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 35.6762, longitude: 139.6503 },
      }),
    }
  );
  assert.equal(directRes.status, 200);
  const directBody = (await directRes.json()) as {
    meta: { requestId: string };
    data: { temperature: number };
  };
  assert.equal(directBody.data.temperature, 12.8);

  const persistedExec = await prismaA.apiExecution.findUnique({
    where: { requestId: directBody.meta.requestId },
  });
  assert.ok(persistedExec);
  assert.equal(persistedExec.userId, userIdA);
  assert.equal(persistedExec.projectId, projectIdA);

  const [usageA, usageB] = await Promise.all([
    fetch(`${baseUrl}/usage/summary`, {
      headers: { cookie: cookieHeader(jarA) },
    }),
    fetch(`${baseUrl}/usage/summary`, {
      headers: { cookie: cookieHeader(jarB) },
    }),
  ]);
  const usageBodyA = (await usageA.json()) as {
    data: { totals: { totalExecutions: number } };
  };
  const usageBodyB = (await usageB.json()) as {
    data: { totals: { totalExecutions: number } };
  };
  assert.ok(usageBodyA.data.totals.totalExecutions >= 1);
  assert.equal(usageBodyB.data.totals.totalExecutions, 0);

  // -------------------------------------------------------------------------
  // 6. INTELLIGENT ROUTING, FALLBACK & PERSISTENT CIRCUIT BREAKER (REAL PG)
  // -------------------------------------------------------------------------
  // Force primary (open-meteo) 503 -> automatic fallback to OpenWeatherMap
  openMeteoMode = "unavailable";
  const routeRes = await fetch(`${baseUrl}/route`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${rawKeyA}`,
    },
    body: JSON.stringify({
      capability: "weather.current",
      parameters: { latitude: 35.6762, longitude: 139.6503 },
      fallback: { enabled: true, maxAttempts: 3 },
    }),
  });
  assert.equal(routeRes.status, 200);
  const routeBody = (await routeRes.json()) as {
    meta: {
      requestId: string;
      selectedProvider: string;
      fallbackUsed: boolean;
      attemptCount: number;
    };
  };
  assert.equal(routeBody.meta.selectedProvider, "openweathermap");
  assert.equal(routeBody.meta.fallbackUsed, true);
  assert.equal(routeBody.meta.attemptCount, 2);

  // Verify RoutingExecution & RoutingAttempt atomically persisted in PG
  const persistedRouting = await prismaA.routingExecution.findUnique({
    where: { requestId: routeBody.meta.requestId },
    include: { attempts: { orderBy: { attemptNumber: "asc" } } },
  });
  assert.ok(persistedRouting);
  assert.equal(persistedRouting.fallbackUsed, true);
  assert.equal(persistedRouting.attempts.length, 2);

  // User isolation on /usage/routing
  const [rHistA, rHistB] = await Promise.all([
    fetch(`${baseUrl}/usage/routing`, {
      headers: { cookie: cookieHeader(jarA) },
    }),
    fetch(`${baseUrl}/usage/routing`, {
      headers: { cookie: cookieHeader(jarB) },
    }),
  ]);
  const rHistBodyA = (await rHistA.json()) as {
    data: { totals: { totalRoutedRequests: number } };
  };
  const rHistBodyB = (await rHistB.json()) as {
    data: { totals: { totalRoutedRequests: number } };
  };
  assert.equal(rHistBodyA.data.totals.totalRoutedRequests, 1);
  assert.equal(rHistBodyB.data.totals.totalRoutedRequests, 0);

  // Provider health reflects real ApiExecution rows in PG (Open-Meteo now degraded: 1 ok + 1 fail)
  const omRow = await prismaA.apiProvider.findUnique({
    where: { slug: "open-meteo" },
  });
  assert.ok(omRow);
  const healthSnapshot = await new ProviderHealthService(prismaB, {
    failureThreshold: 2,
    cooldownMs: 120,
  }).getProviderHealthSnapshot({
    id: omRow.id,
    slug: omRow.slug,
    name: omRow.name,
  });
  assert.equal(healthSnapshot.totalObservations, 2);
  assert.equal(healthSnapshot.healthState, "DEGRADED");

  // Trigger a second transient failure on open-meteo via Instance A -> opens breaker in PG
  const healthInstanceA = new ProviderHealthService(prismaA, {
    failureThreshold: 2,
    cooldownMs: 80,
  });
  const healthInstanceB = new ProviderHealthService(prismaB, {
    failureThreshold: 2,
    cooldownMs: 80,
  });

  await prismaA.providerCircuitBreaker.deleteMany({
    where: { providerId: omRow.id },
  });
  const openAt = Date.now();
  await healthInstanceA.recordExecutionOutcome({
    providerId: omRow.id,
    succeeded: false,
    errorCode: "PROVIDER_TIMEOUT",
    nowMs: openAt,
  });
  const stateAfter2 = await healthInstanceA.recordExecutionOutcome({
    providerId: omRow.id,
    succeeded: false,
    errorCode: "PROVIDER_UNAVAILABLE",
    nowMs: openAt + 10,
  });
  assert.equal(stateAfter2, "OPEN");

  // Simulated restart / separate app instance (prismaB) MUST observe OPEN state immediately
  const blockedSlotOnB = await healthInstanceB.tryAcquireExecutionSlot(
    omRow.id,
    openAt + 20
  );
  assert.equal(blockedSlotOnB.allowed, false);
  assert.equal(blockedSlotOnB.circuitState, "OPEN");

  // Cooldown expires -> two separate instances race for HALF_OPEN probe concurrently
  // PostgreSQL atomic CAS MUST allow strictly 1 instance and reject the other
  const probeAt = openAt + 150;
  const [slotA, slotB] = await Promise.all([
    healthInstanceA.tryAcquireExecutionSlot(omRow.id, probeAt),
    healthInstanceB.tryAcquireExecutionSlot(omRow.id, probeAt),
  ]);
  assert.equal([slotA.allowed, slotB.allowed].filter(Boolean).length, 1);
  assert.equal(slotA.circuitState, "HALF_OPEN");
  assert.equal(slotB.circuitState, "HALF_OPEN");

  // Recovery completes and persists CLOSED across instances
  const recovered = await healthInstanceB.recordExecutionOutcome({
    providerId: omRow.id,
    succeeded: true,
    errorCode: null,
    nowMs: probeAt + 20,
  });
  assert.equal(recovered, "CLOSED");
  assert.equal(
    await healthInstanceA.getEffectiveCircuitState(omRow.id),
    "CLOSED"
  );

  // -------------------------------------------------------------------------
  // 7. QUOTAS, CONSENT & UNTRUSTED REQUEST FIELD TAMPERING (REAL PG)
  // -------------------------------------------------------------------------
  openMeteoMode = "ok";
  const quotaService = new ProviderQuotaService(prismaA);
  const costService = new ProviderCostService();

  const ffRow = await prismaA.apiProvider.findUnique({
    where: { slug: "frankfurter" },
  });
  assert.ok(ffRow);
  const [omQuota, ffQuota] = await Promise.all([
    quotaService.getQuotaSnapshot(
      { id: omRow.id, slug: omRow.slug, lastVerifiedAt: omRow.lastVerifiedAt },
      "open-meteo-weather-forecast"
    ),
    quotaService.getQuotaSnapshot(
      { id: ffRow.id, slug: ffRow.slug, lastVerifiedAt: ffRow.lastVerifiedAt },
      "frankfurter-latest-rates"
    ),
  ]);
  assert.equal(omQuota.certainty, "INTERNAL_ESTIMATE"); // real executions exist
  assert.equal(ffQuota.certainty, "UNKNOWN_QUOTA");

  // UNKNOWN cost classification never quietly becomes eligible free access
  const unknownCostEval = costService.evaluateCostAndConsent({
    accessType: "UNKNOWN",
    pricingDescription: null,
    freeTierLimit: null,
    sourceUrl: null,
    lastVerifiedAt: null,
    quota: {
      providerSlug: "unknown",
      catalogSlug: "unknown-entry",
      documentedQuotaAmount: null,
      quotaPeriod: "UNKNOWN",
      internalObservedUsage: 0,
      remainingEstimatedQuota: null,
      utilizationRatio: null,
      quotaSource: null,
      verificationTimestamp: null,
      certainty: "UNKNOWN_QUOTA",
    },
    consent: { allowPaidProvider: true, allowPotentialOverage: true },
  });
  assert.equal(unknownCostEval.costClassification, "UNKNOWN");
  assert.equal(unknownCostEval.eligibleUnderConsent, false);

  // Untrusted caller field injection cannot bypass consent or strict Zod schema
  const tamperedRes = await fetch(`${baseUrl}/route`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${rawKeyA}`,
    },
    body: JSON.stringify({
      capability: "weather.current",
      parameters: { latitude: 35.6762, longitude: 139.6503 },
      accessType: "PUBLIC_NO_KEY",
      tierOverride: "FREE",
    }),
  });
  assert.equal(tamperedRes.status, 400);
  const tamperedErr = (await tamperedRes.json()) as {
    error: { code: string };
  };
  assert.equal(tamperedErr.error.code, "VALIDATION_ERROR");

  // Paid direct execution strictly rejected without explicit consent
  const paidDeniedRes = await fetch(
    `${baseUrl}/execute/openai-chat-completions`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({
        operation: "chat-completions",
        parameters: { model: "gpt-4o-mini", messages: [] },
        consent: { allowPaidProvider: false },
      }),
    }
  );
  assert.equal(paidDeniedRes.status, 403);

  // Potential overage requires explicit allowPotentialOverage: true consent
  const exhaustedFreemiumQuota = {
    providerSlug: "openweathermap",
    catalogSlug: "openweathermap-current-weather",
    documentedQuotaAmount: 60,
    quotaPeriod: "MINUTE" as const,
    internalObservedUsage: 60,
    remainingEstimatedQuota: 0,
    utilizationRatio: 1,
    quotaSource: "https://openweathermap.org/price",
    verificationTimestamp: new Date().toISOString(),
    certainty: "INTERNAL_ESTIMATE" as const,
  };
  const overageBlocked = costService.evaluateCostAndConsent({
    accessType: "FREEMIUM",
    pricingDescription: "Free tier up to 60 calls/min",
    freeTierLimit: "60 calls/min",
    sourceUrl: "https://openweathermap.org/price",
    lastVerifiedAt: new Date(),
    quota: exhaustedFreemiumQuota,
    consent: { allowPaidProvider: false, allowPotentialOverage: false },
  });
  assert.equal(overageBlocked.costClassification, "POTENTIAL_OVERAGE");
  assert.equal(overageBlocked.requiresOverageConsent, true);
  assert.equal(overageBlocked.eligibleUnderConsent, false);

  const overageAllowed = costService.evaluateCostAndConsent({
    accessType: "FREEMIUM",
    pricingDescription: "Free tier up to 60 calls/min",
    freeTierLimit: "60 calls/min",
    sourceUrl: "https://openweathermap.org/price",
    lastVerifiedAt: new Date(),
    quota: exhaustedFreemiumQuota,
    consent: { allowPaidProvider: false, allowPotentialOverage: true },
  });
  assert.equal(overageAllowed.eligibleUnderConsent, true);

  // -------------------------------------------------------------------------
  // 8. DISCOVERY SEARCH HISTORY, ENCRYPTED PROVIDER CREDENTIALS & UNIFIED API PERSISTENCE
  // -------------------------------------------------------------------------
  const searchRes = await fetch(
    `${baseUrl}/discovery/search?q=${encodeURIComponent(`Weather ${runId}`)}&includeExternal=false`,
    { headers: { cookie: cookieHeader(jarA) } }
  );
  assert.equal(searchRes.status, 200);
  const pgSearchRows = await prismaB.discoverySearchHistory.findMany({
    where: { query: `Weather ${runId}` },
  });
  assert.equal(pgSearchRows.length, 1);

  const saveCredRes = await fetch(`${baseUrl}/credentials`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
    body: JSON.stringify({
      projectId: projectIdA,
      providerSlug: "openweathermap",
      label: "PG OpenWeather Key",
      secret: "owm_pg_encrypted_secret_value_1234",
    }),
  });
  assert.equal(saveCredRes.status, 201);
  const savedCred = (await saveCredRes.json()) as {
    data: { credential: { id: string } };
  };
  const persistedCred = await prismaB.providerCredential.findUnique({
    where: { id: savedCred.data.credential.id },
  });
  assert.ok(persistedCred);
  assert.notEqual(persistedCred.encryptedSecret, "owm_pg_encrypted_secret_value_1234");

  // User B cannot read User A's credentials
  const userBCredRes = await fetch(
    `${baseUrl}/credentials?projectId=${projectIdA}`,
    { headers: { cookie: cookieHeader(jarB) } }
  );
  assert.equal(userBCredRes.status, 403);

  // Create multi-provider Unified Weather API persisted in PostgreSQL
  const unifiedRes = await fetch(`${baseUrl}/unified-apis`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
    body: JSON.stringify({
      projectId: projectIdA,
      name: `PG Unified Weather ${runId}`,
      topic: "Weather",
      slug: `weather-${runId}`,
      providers: [
        { catalogSlug: "open-meteo-weather-forecast", priorityOrder: 0 },
        { catalogSlug: "openweathermap-current-weather", priorityOrder: 1 },
      ],
      capabilities: ["weather.current"],
      routingStrategy: "USER_PREFERRED",
      fallbackEnabled: true,
      maxFallbackAttempts: 2,
      allowPaidProviders: false,
      allowPotentialOverage: false,
    }),
  });
  assert.equal(unifiedRes.status, 201);
  const unifiedBody = (await unifiedRes.json()) as {
    data: { unifiedApi: { id: string; slug: string } };
  };
  const persistedUnified = await prismaB.unifiedApiConfiguration.findUnique({
    where: { id: unifiedBody.data.unifiedApi.id },
    include: { providers: true, capabilities: true },
  });
  assert.ok(persistedUnified);
  assert.equal(persistedUnified.providers.length, 2);
  assert.equal(persistedUnified.capabilities.length, 1);

  // Runtime execution through Unified API with fallback (open-meteo unavailable -> OpenWeather)
  openMeteoMode = "unavailable";
  openWeatherMode = "ok";
  await prismaA.providerCircuitBreaker.deleteMany({});
  const unifiedExecRes = await fetch(
    `${baseUrl}/unified/weather-${runId}/weather.current`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({
        parameters: { latitude: 35.6762, longitude: 139.6503 },
      }),
    }
  );
  assert.equal(unifiedExecRes.status, 200);
  const unifiedExecBody = (await unifiedExecRes.json()) as {
    meta: { selectedProvider: string; fallbackUsed: boolean };
    unifiedApi: { slug: string };
  };
  assert.equal(unifiedExecBody.unifiedApi.slug, `weather-${runId}`);
  assert.equal(unifiedExecBody.meta.selectedProvider, "openweathermap");
  assert.equal(unifiedExecBody.meta.fallbackUsed, true);

  // -------------------------------------------------------------------------
  // 8. SELF-UPDATING CATEGORY DISCOVERY, UPDATE HISTORY & RECOMMENDATION FEEDBACK
  // -------------------------------------------------------------------------
  const { ensureEcosystemCategories } = await import(
    "../../src/modules/discovery/services/categoryCoverageService"
  );
  await ensureEcosystemCategories(prismaA);

  const dsRecommendRes = await fetch(
    `${baseUrl}/discovery/recommend?q=${encodeURIComponent("Best API for Data Science")}`
  );
  assert.equal(dsRecommendRes.status, 200);
  const dsRecommendBody = (await dsRecommendRes.json()) as {
    data: {
      bestMatch: { catalogSlug: string; accessType: string } | null;
      knowledgeBaseMeta: { trainedMlModel: boolean };
    };
  };
  assert.ok(dsRecommendBody.data.bestMatch);
  assert.equal(dsRecommendBody.data.knowledgeBaseMeta.trainedMlModel, false);

  const feedbackRes = await fetch(`${baseUrl}/discovery/feedback`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: cookieHeader(jarA),
      "x-csrf-token": jarA["ma_csrf_token"]!,
    },
    body: JSON.stringify({
      query: `PG Data Science ${runId}`,
      categorySlug: "data-science",
      projectId: projectIdA,
      catalogSlug: dsRecommendBody.data.bestMatch.catalogSlug,
      signalType: "HELPFUL",
      satisfactionScore: 5,
    }),
  });
  assert.equal(feedbackRes.status, 201);
  const feedbackBody = (await feedbackRes.json()) as {
    data: { id: string; signalType: string };
  };
  const persistedFeedback = await prismaB.recommendationFeedback.findUnique({
    where: { id: feedbackBody.data.id },
  });
  assert.ok(persistedFeedback);
  assert.equal(persistedFeedback.projectId, projectIdA);
  assert.equal(persistedFeedback.signalType, "HELPFUL");
});
