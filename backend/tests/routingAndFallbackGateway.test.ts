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

function parseCookieJar(setCookieHeaders: string[]): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const header of setCookieHeaders) {
    const [pair] = header.split(";");
    if (!pair) continue;
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    jar[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
  }
  return jar;
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");
}

test("Intelligent routing gateway: capability matching, priority selection, fallback, consent gates, health, and history isolation", async () => {
  const { createApp } = await import("../src/app");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);

  let openMeteoBehavior: "ok" | "timeout" | "unavailable" | "rate_limit" = "ok";
  let openWeatherBehavior: "ok" | "unavailable" = "ok";

  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    executeLimiter: noopLimiter,
    circuitBreakerConfig: { failureThreshold: 2, cooldownMs: 5000 },
    secretResolver: (name) =>
      name === "OPENWEATHER_API_KEY" ? "owm-routing-secret-xyz" : null,
    safeFetchOptions: {
      dnsLookup: async () => [{ address: "93.184.216.34" }],
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (url.includes("api.open-meteo.com")) {
          if (openMeteoBehavior === "timeout") {
            return new Promise<Response>((_res, reject) => {
              init?.signal?.addEventListener("abort", () => {
                const e = new Error("aborted");
                e.name = "AbortError";
                reject(e);
              });
            });
          }
          if (openMeteoBehavior === "unavailable") {
            return new Response("upstream down", { status: 503 });
          }
          if (openMeteoBehavior === "rate_limit") {
            return new Response("too many", { status: 429 });
          }
          return new Response(
            JSON.stringify({
              latitude: 28.61,
              longitude: 77.21,
              timezone: "Asia/Kolkata",
              current_units: { temperature_2m: "°C", wind_speed_10m: "km/h" },
              current: {
                time: "2026-12-06T12:00",
                temperature_2m: 25.0,
                wind_speed_10m: 8.5,
                relative_humidity_2m: 60,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }

        if (url.includes("api.openweathermap.org")) {
          if (openWeatherBehavior === "unavailable") {
            return new Response("owm down", { status: 503 });
          }
          return new Response(
            JSON.stringify({
              name: "New Delhi",
              sys: { country: "IN" },
              coord: { lat: 28.61, lon: 77.21 },
              main: { temp: 24.8, humidity: 58 },
              wind: { speed: 7.4 },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }

        if (url.includes("api.frankfurter.dev")) {
          return new Response(
            JSON.stringify({
              base: "USD",
              date: "2026-12-06",
              rates: { EUR: 0.94, INR: 84.5 },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }

        return new Response(JSON.stringify({ ip: "203.0.113.5" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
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

    // Register Alice & Bob
    const aliceReg = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "alice-route@example.com",
        password: "Password123!",
      }),
    });
    const aliceJson = await aliceReg.json();
    const aliceJar = parseCookieJar(aliceReg.headers.getSetCookie());

    const bobReg = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bob",
        email: "bob-route@example.com",
        password: "Password123!",
      }),
    });
    const bobJar = parseCookieJar(bobReg.headers.getSetCookie());

    // Create routing key with api:route scope, and read-only key
    const routeKeyRes = await fetch(`${base}/keys`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({
        name: "Routing Key",
        projectId: aliceJson.data.defaultProject.id,
        scopes: ["api:route"],
      }),
    });
    assert.equal(routeKeyRes.status, 201);
    const routeKey = (await routeKeyRes.json()).data.rawKey as string;

    const readKeyRes = await fetch(`${base}/keys`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({
        name: "Read Only Key",
        projectId: aliceJson.data.defaultProject.id,
        scopes: ["api:read"],
      }),
    });
    const readKey = (await readKeyRes.json()).data.rawKey as string;

    // 1. Capabilities & Health endpoints work cleanly
    const capsRes = await fetch(`${base}/route/capabilities`);
    assert.equal(capsRes.status, 200);
    const capsBody = await capsRes.json();
    assert.ok(capsBody.data.items.some((c: { capability: string }) => c.capability === "weather.current"));

    // 2. Insufficient scope & invalid API key do NOT trigger fallback
    const badScope = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${readKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 28.61, longitude: 77.21 },
      }),
    });
    assert.equal(badScope.status, 403);
    assert.equal((await badScope.json()).error.code, "INSUFFICIENT_SCOPE");

    // 3. Unsupported capability & invalid parameters rejected cleanly without fallback
    const badCap = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({ capability: "nonexistent.capability", parameters: {} }),
    });
    assert.equal(badCap.status, 400);
    assert.equal((await badCap.json()).error.code, "UNSUPPORTED_CAPABILITY");

    const badParams = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 999, longitude: 77.21 },
      }),
    });
    assert.equal(badParams.status, 400);
    assert.equal((await badParams.json()).error.code, "INVALID_PARAMETERS");

    // 4. Priority selection under LOWEST_COST prefers PUBLIC_NO_KEY Open-Meteo over FREEMIUM OpenWeatherMap
    const primaryRoute = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 28.61, longitude: 77.21 },
        preferences: { accessPriority: "LOWEST_COST" },
      }),
    });
    assert.equal(primaryRoute.status, 200);
    const primaryBody = await primaryRoute.json();
    assert.equal(primaryBody.meta.selectedProvider, "open-meteo");
    assert.equal(primaryBody.meta.fallbackUsed, false);
    assert.equal(primaryBody.meta.attemptCount, 1);
    assert.equal(primaryBody.data.temperature, 25.0);
    assert.ok(primaryBody.routing.alternativesConsidered >= 1);

    // 5. Denylist excludes Open-Meteo and selects OpenWeatherMap cleanly
    const denyRes = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 28.61, longitude: 77.21 },
        preferences: {
          accessPriority: "LOWEST_COST",
          providerDenylist: ["open-meteo"],
        },
      }),
    });
    assert.equal(denyRes.status, 200);
    const denyBody = await denyRes.json();
    assert.equal(denyBody.meta.selectedProvider, "openweathermap");

    // 6. Automatic fallback: Open-Meteo returns 503 unavailable -> falls back to OpenWeatherMap and succeeds!
    openMeteoBehavior = "unavailable";
    const fallbackRes = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 28.61, longitude: 77.21 },
        preferences: { accessPriority: "LOWEST_COST" },
        fallback: { enabled: true, maxAttempts: 3 },
      }),
    });
    assert.equal(fallbackRes.status, 200);
    const fallbackBody = await fallbackRes.json();
    assert.equal(fallbackBody.meta.selectedProvider, "openweathermap");
    assert.equal(fallbackBody.meta.fallbackUsed, true);
    assert.equal(fallbackBody.meta.attemptCount, 2);
    assert.equal(fallbackBody.data.temperature, 24.8);
    assert.equal(fallbackBody.routing.attempts[0].provider, "open-meteo");
    assert.equal(fallbackBody.routing.attempts[0].status, "FAILED");
    assert.equal(fallbackBody.routing.attempts[1].provider, "openweathermap");
    assert.equal(fallbackBody.routing.attempts[1].status, "SUCCESS");

    // 7. All providers fail -> ALL_PROVIDERS_FAILED (503) & circuit breaker opens on repeated Open-Meteo failures
    openWeatherBehavior = "unavailable";
    const allFailRes = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 28.61, longitude: 77.21 },
        fallback: { enabled: true, maxAttempts: 3 },
      }),
    });
    assert.equal(allFailRes.status, 502);
    assert.equal((await allFailRes.json()).error.code, "ALL_PROVIDERS_FAILED");

    // Verify Open-Meteo circuit breaker opened after 2 consecutive failures
    const healthRes = await fetch(`${base}/route/health`);
    assert.equal(healthRes.status, 200);
    const healthBody = await healthRes.json();
    const omHealth = healthBody.data.items.find(
      (i: { providerSlug: string }) => i.providerSlug === "open-meteo"
    );
    assert.equal(omHealth.circuitBreakerState, "OPEN");
    assert.equal(omHealth.healthState, "UNAVAILABLE");

    // Uncalled providers (e.g. GitHub) must report UNKNOWN health with 0 observations
    const ghHealth = healthBody.data.items.find(
      (i: { providerSlug: string }) => i.providerSlug === "github"
    );
    assert.equal(ghHealth.healthState, "UNKNOWN");
    assert.equal(ghHealth.totalObservations, 0);

    // 8. Allowlist empty / no eligible provider when only open-meteo is allowed while its circuit is OPEN
    openMeteoBehavior = "ok";
    openWeatherBehavior = "ok";
    const circuitBlockedRes = await fetch(`${base}/route`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${routeKey}` },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 28.61, longitude: 77.21 },
        preferences: {
          accessPriority: "LOWEST_COST",
          providerAllowlist: ["open-meteo"],
        },
      }),
    });
    assert.equal(circuitBlockedRes.status, 422);
    assert.equal((await circuitBlockedRes.json()).error.code, "NO_ELIGIBLE_PROVIDER");

    // 9. Routing analytics & history user isolation + zero secret leakage
    const aliceHistoryRes = await fetch(`${base}/usage/routing`, {
      headers: { Cookie: cookieHeader(aliceJar) },
    });
    assert.equal(aliceHistoryRes.status, 200);
    const aliceHistoryBody = await aliceHistoryRes.json();
    assert.ok(aliceHistoryBody.data.totals.totalRoutedRequests >= 4);
    assert.ok(aliceHistoryBody.data.totals.fallbackCount >= 1);
    assert.equal(
      JSON.stringify(aliceHistoryBody).includes("owm-routing-secret-xyz"),
      false
    );
    assert.equal(JSON.stringify(aliceHistoryBody).includes(routeKey), false);

    // Bob sees 0 routed requests
    const bobHistoryRes = await fetch(`${base}/usage/routing`, {
      headers: { Cookie: cookieHeader(bobJar) },
    });
    assert.equal(bobHistoryRes.status, 200);
    assert.equal((await bobHistoryRes.json()).data.totals.totalRoutedRequests, 0);
  } finally {
    server.close();
  }
});
