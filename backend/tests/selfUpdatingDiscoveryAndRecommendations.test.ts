import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  "postgresql://postgres:postgres@127.0.0.1:59999/master_api_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-at-least-32-characters-long";
process.env.REFRESH_TOKEN_SECRET =
  "test-refresh-secret-at-least-32-characters-long";
process.env.API_KEY_HMAC_SECRET = "test-hmac-secret-at-least-32-characters-long";
process.env.PASSWORD_RESET_SECRET =
  "test-reset-secret-at-least-32-characters-long";

const noopLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

function createMockDirectoryFetch() {
  const apisGuruPayload = {
    "cve.circl.lu": {
      versions: {
        "1.0.0": {
          swaggerUrl: "https://cve.circl.lu/api/swagger.json",
          info: {
            title: "CIRCL CVE Search API",
            description:
              "Cybersecurity vulnerability lookup for CVE records and CPE matches.",
            "x-apisguru-categories": ["security"],
            contact: { url: "https://cve.circl.lu/api/" },
          },
        },
      },
    },
    "huggingface.co": {
      versions: {
        "1.0.0": {
          swaggerUrl: "https://huggingface.co/openapi.json",
          info: {
            title: "Hugging Face Machine Learning Inference",
            description:
              "Machine learning inference models, embeddings, and natural language processing.",
            "x-apisguru-categories": ["machine_learning"],
            contact: { url: "https://huggingface.co/docs/api-inference" },
          },
        },
      },
    },
    "ssrf.internal.local": {
      versions: {
        "1.0.0": {
          swaggerUrl: "http://169.254.169.254/latest/meta-data",
          info: {
            title: "Unsafe Internal Cloud Metadata",
            description: "Cybersecurity internal metadata endpoint",
            "x-apisguru-categories": ["security"],
            contact: { url: "http://127.0.0.1:8080/internal" },
          },
        },
      },
    },
  };

  const publicApisMarkdown = [
    "# Public APIs",
    "### Security",
    "| API | Description | Auth | HTTPS | CORS |",
    "|---|---|---|---|---|",
    "| [Have I Been Pwned](https://haveibeenpwned.com/API/v3) | Cybersecurity breach check and password exposure intel | apiKey | Yes | Yes |",
    "| [AbuseIPDB](https://docs.abuseipdb.com/) | IP threat intelligence and cybersecurity abuse reporting | apiKey | Yes | Yes |",
    "| [NVD CVE Feed](https://nvd.nist.gov/developers/vulnerabilities) | National Vulnerability Database public CVE vulnerability feed | No | Yes | Yes |",
    "",
    "### Sports",
    "| API | Description | Auth | HTTPS | CORS |",
    "|---|---|---|---|---|",
    "| [TheSportsDB](https://www.thesportsdb.com/api.php) | Sports leagues, scores, teams, and event schedules | No | Yes | Yes |",
    "",
  ].join("\n");

  return async (input: string | URL | Request): Promise<Response> => {
    const url = String(input);
    if (url.includes("api.apis.guru/v2/list.json")) {
      return new Response(JSON.stringify(apisGuruPayload), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (url.includes("public-apis")) {
      return new Response(publicApisMarkdown, {
        status: 200,
        headers: { "content-type": "text/plain" },
      });
    }
    if (url.includes("swagger.json") || url.includes("openapi.json")) {
      return new Response(
        JSON.stringify({
          openapi: "3.0.1",
          info: { title: "Verified OpenAPI Spec", version: "1.0.0" },
          paths: { "/search": { get: { summary: "Query records" } } },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    }
    return new Response("<html><title>Official API Docs</title></html>", {
      status: 200,
      headers: { "content-type": "text/html" },
    });
  };
}

test("Empty category auto-population, deduplication, SSRF URL rejection, and coverage breakdown", async () => {
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { ensureEcosystemCategories, createCategoryCoverageService } = await import(
    "../src/modules/discovery/services/categoryCoverageService"
  );
  const { createCatalogueRefreshService } = await import(
    "../src/modules/discovery/services/catalogueRefreshService"
  );
  const { seedDiscoverySources } = await import(
    "../src/modules/discovery/sources/discoverySourceSeed"
  );
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);
  await seedDiscoverySources(db);
  await ensureEcosystemCategories(db);

  const coverageService = createCategoryCoverageService(db);
  const initialCyber = await coverageService.getCoverageBySlug("cybersecurity");
  assert.ok(initialCyber);
  assert.equal(initialCyber.totalDiscoveredApis, 0);
  assert.equal(initialCyber.needsPopulation, true);

  const mockFetch = createMockDirectoryFetch();
  const refreshService = createCatalogueRefreshService(db, {
    safeFetchOptions: {
      dnsLookup: async (host) => {
        if (host.includes("169.254") || host === "127.0.0.1") {
          return [{ address: "169.254.169.254" }];
        }
        return [{ address: "93.184.216.34" }];
      },
      fetchImpl: mockFetch,
    },
  });

  // 1. Auto-populate empty cybersecurity category
  const firstRun = await refreshService.ensureCategoryPopulated("cybersecurity", {
    minApis: 3,
    verifyUrls: true,
  });
  assert.ok(firstRun);
  assert.ok((firstRun.ingestion?.addedCount ?? 0) >= 3);
  assert.ok(firstRun.coverageAfter);
  assert.equal(
    firstRun.coverageAfter.totalDiscoveredApis,
    firstRun.ingestion!.addedCount
  );
  // NVD CVE Feed had Auth: No -> PUBLIC_NO_KEY
  assert.ok(firstRun.coverageAfter.freeNoKeyApis >= 1);

  // Confirm SSRF internal URL was NEVER ingested
  const allEntries = await db.apiCatalogEntry.findMany({});
  assert.equal(
    allEntries.some((e) => e.baseUrl.includes("169.254.169.254")),
    false
  );
  // Confirm no fake private keys were fabricated
  assert.equal(
    allEntries.some((e) =>
      (e.keyAcquisitionInstructions ?? "").includes("ma_live_")
    ),
    false
  );

  // 2. Re-running refresh does NOT insert duplicates
  const countBeforeSecond = db._store.apiCatalogEntries.length;
  const secondRun = await refreshService.refreshCategory("cybersecurity", {
    mode: "manual",
    force: true,
    verifyUrls: true,
  });
  assert.equal(secondRun.ingestion?.addedCount, 0);
  assert.ok((secondRun.ingestion?.skippedDuplicateCount ?? 0) >= 3);
  assert.equal(db._store.apiCatalogEntries.length, countBeforeSecond);
  assert.ok(db._store.providerUpdateHistories.length >= 3);
});

test("Dynamic unknown category discovery, recommendation ranking, feedback learning, and HTTP endpoints", async () => {
  const { createApp } = await import("../src/app");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { ensureEcosystemCategories } = await import(
    "../src/modules/discovery/services/categoryCoverageService"
  );
  const { seedDiscoverySources } = await import(
    "../src/modules/discovery/sources/discoverySourceSeed"
  );
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);
  await seedDiscoverySources(db);
  await ensureEcosystemCategories(db);

  const app = createApp({
    db,
    authLimiter: noopLimiter,
    discoveryLimiter: noopLimiter,
    generalLimiter: noopLimiter,
    disableRequestLog: true,
    safeFetchOptions: {
      dnsLookup: async () => [{ address: "93.184.216.34" }],
      fetchImpl: createMockDirectoryFetch(),
    },
  });

  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const base = `http://127.0.0.1:${addr.port}/api/v1`;

    // 1. Searching/recommending an unseeded topic "Sports" auto-creates & populates category
    const sportsRes = await fetch(
      `${base}/discovery/recommend?q=${encodeURIComponent("Best API for Sports")}`
    );
    assert.equal(sportsRes.status, 200);
    const sportsBody = (await sportsRes.json()) as {
      data: {
        bestMatch: {
          catalogSlug: string;
          providerName: string;
          whyRecommended: string[];
        } | null;
        autoDiscoveredCount: number;
        knowledgeBaseMeta: {
          scoringMode: string;
          trainedMlModel: boolean;
        };
      };
    };
    assert.ok(sportsBody.data.bestMatch);
    assert.equal(sportsBody.data.autoDiscoveredCount >= 1, true);
    assert.equal(sportsBody.data.knowledgeBaseMeta.trainedMlModel, false);
    assert.ok(sportsBody.data.bestMatch.whyRecommended.length >= 1);

    // 2. Non-existent gibberish topic does NOT invent fake providers or junk category
    const emptyDiscoverRes = await fetch(`${base}/categories/discover`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ topic: "zxqvnonexistent9988", limit: 4 }),
    });
    assert.equal(emptyDiscoverRes.status, 200);
    const emptyDiscoverBody = (await emptyDiscoverRes.json()) as {
      data: { categoryCreated: boolean; addedCount: number };
    };
    assert.equal(emptyDiscoverBody.data.categoryCreated, false);
    assert.equal(emptyDiscoverBody.data.addedCount, 0);

    // 3. "Best API for Data Science" ranks PUBLIC_NO_KEY / verified provider first with explanation
    const dsRecRes = await fetch(
      `${base}/discovery/recommend?q=${encodeURIComponent("Best API for Data Science")}`
    );
    assert.equal(dsRecRes.status, 200);
    const dsRecBody = (await dsRecRes.json()) as {
      data: {
        bestMatch: {
          catalogSlug: string;
          accessType: string;
          totalScore: number;
        } | null;
        alternatives: Array<{
          catalogSlug: string;
          whyRankedLower: string | null;
        }>;
      };
    };
    assert.ok(dsRecBody.data.bestMatch);
    assert.equal(dsRecBody.data.bestMatch.accessType, "PUBLIC_NO_KEY");
    assert.ok(dsRecBody.data.alternatives.length >= 1);

    // 4. Recording positive feedback persists in RecommendationFeedback and affects future metadata
    const targetSlug = dsRecBody.data.alternatives[0]!.catalogSlug;
    const fbRes = await fetch(`${base}/discovery/feedback`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        query: "Best API for Data Science",
        categorySlug: "data-science",
        catalogSlug: targetSlug,
        signalType: "HELPFUL",
        satisfactionScore: 5,
      }),
    });
    assert.equal(fbRes.status, 201);
    assert.equal(db._store.recommendationFeedbacks.length, 1);

    // 5. GET /categories/:slug?autoPopulate=true auto-populates empty cybersecurity category via API
    const cyberCatRes = await fetch(
      `${base}/categories/cybersecurity?autoPopulate=true`
    );
    assert.equal(cyberCatRes.status, 200);
    const cyberCatBody = (await cyberCatRes.json()) as {
      data: {
        slug: string;
        apiCount: number;
        coverage: { totalDiscoveredApis: number };
      };
    };
    assert.ok(cyberCatBody.data.apiCount >= 3);
    assert.equal(
      cyberCatBody.data.coverage.totalDiscoveredApis,
      cyberCatBody.data.apiCount
    );

    // 6. GET /discovery/updates exposes audit history and coverage summary
    const updatesRes = await fetch(`${base}/discovery/updates?limit=10`);
    assert.equal(updatesRes.status, 200);
    const updatesBody = (await updatesRes.json()) as {
      data: { updates: unknown[]; coverage: unknown[] };
    };
    assert.ok(updatesBody.data.updates.length >= 1);
    assert.ok(updatesBody.data.coverage.length >= 17);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});
