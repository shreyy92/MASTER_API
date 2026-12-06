import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:59999/master_api_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-at-least-32-characters-long";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-at-least-32-characters-long";
process.env.API_KEY_HMAC_SECRET = "test-hmac-secret-at-least-32-characters-long";
process.env.PASSWORD_RESET_SECRET = "test-reset-secret-at-least-32-characters-long";

const noopLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

const SAMPLE_APIS_GURU_JSON = JSON.stringify({
  "open-meteo.com:forecast": {
    preferred: "1.0",
    versions: {
      "1.0": {
        swaggerUrl: "https://open-meteo.com/openapi.json",
        link: "https://open-meteo.com/en/docs",
        info: {
          title: "Open-Meteo Weather Forecast API",
          description: "Duplicate check against seeded catalogue",
          "x-providerName": "Open-Meteo",
          "x-apisguru-categories": ["weather"],
          contact: { url: "https://open-meteo.com" },
        },
      },
    },
  },
  "sunrise-sunset.org:sun": {
    preferred: "1.0",
    versions: {
      "1.0": {
        swaggerUrl: "https://api.sunrise-sunset.org/openapi.json",
        link: "https://sunrise-sunset.org/api",
        info: {
          title: "Sunrise and Sunset Times API",
          description: "Solar twilight and day length astronomy calculations",
          "x-providerName": "Sunrise Sunset",
          "x-apisguru-categories": ["weather"],
          contact: { url: "https://sunrise-sunset.org" },
          termsOfService: "https://sunrise-sunset.org/about",
        },
      },
    },
  },
});

const SAMPLE_PUBLIC_APIS_MD = `
### Weather

| API | Description | Auth | HTTPS | CORS |
|---|---|---|---|---|
| [NOAA Weather](https://www.weather.gov/documentation/services-web-api) | US National Weather Service official alerts and forecasts | No | Yes | Yes |
`;

const VALID_OPENAPI_DOC = JSON.stringify({
  openapi: "3.0.3",
  info: {
    title: "Sunrise and Sunset Times API",
    version: "1.0.0",
    description: "Public astronomy endpoint for sunrise and sunset times",
    termsOfService: "https://sunrise-sunset.org/about",
    license: { name: "CC0-1.0" },
    contact: { name: "Sunrise Sunset", url: "https://sunrise-sunset.org" },
  },
  servers: [{ url: "https://api.sunrise-sunset.org" }],
  paths: {
    "/json": { get: { summary: "Get sunrise and sunset times" } },
  },
});

test("Discovery pipeline: source ingestion, normalization, duplicate detection, verification, candidate review, publication, comparison & endpoints", async () => {
  const { createApp } = await import("../src/app");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");
  const { createCandidateReviewService } = await import(
    "../src/modules/discovery/services/candidateReviewService"
  );
  const { createDiscoveryEngineService } = await import(
    "../src/modules/discovery/services/discoveryEngineService"
  );
  const { seedDiscoverySources } = await import(
    "../src/modules/discovery/sources/discoverySourceSeed"
  );
  const { createVerificationEngine } = await import(
    "../src/modules/discovery/verifiers/verificationEngine"
  );

  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);
  const seededSources = await seedDiscoverySources(db);
  assert.equal(seededSources.sourcesCount, 4);

  const engine = createDiscoveryEngineService(db);
  const reviewService = createCandidateReviewService(db);
  const verifier = createVerificationEngine(db);

  // 1. Disabled source rejects run cleanly
  await db.discoverySource.update({
    where: { slug: "manual-provider-submissions" },
    data: { enabled: false },
  });
  await assert.rejects(
    () =>
      engine.runDiscoveryForSource({
        sourceSlug: "manual-provider-submissions",
      }),
    (err: { code?: string }) => err.code === "DISCOVERY_SOURCE_DISABLED"
  );

  // 2. Malformed source payload fails run safely
  await assert.rejects(
    () =>
      engine.runDiscoveryForSource({
        sourceSlug: "apis-guru-directory",
        rawPayloadOverride: "{invalid-json",
      }),
    (err: { code?: string }) => err.code === "DISCOVERY_RUN_FAILED"
  );
  const failedRuns = db._store.discoveryRuns.filter((r) => r.status === "FAILED");
  assert.equal(failedRuns.length, 1);

  // 3. Successful discovery run from APIs.guru payload detects Open-Meteo duplicate + creates new Sunrise Sunset candidate
  const mockPublicDns = async () => [{ address: "93.184.216.34" }];
  const mockSafeFetch: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes("openapi.json")) {
      return new Response(VALID_OPENAPI_DOC, {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(
      "<html><body><h1>Sunrise and Sunset Times API Documentation</h1><p>API endpoints for solar times.</p></body></html>",
      { status: 200, headers: { "content-type": "text/html" } }
    );
  };

  const run1 = await engine.runDiscoveryForSource({
    sourceSlug: "apis-guru-directory",
    rawPayloadOverride: SAMPLE_APIS_GURU_JSON,
    verifyImmediately: true,
    safeFetchOptions: { dnsLookup: mockPublicDns, fetchImpl: mockSafeFetch },
  });

  assert.equal(run1.status, "COMPLETED");
  assert.equal(run1.discoveredCount, 2);
  assert.equal(run1.duplicateCount, 1); // Open-Meteo matched seeded catalogue entry!
  assert.equal(run1.verifiedCount, 1); // Sunrise Sunset verified cleanly

  // Duplicate candidate cannot be approved/published
  const duplicateCandidate = db._store.discoveredCandidates.find(
    (c) => c.reviewStatus === "DUPLICATE"
  );
  assert.ok(duplicateCandidate);
  await assert.rejects(
    () =>
      reviewService.approveAndPublishCandidate(
        duplicateCandidate.id,
        "test-reviewer"
      ),
    (err: { code?: string }) => err.code === "CANDIDATE_DUPLICATE"
  );

  // 4. Approve verified candidate -> creates ApiCatalogEntry preserving provenance
  const verifiedCandidate = db._store.discoveredCandidates.find(
    (c) => c.verificationStatus === "VERIFIED"
  );
  assert.ok(verifiedCandidate);
  assert.equal(verifiedCandidate.accessType, "PUBLIC_NO_KEY");

  const approval = await reviewService.approveAndPublishCandidate(
    verifiedCandidate.id,
    "internal-reviewer-1",
    "Verified official OpenAPI spec and public access"
  );
  assert.equal(approval.reviewStatus, "APPROVED");
  assert.ok(approval.publishedCatalogEntryId);

  const publishedEntry = db._store.apiCatalogEntries.find(
    (e) => e.id === approval.publishedCatalogEntryId
  );
  assert.ok(publishedEntry);
  assert.equal(publishedEntry.discoveryCandidateId, verifiedCandidate.id);
  assert.equal(
    publishedEntry.openApiUrl,
    "https://api.sunrise-sunset.org/openapi.json"
  );

  // Prevent double publication of same candidate
  await assert.rejects(
    () =>
      reviewService.approveAndPublishCandidate(
        verifiedCandidate.id,
        "internal-reviewer-1"
      ),
    (err: { code?: string }) => err.code === "CANDIDATE_ALREADY_PUBLISHED"
  );

  // 5. Public APIs GitHub Markdown ingestion keeps third-party-only candidate unverified/PARTIAL and rejects homepage-only 200 as VERIFIED
  const run2 = await engine.runDiscoveryForSource({
    sourceSlug: "public-apis-github",
    rawPayloadOverride: SAMPLE_PUBLIC_APIS_MD,
    verifyImmediately: false,
  });
  assert.equal(run2.status, "COMPLETED");
  assert.equal(run2.discoveredCount, 1);

  const noaaId = run2.candidateIds[0]!;
  // Reject unverified candidate publication
  await assert.rejects(
    () => reviewService.approveAndPublishCandidate(noaaId, "internal-reviewer-1"),
    (err: { code?: string }) => err.code === "CANDIDATE_NOT_VERIFIED"
  );

  // Homepage-only unreachable docs / unknown pricing keeps accessType UNKNOWN
  const noaaVerify = await verifier.verifyCandidate(noaaId, {
    safeFetchOptions: {
      dnsLookup: mockPublicDns,
      fetchImpl: async () =>
        new Response("<html>Welcome</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    },
  });
  assert.notEqual(noaaVerify.verificationStatus, "VERIFIED");
  assert.equal(noaaVerify.accessType, "UNKNOWN");

  // Candidate rejection workflow
  const rejected = await reviewService.rejectCandidate(
    noaaId,
    "internal-reviewer-1",
    "Insufficient official OpenAPI specification"
  );
  assert.equal(rejected.reviewStatus, "REJECTED");

  // 6. Stale verification detection (>30 days)
  const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
  await db.discoveredCandidate.update({
    where: { id: verifiedCandidate.id },
    data: { lastVerifiedAt: oldDate },
  });
  const staleStatus = await verifier.evaluateStaleness(verifiedCandidate.id, 30);
  assert.equal(staleStatus, "STALE");

  // 7. Conflicting RUNNING job lock on same source returns 409
  const activeSource = await db.discoverySource.findUnique({
    where: { slug: "public-apis-github" },
  });
  assert.ok(activeSource);
  await db.discoveryRun.create({
    data: { sourceId: activeSource.id, status: "RUNNING" },
  });
  await assert.rejects(
    () => engine.runDiscoveryForSource({ sourceSlug: "public-apis-github" }),
    (err: { code?: string }) => err.code === "DISCOVERY_RUN_CONFLICT"
  );

  // 8. Verify public HTTP discovery endpoints and verify no public write admin endpoints exist
  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
  });
  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const base = `http://127.0.0.1:${addr.port}/api/v1`;

    const statusRes = await fetch(`${base}/discovery/status`);
    assert.equal(statusRes.status, 200);
    const statusBody = await statusRes.json();
    assert.equal(statusBody.data.catalogStats.totalApis, 16); // 15 seeded + 1 published
    assert.equal(statusBody.data.discoveryStats.enabledSources, 3);
    assert.equal(statusBody.data.discoveryStats.duplicateCandidates, 1);

    const sourcesRes = await fetch(`${base}/discovery/sources`);
    assert.equal(sourcesRes.status, 200);
    const sourcesBody = await sourcesRes.json();
    assert.equal(sourcesBody.data.items.length, 3); // 1 disabled filtered out

    // Provider comparison prioritizes PUBLIC_NO_KEY ahead of FREEMIUM/PAID
    const compareRes = await fetch(`${base}/discovery/compare?category=weather-climate`);
    assert.equal(compareRes.status, 200);
    const compareBody = await compareRes.json();
    assert.ok(compareBody.data.items.length >= 3);
    assert.equal(compareBody.data.items[0].accessType, "PUBLIC_NO_KEY");
    const paidOrFreemiumIdx = compareBody.data.items.findIndex(
      (i: { accessType: string }) => i.accessType === "FREEMIUM" || i.accessType === "PAID"
    );
    assert.ok(paidOrFreemiumIdx > 0);
    assert.ok(Array.isArray(compareBody.data.items[0].missingFields));

    // Unauthenticated candidate write endpoint must not exist
    const adminPostRes = await fetch(`${base}/discovery/candidates/approve`, {
      method: "POST",
    });
    assert.equal(adminPostRes.status, 404);
  } finally {
    server.close();
  }
});
