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

function extractCookies(setCookies: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const header of setCookies) {
    const pair = header.split(";")[0];
    if (!pair) continue;
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    out[pair.slice(0, idx)] = decodeURIComponent(pair.slice(idx + 1));
  }
  return out;
}

function formatCookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");
}

test("Encrypted provider credential store, project isolation, Unified API CRUD, fallback, circuit breaker, and paid consent", async () => {
  const { encryptProviderSecret, decryptProviderSecret } = await import(
    "../src/modules/credentials/credentialCrypto"
  );
  const { createApp } = await import("../src/app");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  // 1. Direct AES-256-GCM encryption & decryption check
  const sampleSecret = "owm_test_secret_abc123456789";
  const sealed = encryptProviderSecret(sampleSecret);
  assert.notEqual(sealed.encryptedSecret, sampleSecret);
  assert.ok(!sealed.maskedHint.includes("abc123456789"));
  assert.equal(decryptProviderSecret(sealed), sampleSecret);

  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);

  // Add an unverified candidate catalogue entry to prove unverified bundling is blocked
  const devCat = db._store.apiCategories.find((c) => c.slug === "developer-tools")!;
  const unverifiedProv = await db.apiProvider.upsert({
    where: { slug: "unverified-test-api" },
    update: {},
    create: {
      name: "Unverified Test API",
      slug: "unverified-test-api",
      baseUrl: "https://unverified.example.com",
      verificationStatus: "UNVERIFIED",
      status: "ACTIVE",
    },
  });
  await db.apiCatalogEntry.create({
    data: {
      name: "Unverified Entry",
      slug: "unverified-entry",
      providerId: unverifiedProv.id,
      categoryId: devCat.id,
      baseUrl: "https://unverified.example.com",
      verificationStatus: "UNVERIFIED",
      status: "ACTIVE",
    },
  });

  let nwsFailMode = true;
  let openMeteoFailMode = false;
  let observedOpenWeatherQuery = "";

  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    executeLimiter: noopLimiter,
    discoveryLimiter: noopLimiter,
    generalLimiter: noopLimiter,
    disableRequestLog: true,
    circuitBreakerConfig: {
      failureThreshold: 2,
      cooldownMs: 60_000,
    },
    safeFetchOptions: {
      dnsLookup: async () => [{ address: "93.184.216.34", family: 4 }],
      fetchImpl: async (url) => {
        const target = typeof url === "string" ? url : url.toString();
        if (target.includes("api.weather.gov")) {
          if (nwsFailMode) {
            return new Response(JSON.stringify({ detail: "upstream 503" }), {
              status: 503,
              headers: { "content-type": "application/json" },
            });
          }
          if (target.includes("/points/")) {
            return new Response(
              JSON.stringify({
                properties: {
                  forecast: "https://api.weather.gov/gridpoints/OKX/33,37/forecast",
                },
              }),
              { status: 200, headers: { "content-type": "application/json" } }
            );
          }
          return new Response(
            JSON.stringify({
              properties: {
                periods: [
                  {
                    temperature: 72,
                    temperatureUnit: "F",
                    windSpeed: "8 mph",
                    windDirection: "NW",
                    shortForecast: "Mostly Clear",
                  },
                ],
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }

        if (target.includes("api.open-meteo.com")) {
          if (openMeteoFailMode) {
            return new Response(JSON.stringify({ error: true }), {
              status: 502,
              headers: { "content-type": "application/json" },
            });
          }
          return new Response(
            JSON.stringify({
              latitude: 40.71,
              longitude: -74.01,
              timezone: "America/New_York",
              current: {
                temperature_2m: 21.5,
                relative_humidity_2m: 52,
                wind_speed_10m: 9.4,
                weather_code: 1,
                time: "2026-12-08T12:00",
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }

        if (target.includes("api.openweathermap.org")) {
          observedOpenWeatherQuery = target;
          return new Response(
            JSON.stringify({
              coord: { lat: 40.71, lon: -74.01 },
              name: "New York",
              sys: { country: "US" },
              main: { temp: 22.0, humidity: 50, pressure: 1015 },
              wind: { speed: 4.1 },
              weather: [{ main: "Clear", description: "clear sky" }],
            }),
            { status: 200, headers: { "content-type": "application/json" } }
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

    async function registerAndLogin(email: string, name: string) {
      const reg = await fetch(`${base}/auth/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, name, password: "Password123!" }),
      });
      assert.equal(reg.status, 201);
      const cookies = extractCookies(reg.headers.getSetCookie());
      return cookies;
    }

    const cookiesA = await registerAndLogin("alice@example.com", "Alice");
    const cookiesB = await registerAndLogin("bob@example.com", "Bob");

    async function authedJson(
      cookies: Record<string, string>,
      path: string,
      method = "GET",
      body?: unknown
    ) {
      return fetch(`${base}${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          cookie: formatCookieHeader(cookies),
          ...(method !== "GET" ? { "x-csrf-token": cookies.ma_csrf_token ?? "" } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    }

    // Create Project A (Alice) + Project A2 (Alice) + Project B (Bob)
    const pARes = await authedJson(cookiesA, "/projects", "POST", {
      name: "Alice Primary Project",
    });
    const projectA = (await pARes.json()).data;
    const pA2Res = await authedJson(cookiesA, "/projects", "POST", {
      name: "Alice Isolated Project",
    });
    const projectA2 = (await pA2Res.json()).data;

    // Mint API key for Project A
    const keyARes = await authedJson(cookiesA, "/keys", "POST", {
      name: "Alice Runtime Key",
      projectId: projectA.id,
      scopes: ["api:execute", "api:route"],
    });
    const rawKeyA = (await keyARes.json()).data.rawKey as string;

    const keyA2Res = await authedJson(cookiesA, "/keys", "POST", {
      name: "Alice Key 2",
      projectId: projectA2.id,
      scopes: ["api:execute", "api:route"],
    });
    const rawKeyA2 = (await keyA2Res.json()).data.rawKey as string;

    // 2. Store encrypted OpenWeather credential in Project A only (rotate -> overwrite cleanly)
    const saveCredRes = await authedJson(cookiesA, "/credentials", "POST", {
      projectId: projectA.id,
      providerSlug: "openweathermap",
      label: "OWM Staging Key",
      secret: "owm_first_secret_12345",
    });
    assert.equal(saveCredRes.status, 201);
    const saveCredBody = await saveCredRes.json();
    assert.equal(saveCredBody.data.credential.providerSlug, "openweathermap");
    assert.ok(!JSON.stringify(saveCredBody).includes("owm_first_secret_12345"));

    const rotateCredRes = await authedJson(cookiesA, "/credentials", "POST", {
      projectId: projectA.id,
      providerSlug: "openweathermap",
      label: "OWM Rotated Key",
      secret: "owm_rotated_secret_98765",
    });
    assert.equal(rotateCredRes.status, 201);
    const credId = (await rotateCredRes.json()).data.credential.id as string;

    // Bob cannot view, reveal, or delete Alice's credential
    const bobListRes = await authedJson(
      cookiesB,
      `/credentials?projectId=${projectA.id}`
    );
    assert.equal(bobListRes.status, 403);
    const bobRevealRes = await authedJson(
      cookiesB,
      `/credentials/${credId}/reveal`,
      "POST"
    );
    assert.equal(bobRevealRes.status, 403);
    const bobDelRes = await authedJson(
      cookiesB,
      `/credentials/${credId}`,
      "DELETE"
    );
    assert.equal(bobDelRes.status, 403);

    // Discovery search with projectId reports credentialConfigured=true without ever exposing secret
    const authDiscoveryRes = await authedJson(
      cookiesA,
      `/discovery/search?q=OpenWeatherMap&projectId=${projectA.id}&includeExternal=false`
    );
    assert.equal(authDiscoveryRes.status, 200);
    const authDiscoveryText = await authDiscoveryRes.text();
    assert.equal(authDiscoveryText.includes("owm_rotated_secret_98765"), false);
    const authDiscoveryBody = JSON.parse(authDiscoveryText);
    const owDiscoveryItem = authDiscoveryBody.data.items.find(
      (i: { providerSlug: string }) => i.providerSlug === "openweathermap"
    );
    assert.equal(owDiscoveryItem.credentialConfigured, true);
    assert.equal(owDiscoveryItem.credentialId, credId);

    // Owner Alice can explicitly reveal/copy her credential when authorized
    const aliceRevealRes = await authedJson(
      cookiesA,
      `/credentials/${credId}/reveal`,
      "POST"
    );
    assert.equal(aliceRevealRes.status, 200);
    const aliceRevealBody = await aliceRevealRes.json();
    assert.equal(aliceRevealBody.data.secret, "owm_rotated_secret_98765");

    // 3. Reject unverified candidate or unknown provider when building Unified API
    const rejectUnverifiedRes = await authedJson(cookiesA, "/unified-apis", "POST", {
      projectId: projectA.id,
      name: "Bad Bundle",
      topic: "Weather",
      providers: [{ catalogSlug: "unverified-entry" }],
      capabilities: ["weather.current"],
      routingStrategy: "BALANCED",
      fallbackEnabled: true,
      maxFallbackAttempts: 1,
      allowPaidProviders: false,
      allowPotentialOverage: false,
    });
    assert.equal(rejectUnverifiedRes.status, 403);
    assert.equal(
      (await rejectUnverifiedRes.json()).error.code,
      "PROVIDER_NOT_VERIFIED"
    );

    // 4. Preview Unified Builder with NWS + Open-Meteo + OpenWeather
    const previewRes = await authedJson(
      cookiesA,
      `/unified-apis/preview?projectId=${projectA.id}&catalogSlugs=nws-weather-forecasts,open-meteo-weather-forecast,openweathermap-current-weather`
    );
    assert.equal(previewRes.status, 200);
    const previewBody = await previewRes.json();
    const owPreview = previewBody.data.providers.find(
      (p: { providerSlug: string }) => p.providerSlug === "openweathermap"
    );
    assert.equal(owPreview.credentialsConfigured, true);
    assert.equal(owPreview.executableInGateway, true);

    // 5. Create Unified Weather API with strict priority USER_PREFERRED:
    //    #1 open-meteo-weather-forecast -> #2 openweathermap-current-weather
    const createUniRes = await authedJson(cookiesA, "/unified-apis", "POST", {
      projectId: projectA.id,
      name: "Unified Weather Engine",
      topic: "Weather API",
      slug: "weather",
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
    });
    assert.equal(createUniRes.status, 201);
    const createdUni = (await createUniRes.json()).data.unifiedApi;
    assert.equal(createdUni.slug, "weather");
    assert.equal(createdUni.endpoints[0].endpointPath, "/api/v1/unified/weather/current");

    // 6. Runtime execution tests automatic fallback: Open-Meteo fails (502) -> falls back to OpenWeatherMap!
    openMeteoFailMode = true;
    const runtimeRes = await fetch(`${base}/unified/weather/weather.current`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({
        parameters: { latitude: 40.71, longitude: -74.01 },
      }),
    });
    assert.equal(runtimeRes.status, 200);
    const runtimeBody = await runtimeRes.json();
    assert.equal(runtimeBody.meta.selectedProvider, "openweathermap");
    assert.equal(runtimeBody.meta.fallbackUsed, true);
    assert.equal(runtimeBody.meta.attemptCount, 2);
    assert.equal(runtimeBody.unifiedApi.slug, "weather");
    assert.ok(observedOpenWeatherQuery.includes("appid=owm_rotated_secret_98765"));

    // Project A2 cannot invoke Project A's unified endpoint (project isolation)
    const crossProjRes = await fetch(`${base}/unified/weather/weather.current`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA2}`,
      },
      body: JSON.stringify({
        parameters: { latitude: 40.71, longitude: -74.01 },
      }),
    });
    assert.equal(crossProjRes.status, 404);

    // 7. Project-scoped credential resolution actually injects Alice's rotated OpenWeather key!
    const owUniRes = await authedJson(cookiesA, "/unified-apis", "POST", {
      projectId: projectA.id,
      name: "OWM Direct Unified",
      topic: "OWM Weather",
      slug: "owm-weather",
      providers: [{ catalogSlug: "openweathermap-current-weather", priorityOrder: 0 }],
      capabilities: ["weather.current"],
      routingStrategy: "BALANCED",
      fallbackEnabled: false,
      maxFallbackAttempts: 1,
      allowPaidProviders: false,
      allowPotentialOverage: false,
    });
    assert.equal(owUniRes.status, 201);

    const owExecRes = await fetch(`${base}/unified/owm-weather/weather.current`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({
        parameters: { latitude: 40.71, longitude: -74.01 },
      }),
    });
    assert.equal(owExecRes.status, 200);
    assert.ok(observedOpenWeatherQuery.includes("appid=owm_rotated_secret_98765"));

    // 8. Paid consent enforcement in Unified API (PAID provider blocked when allowPaidProviders: false)
    const owEntry = db._store.apiCatalogEntries.find(
      (e) => e.slug === "openweathermap-current-weather"
    )!;
    const origAccess = owEntry.accessType;
    owEntry.accessType = "PAID";
    try {
      const paidBlockedRes = await fetch(`${base}/unified/owm-weather/weather.current`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${rawKeyA}`,
        },
        body: JSON.stringify({
          parameters: { latitude: 40.71, longitude: -74.01 },
          consent: { allowPaidProvider: true },
        }),
      });
      assert.ok(
        paidBlockedRes.status === 403 || paidBlockedRes.status === 422,
        `Expected paid provider to be blocked when config.allowPaidProviders=false, got ${paidBlockedRes.status}`
      );
    } finally {
      owEntry.accessType = origAccess;
    }

    // 9. Disable Unified API -> 403 UNIFIED_API_DISABLED -> Delete -> 404
    const disableRes = await authedJson(
      cookiesA,
      `/unified-apis/${createdUni.id}`,
      "PATCH",
      { status: "DISABLED" }
    );
    assert.equal(disableRes.status, 200);
    const disabledExecRes = await fetch(`${base}/unified/weather/weather.current`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({
        parameters: { latitude: 40.71, longitude: -74.01 },
      }),
    });
    assert.equal(disabledExecRes.status, 403);
    assert.equal((await disabledExecRes.json()).error.code, "UNIFIED_API_DISABLED");

    // 10. Repeated Open-Meteo failures trip its circuit breaker
    openMeteoFailMode = true;
    await authedJson(cookiesA, `/unified-apis/${createdUni.id}`, "PATCH", {
      status: "ACTIVE",
    });
    await fetch(`${base}/unified/weather/weather.current`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({ parameters: { latitude: 40.71, longitude: -74.01 } }),
    });
    await fetch(`${base}/unified/weather/weather.current`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${rawKeyA}`,
      },
      body: JSON.stringify({ parameters: { latitude: 40.71, longitude: -74.01 } }),
    });
    const openMeteoProv = db._store.apiProviders.find((p) => p.slug === "open-meteo")!;
    const cb = db._store.providerCircuitBreakers.find(
      (b) => b.providerId === openMeteoProv.id
    );
    assert.ok(cb && cb.state === "OPEN");

    // Delete credential & unified API cleanly
    const delCredRes = await authedJson(cookiesA, `/credentials/${credId}`, "DELETE");
    assert.equal(delCredRes.status, 200);
    const delUniRes = await authedJson(
      cookiesA,
      `/unified-apis/${createdUni.id}`,
      "DELETE"
    );
    assert.equal(delUniRes.status, 200);
  } finally {
    server.close();
  }
});
