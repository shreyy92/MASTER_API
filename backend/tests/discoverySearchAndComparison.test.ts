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

const MOCK_APIS_GURU = JSON.stringify({
  "7timer.info:astro": {
    preferred: "1.0",
    versions: {
      "1.0": {
        swaggerUrl: "https://www.7timer.info/openapi.json",
        link: "https://www.7timer.info/doc.php",
        info: {
          title: "7Timer Forecast API",
          description: "Astronomical and numerical weather forecast endpoints",
          "x-providerName": "7Timer",
          "x-apisguru-categories": ["weather"],
          contact: { url: "https://www.7timer.info" },
        },
      },
    },
  },
});

test("Intelligent multi-source discovery search, synonyms, 22-field comparison, partial results, caching, and LAN CORS", async () => {
  const { createApp, isAllowedCorsOrigin } = await import("../src/app");
  const { env } = await import("../src/config/env");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { seedDiscoverySources } = await import(
    "../src/modules/discovery/sources/discoverySourceSeed"
  );
  const { clearExternalDiscoveryCache } = await import(
    "../src/modules/discovery/services/discoverySearchService"
  );
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  // 1. CORS policy check for local LAN / loopback origins vs arbitrary untrusted origins
  assert.equal(isAllowedCorsOrigin("http://localhost:3000"), true);
  assert.equal(isAllowedCorsOrigin("http://127.0.0.1:3000"), true);
  if (env.allowLocalLanCors) {
    assert.equal(isAllowedCorsOrigin("http://192.168.56.1:3000"), true);
  }
  assert.equal(isAllowedCorsOrigin("https://evil.attacker.example"), false);

  clearExternalDiscoveryCache();
  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);
  await seedDiscoverySources(db);

  let publicApisCallCount = 0;
  let apisGuruCallCount = 0;
  let simulatePublicApisFailure = false;

  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    executeLimiter: noopLimiter,
    discoveryLimiter: noopLimiter,
    generalLimiter: noopLimiter,
    disableRequestLog: true,
    safeFetchOptions: {
      dnsLookup: async () => [{ address: "93.184.216.34", family: 4 }],
      fetchImpl: async (url) => {
        const target = typeof url === "string" ? url : url.toString();
        if (target.includes("apis.guru")) {
          apisGuruCallCount += 1;
          return new Response(MOCK_APIS_GURU, {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        if (target.includes("raw.githubusercontent.com")) {
          publicApisCallCount += 1;
          if (simulatePublicApisFailure) {
            throw new Error("Upstream GitHub directory timeout");
          }
          return new Response(
            "### Weather\n| API | Description | Auth | HTTPS | CORS |\n|---|---|---|---|---|\n| [OpenMeteo External](https://example.org/weather) | Directory weather listing | apiKey | Yes | Yes |\n### Messaging\n| API | Description | Auth | HTTPS | CORS |\n|---|---|---|---|---|\n| [WhatsApp Cloud Stub](https://developers.facebook.com/docs/whatsapp) | Official WhatsApp business messaging | OAuth | Yes | Unknown |\n",
            { status: 200, headers: { "content-type": "text/plain" } }
          );
        }
        return new Response("Not Found", { status: 404 });
      },
    },
  });

  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const base = `http://127.0.0.1:${addr.port}/api/v1`;

    // 2. Topic search: "Weather API" merges verified catalogue + external directories cleanly
    const weatherRes = await fetch(`${base}/discovery/search?q=Weather%20API&limit=20`);
    assert.equal(weatherRes.status, 200);
    const weatherBody = await weatherRes.json();
    assert.equal(weatherBody.success, true);
    assert.equal(weatherBody.data.partialResults, false);

    const items = weatherBody.data.items as Array<Record<string, unknown>>;
    assert.ok(items.some((i) => i.providerSlug === "open-meteo" && i.isVerifiedCatalog === true));
    assert.ok(items.some((i) => i.providerSlug === "openweathermap" && i.isVerifiedCatalog === true));
    assert.ok(items.some((i) => i.providerSlug === "nws-weather" && i.isVerifiedCatalog === true));

    // Verified FREE / PUBLIC_NO_KEY entries come ahead of UNVERIFIED external candidates
    const openMeteoIdx = items.findIndex((i) => i.providerSlug === "open-meteo");
    const extIdx = items.findIndex((i) => i.sourceKind === "EXTERNAL_DIRECTORY_CANDIDATE");
    assert.ok(openMeteoIdx >= 0);
    assert.ok(extIdx > openMeteoIdx);

    // Check 22-field comparison structure + official credential guide on OpenWeather
    const openWeather = items.find((i) => i.providerSlug === "openweathermap");
    assert.ok(openWeather);
    assert.ok(typeof openWeather.officialSignupUrl === "string" && (openWeather.officialSignupUrl as string).includes("openweathermap"));
    assert.ok(typeof openWeather.keyAcquisitionInstructions === "string");
    assert.ok(typeof openWeather.pricingUnit === "string");
    assert.ok(typeof openWeather.paidPlans === "string");

    // External unverified candidates explicitly mark verificationStatus = UNVERIFIED & executableInGateway = false
    const extItem = items.find((i) => i.sourceKind === "EXTERNAL_DIRECTORY_CANDIDATE");
    assert.ok(extItem);
    assert.equal(extItem.isVerifiedCatalog, false);
    assert.equal(extItem.executableInGateway, false);
    assert.equal(extItem.verificationStatus, "UNVERIFIED");

    // 3. Synonym matching: "llm embeddings" matches AI providers, "Payment API" matches Stripe
    const aiRes = await fetch(`${base}/discovery/search?q=llm%20embeddings&includeExternal=false`);
    assert.equal(aiRes.status, 200);
    const aiBody = await aiRes.json();
    assert.ok(aiBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "openai"));

    const payRes = await fetch(`${base}/discovery/search?q=Payment%20API&includeExternal=false`);
    assert.equal(payRes.status, 200);
    const payBody = await payRes.json();
    assert.ok(payBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "stripe"));
    assert.ok(payBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "paypal"));

    // 3b. All required user topics + natural language prompts + endpointUrl & accessGroup checks
    const [dsRes, mlRes, geoRes, newsRes, nlWeatherRes] = await Promise.all([
      fetch(`${base}/discovery/search?q=Data%20Science%20APIs&includeExternal=false`),
      fetch(`${base}/discovery/search?q=Machine%20Learning%20API&includeExternal=false`),
      fetch(`${base}/discovery/search?q=Geolocation%20API&includeExternal=false`),
      fetch(`${base}/discovery/search?q=News%20API&includeExternal=false`),
      fetch(`${base}/discovery/search?q=${encodeURIComponent("Find a free weather API.")}&includeExternal=false`),
    ]);
    assert.equal(dsRes.status, 200);
    assert.equal(mlRes.status, 200);
    assert.equal(geoRes.status, 200);
    assert.equal(newsRes.status, 200);
    assert.equal(nlWeatherRes.status, 200);

    const dsBody = await dsRes.json();
    const mlBody = await mlRes.json();
    const geoBody = await geoRes.json();
    const newsBody = await newsRes.json();
    const nlWeatherBody = await nlWeatherRes.json();

    assert.ok(dsBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "openml"));
    assert.ok(dsBody.data.items.some((i: { accessGroup: string; endpointUrl: string | null }) => i.accessGroup === "FREE_NO_KEY" && typeof i.endpointUrl === "string"));
    assert.ok(mlBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "hugging-face" || i.providerSlug === "openml"));
    assert.ok(geoBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "osm-nominatim" || i.providerSlug === "mapbox"));
    assert.ok(newsBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "newsapi" || i.providerSlug === "spaceflight-news-api"));
    assert.ok(nlWeatherBody.data.items.some((i: { providerSlug: string }) => i.providerSlug === "open-meteo"));

    // 4. Caching prevents repeat external fetches within TTL
    const callsBeforeRepeat = apisGuruCallCount;
    const whatsappRes = await fetch(`${base}/discovery/search?q=WhatsApp`);
    assert.equal(whatsappRes.status, 200);
    const whatsappBody = await whatsappRes.json();
    assert.equal(apisGuruCallCount, callsBeforeRepeat);
    assert.ok(
      whatsappBody.data.sources.some((s: { status: string }) => s.status === "cached")
    );
    assert.ok(
      whatsappBody.data.items.some((i: { apiName: string }) =>
        i.apiName.toLowerCase().includes("whatsapp")
      )
    );

    // 5. Filter: noKeyOnly=true only returns accessType === PUBLIC_NO_KEY
    const noKeyRes = await fetch(`${base}/discovery/search?q=Weather&noKeyOnly=true&includeExternal=false`);
    assert.equal(noKeyRes.status, 200);
    const noKeyBody = await noKeyRes.json();
    assert.ok(noKeyBody.data.items.length >= 1);
    assert.ok(
      noKeyBody.data.items.every(
        (i: { accessType: string }) => i.accessType === "PUBLIC_NO_KEY"
      )
    );

    // 6. Unknown query returns empty array cleanly (200 OK)
    const unknownRes = await fetch(`${base}/discovery/search?q=quantum-unicorns-xyz-999&includeExternal=false`);
    assert.equal(unknownRes.status, 200);
    const unknownBody = await unknownRes.json();
    assert.deepEqual(unknownBody.data.items, []);

    // 7. Partial results degradation when an uncached external directory fails
    clearExternalDiscoveryCache();
    simulatePublicApisFailure = true;
    const degradedRes = await fetch(`${base}/discovery/search?q=Weather`);
    assert.equal(degradedRes.status, 200);
    const degradedBody = await degradedRes.json();
    assert.equal(degradedBody.data.partialResults, true);
    assert.ok(degradedBody.data.items.length >= 3);
    assert.ok(publicApisCallCount >= 1);

    // 8. Suggested & recent searches endpoint + dynamic categories endpoint
    const [searchesRes, catsRes] = await Promise.all([
      fetch(`${base}/discovery/searches`),
      fetch(`${base}/discovery/categories`),
    ]);
    assert.equal(searchesRes.status, 200);
    assert.equal(catsRes.status, 200);
    const searchesBody = await searchesRes.json();
    const catsBody = await catsRes.json();
    assert.ok(searchesBody.data.suggestedTopics.includes("Weather API"));
    assert.ok(searchesBody.data.recentSearches.length >= 1);
    assert.ok(catsBody.data.items.some((c: { slug: string }) => c.slug === "payments-billing"));

    // 9. CORS preflight / actual request from LAN origin allowed vs untrusted blocked
    const lanRes = await fetch(`${base}/health/live`, {
      headers: { Origin: "http://192.168.56.1:3000" },
    });
    assert.equal(lanRes.status, 200);
    assert.equal(
      lanRes.headers.get("access-control-allow-origin"),
      "http://192.168.56.1:3000"
    );

    const badOriginRes = await fetch(`${base}/health/live`, {
      headers: { Origin: "https://untrusted.attacker.test" },
    });
    assert.equal(badOriginRes.status, 403);
  } finally {
    clearExternalDiscoveryCache();
    server.close();
  }
});
