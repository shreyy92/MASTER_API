import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";

test("Frontend apiClient attaches CSRF token, parses standardized errors, and sends credentials", async () => {
  const captured = [];

  const server = http.createServer((req, res) => {
    captured.push({
      method: req.method ?? "",
      url: req.url ?? "",
      csrf: req.headers["x-csrf-token"],
    });

    res.setHeader("Content-Type", "application/json");
    if (req.url === "/api/v1/ok") {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          success: true,
          data: { status: "ok" },
          message: "Success",
        })
      );
      return;
    }

    res.statusCode = 403;
    res.end(
      JSON.stringify({
        success: false,
        error: { code: "FORBIDDEN", message: "Forbidden action" },
      })
    );
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");

  process.env.NEXT_PUBLIC_API_BASE_URL = `http://127.0.0.1:${addr.port}/api/v1`;
  // Simulate browser cookie global for CSRF extraction
  globalThis.document = {
    cookie: "ma_csrf_token=csrf-test-token-123",
  };

  try {
    const { apiRequest, ApiClientError } = await import("../src/lib/apiClient.ts");

    const okData = await apiRequest("/ok", {
      method: "POST",
      body: { ping: true },
    });
    assert.deepEqual(okData, { status: "ok" });
    assert.equal(captured[0].csrf, "csrf-test-token-123");

    await assert.rejects(
      () => apiRequest("/forbidden", { method: "GET" }),
      (err) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 403);
        assert.equal(err.code, "FORBIDDEN");
        return true;
      }
    );
  } finally {
    delete globalThis.document;
    server.close();
  }
});

test("Frontend backendApiService formats Step 5 catalogue, category, and provider URLs", async () => {
  const requestedUrls = [];

  const server = http.createServer((req, res) => {
    requestedUrls.push(req.url ?? "");
    res.setHeader("Content-Type", "application/json");
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        success: true,
        data: req.url?.includes("/categories/weather-climate")
          ? { id: "cat_1", name: "Weather & Climate", slug: "weather-climate" }
          : {
              items: [],
              pagination: { page: 1, limit: 24, total: 0, totalPages: 0 },
            },
      })
    );
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  process.env.NEXT_PUBLIC_API_BASE_URL = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    const svc = await import("../src/services/backendApiService.ts");

    await svc.fetchApiCategories({ page: 1, limit: 20, search: "weather" });
    await svc.fetchCategoryBySlug("weather-climate");
    await svc.fetchCategoryApis("weather-climate", { accessType: "PUBLIC_NO_KEY" });
    await svc.fetchApiProviders({ category: "weather-climate", accessType: "PUBLIC_NO_KEY", page: 2, limit: 10 });
    await svc.fetchProviderBySlug("open-meteo");
    await svc.fetchProviderApis("open-meteo", { sortBy: "name", sortOrder: "asc" });
    await svc.fetchCatalogEntries({ search: "forecast", authenticationType: "NONE", page: 1, limit: 24 });
    await svc.searchCatalogEntries({ search: "currency" });
    await svc.fetchCatalogEntryBySlug("open-meteo-weather-forecast");

    assert.ok(requestedUrls[0].startsWith("/api/v1/categories?"));
    assert.ok(requestedUrls[0].includes("search=weather"));
    assert.equal(requestedUrls[1], "/api/v1/categories/weather-climate");
    assert.ok(requestedUrls[2].startsWith("/api/v1/categories/weather-climate/apis?"));
    assert.ok(requestedUrls[2].includes("accessType=PUBLIC_NO_KEY"));
    assert.ok(requestedUrls[3].includes("category=weather-climate"));
    assert.equal(requestedUrls[4], "/api/v1/providers/open-meteo");
    assert.ok(requestedUrls[5].startsWith("/api/v1/providers/open-meteo/apis?"));
    assert.ok(requestedUrls[6].startsWith("/api/v1/catalog?"));
    assert.ok(requestedUrls[7].startsWith("/api/v1/catalog/search?search=currency"));
    assert.equal(requestedUrls[8], "/api/v1/catalog/open-meteo-weather-forecast");

    await svc.fetchDiscoveryStatus();
    await svc.fetchDiscoverySources();
    await svc.compareCatalogProviders({
      search: "weather",
      category: "weather-climate",
      limit: 8,
    });

    assert.equal(requestedUrls[9], "/api/v1/discovery/status");
    assert.equal(requestedUrls[10], "/api/v1/discovery/sources");
    assert.ok(requestedUrls[11].startsWith("/api/v1/discovery/compare?"));
    assert.ok(requestedUrls[11].includes("category=weather-climate"));
    assert.ok(requestedUrls[11].includes("search=weather"));

    await svc.fetchExecutableCatalog();
    await svc.fetchUsageSummary({ projectId: "prj_1", limit: 50 });
    await svc.fetchRoutingCapabilities();
    await svc.fetchProviderHealth();
    await svc.fetchRoutingAnalytics({ projectId: "prj_1", limit: 50 });

    assert.equal(requestedUrls[12], "/api/v1/execute/catalog");
    assert.ok(requestedUrls[13].startsWith("/api/v1/usage/summary?"));
    assert.ok(requestedUrls[13].includes("projectId=prj_1"));
    assert.equal(requestedUrls[14], "/api/v1/route/capabilities");
    assert.equal(requestedUrls[15], "/api/v1/route/health");
    assert.ok(requestedUrls[16].startsWith("/api/v1/usage/routing?"));
    assert.ok(requestedUrls[16].includes("projectId=prj_1"));
  } finally {
    server.close();
  }
});

test("Frontend executeCatalogApi sends Bearer API key and returns normalized execution envelope", async () => {
  let seenAuth = "";
  let seenPath = "";
  const server = http.createServer((req, res) => {
    seenAuth = req.headers.authorization ?? "";
    seenPath = req.url ?? "";
    res.setHeader("Content-Type", "application/json");
    if (seenPath.includes("open-meteo")) {
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          success: true,
          data: { temperature: 22.1 },
          meta: {
            requestId: "req_123",
            provider: "open-meteo",
            catalogSlug: "open-meteo-weather-forecast",
            operation: "current-weather",
            accessType: "PUBLIC_NO_KEY",
            authenticationType: "NONE",
            executedAt: "2026-12-06T12:00:00.000Z",
            durationMs: 120,
            retryCount: 0,
            cached: false,
          },
          error: null,
        })
      );
      return;
    }

    res.statusCode = 403;
    res.end(
      JSON.stringify({
        success: false,
        error: {
          code: "PAID_CONSENT_REQUIRED",
          message: "Explicit consent required",
        },
      })
    );
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  process.env.NEXT_PUBLIC_API_BASE_URL = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    const svc = await import("../src/services/backendApiService.ts");
    const { ApiClientError } = await import("../src/lib/apiClient.ts");

    const ok = await svc.executeCatalogApi(
      "open-meteo-weather-forecast",
      "ma_live_test_123456",
      {
        operation: "current-weather",
        parameters: { latitude: 10, longitude: 20 },
        consent: { allowPaidProvider: false },
      }
    );
    assert.equal(seenAuth, "Bearer ma_live_test_123456");
    assert.equal(ok.data.temperature, 22.1);
    assert.equal(ok.meta.requestId, "req_123");

    await assert.rejects(
      () =>
        svc.executeCatalogApi("paid-api", "ma_live_test_123456", {
          operation: "run",
          parameters: {},
          consent: { allowPaidProvider: false },
        }),
      (err) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 403);
        assert.equal(err.code, "PAID_CONSENT_REQUIRED");
        return true;
      }
    );
  } finally {
    server.close();
  }
});

test("Frontend routeCapabilityApi sends Bearer key and parses routing envelope and errors", async () => {
  let seenAuth = "";
  const server = http.createServer((req, res) => {
    seenAuth = req.headers.authorization ?? "";
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      res.setHeader("Content-Type", "application/json");
      if (body.includes("weather.current")) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            success: true,
            data: { temperature: 27.4 },
            meta: {
              requestId: "rte_123",
              capability: "weather.current",
              selectedProvider: "open-meteo",
              catalogSlug: "open-meteo-weather-forecast",
              operation: "current-weather",
              strategy: "LOWEST_COST",
              fallbackUsed: false,
              attemptCount: 1,
              accessType: "PUBLIC_NO_KEY",
              costClassification: "NO_COST",
              executedAt: "2026-12-06T12:00:00.000Z",
              durationMs: 95,
              cached: false,
            },
            routing: {
              reason: "Open-Meteo selected",
              alternativesConsidered: 1,
              alternatives: [],
              attempts: [],
            },
            error: null,
          })
        );
        return;
      }

      res.statusCode = 422;
      res.end(
        JSON.stringify({
          success: false,
          error: {
            code: "NO_ELIGIBLE_PROVIDER",
            message: "No compatible provider found",
          },
        })
      );
    });
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  process.env.NEXT_PUBLIC_API_BASE_URL = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    const svc = await import("../src/services/backendApiService.ts");
    const { ApiClientError } = await import("../src/lib/apiClient.ts");

    const routed = await svc.routeCapabilityApi("ma_live_route_key_1234", {
      capability: "weather.current",
      parameters: { latitude: 28.6, longitude: 77.2 },
    });
    assert.equal(seenAuth, "Bearer ma_live_route_key_1234");
    assert.equal(routed.meta.selectedProvider, "open-meteo");
    assert.equal(routed.routing.reason, "Open-Meteo selected");

    await assert.rejects(
      () =>
        svc.routeCapabilityApi("ma_live_route_key_1234", {
          capability: "unsupported.cap",
          parameters: {},
        }),
      (err) => {
        assert.ok(err instanceof ApiClientError);
        assert.equal(err.status, 422);
        assert.equal(err.code, "NO_ELIGIBLE_PROVIDER");
        return true;
      }
    );
  } finally {
    server.close();
  }
});

test("Frontend getApiBaseUrl aligns loopback API host to local LAN browser hostname and search/unified URLs format cleanly", async () => {
  const { getApiBaseUrl } = await import("../src/lib/apiClient.ts");
  const prevWindow = globalThis.window;
  process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:4000/api/v1";

  try {
    globalThis.window = {
      location: {
        hostname: "192.168.56.1",
        protocol: "http:",
      },
    };
    assert.equal(getApiBaseUrl(), "http://192.168.56.1:4000/api/v1");

    globalThis.window = {
      location: {
        hostname: "127.0.0.1",
        protocol: "http:",
      },
    };
    assert.equal(getApiBaseUrl(), "http://127.0.0.1:4000/api/v1");
  } finally {
    globalThis.window = prevWindow;
  }

  const seenUrls = [];
  const server = http.createServer((req, res) => {
    seenUrls.push(req.url ?? "");
    res.setHeader("Content-Type", "application/json");
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        success: true,
        data: {
          query: "Weather API",
          items: [],
          pagination: { page: 1, limit: 12, total: 0, totalPages: 0 },
          sources: [],
          partialResults: false,
        },
        message: "OK",
      })
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr === "object");
  process.env.NEXT_PUBLIC_API_BASE_URL = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    const svc = await import("../src/services/backendApiService.ts");
    await svc.searchDiscoveryApis({
      q: "Weather API",
      noKeyOnly: true,
      includeExternal: false,
    });
    assert.ok(seenUrls[0]?.startsWith("/api/v1/discovery/search?"));
    assert.ok(seenUrls[0]?.includes("q=Weather+API"));
    assert.ok(seenUrls[0]?.includes("noKeyOnly=true"));
  } finally {
    server.close();
  }
});
