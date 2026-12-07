import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

process.env.NODE_ENV = "test";
process.env.CORS_ORIGIN = "http://localhost:3000";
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

test("Production hardening: env validation, secret redaction in logs, liveness/readiness, CORS, CSRF, RBAC, rate limits, SSRF, fallback, and graceful shutdown", async (t) => {
  const { parseBackendEnv } = await import("../src/config/env");
  const { formatStructuredLog, redactSensitive } = await import(
    "../src/utils/logger"
  );
  const { createApp } = await import("../src/app");
  const { createConfigurableRateLimiter } = await import(
    "../src/middleware/rateLimiter"
  );
  const { createGracefulShutdownHandler } = await import("../src/server");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");
  const { assertDestinationPublic } = await import(
    "../src/modules/discovery/security/ssrfGuard"
  );

  // 1. Strict production env validation
  assert.throws(
    () =>
      parseBackendEnv({
        NODE_ENV: "production",
        CORS_ORIGIN: "https://app.example.com",
        DATABASE_URL: "postgresql://user:pass@db.internal:5432/master_api",
        JWT_ACCESS_SECRET: "replace-with-at-least-32-character-random-access-secret",
        REFRESH_TOKEN_SECRET: "distinct-strong-random-refresh-secret-64-characters-xyz",
        API_KEY_HMAC_SECRET: "distinct-strong-random-hmac-secret-64-characters-abc",
        PASSWORD_RESET_SECRET: "distinct-strong-random-reset-secret-64-characters-def",
      }),
    /placeholder value/i
  );

  assert.throws(
    () =>
      parseBackendEnv({
        NODE_ENV: "production",
        CORS_ORIGIN: "http://localhost:3000",
        DATABASE_URL: "postgresql://user:pass@db.internal:5432/master_api",
        JWT_ACCESS_SECRET: "prod-strong-access-secret-99999999999999999999999",
        REFRESH_TOKEN_SECRET: "prod-strong-refresh-secret-8888888888888888888888",
        API_KEY_HMAC_SECRET: "prod-strong-hmac-secret-7777777777777777777777777",
        PASSWORD_RESET_SECRET: "prod-strong-reset-secret-6666666666666666666666",
      }),
    /unsafe CORS_ORIGIN/i
  );

  assert.throws(
    () =>
      parseBackendEnv({
        NODE_ENV: "production",
        CORS_ORIGIN: "https://app.example.com",
        COOKIE_SAME_SITE: "none",
        COOKIE_SECURE: "false",
        DATABASE_URL: "postgresql://user:pass@db.internal:5432/master_api",
        JWT_ACCESS_SECRET: "prod-strong-access-secret-99999999999999999999999",
        REFRESH_TOKEN_SECRET: "prod-strong-refresh-secret-8888888888888888888888",
        API_KEY_HMAC_SECRET: "prod-strong-hmac-secret-7777777777777777777777777",
        PASSWORD_RESET_SECRET: "prod-strong-reset-secret-6666666666666666666666",
      }),
    /COOKIE_SECURE=true/i
  );

  // 2. Secret redaction in structured logs
  const scrubbed = redactSensitive({
    password: "SuperSecretPassword123!",
    authorization: "Bearer ma_live_12345678_topsecretkeyvalue999999",
    nested: {
      apiKey: "ma_live_abcdef12_secretkeymaterialxyz123456",
      note: "Failed connecting postgres://admin:dbPass99@pg.internal:5432/prod",
    },
  }) as Record<string, unknown>;
  assert.equal(scrubbed.password, "[REDACTED]");
  assert.equal(scrubbed.authorization, "[REDACTED]");

  const logLine = formatStructuredLog("info", "security.redaction_check", {
    requestId: "req_test1234",
    rawToken: "ma_live_12345678_verysecretvalue1234567890",
    msg: "Caller sent Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig in header",
    dbUri: "postgresql://appuser:VerySecretPw@host:5432/db",
  });
  assert.equal(logLine.includes("verysecretvalue"), false);
  assert.equal(logLine.includes("VerySecretPw"), false);
  assert.equal(logLine.includes("eyJhbGciOiJIUzI1NiJ9"), false);
  assert.equal(logLine.includes("[REDACTED]"), true);

  // 3. Health: Liveness vs Readiness (including simulated DB outage)
  let dbHealthy = false;
  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);

  let mockUpstreamBehavior: "ok" | "timeout" | "oversized" | "bad_param" = "ok";

  const strictExecLimiter = createConfigurableRateLimiter({
    windowMs: 60_000,
    max: 3,
    scope: "test_exec",
    message: "Execution rate limit hit",
  });

  const app = createApp({
    db,
    authLimiter: noopLimiter,
    resetLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    executeLimiter: strictExecLimiter,
    discoveryLimiter: noopLimiter,
    generalLimiter: noopLimiter,
    disableRequestLog: true,
    pingDatabaseFn: async () => {
      if (!dbHealthy) throw new Error("connect ECONNREFUSED 10.0.0.5:5432 secretPw");
      return { latencyMs: 1.5 };
    },
    secretResolver: (name) =>
      name === "OPENWEATHER_API_KEY" ? "owm-hardening-secret" : null,
    safeFetchOptions: {
      timeoutMs: 80,
      maxBytes: 200,
      dnsLookup: async () => [{ address: "93.184.216.34" }],
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (url.includes("api.open-meteo.com")) {
          if (mockUpstreamBehavior === "timeout") {
            return new Promise<Response>((_resolve, reject) => {
              init?.signal?.addEventListener("abort", () => {
                const err = new Error("Aborted");
                err.name = "AbortError";
                reject(err);
              });
            });
          }
          if (mockUpstreamBehavior === "oversized") {
            return new Response("x".repeat(512), {
              status: 200,
              headers: {
                "content-type": "application/json",
                "content-length": "512",
              },
            });
          }
          if (mockUpstreamBehavior === "bad_param") {
            return new Response("invalid query", { status: 400 });
          }
          return new Response(
            JSON.stringify({
              latitude: 35.6762,
              longitude: 139.6503,
              timezone: "Asia/Tokyo",
              current_units: { temperature_2m: "°C", wind_speed_10m: "km/h" },
              current: {
                time: "2026-12-07T18:00",
                temperature_2m: 14.5,
                wind_speed_10m: 5.0,
                relative_humidity_2m: 55,
              },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }
        return new Response(
          JSON.stringify({
            name: "Tokyo",
            coord: { lat: 35.6762, lon: 139.6503 },
            dt: 1796655600,
            timezone: 32400,
            main: { temp: 14.5, humidity: 55 },
            wind: { speed: 5.0 },
            weather: [{ id: 800, description: "clear sky" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      },
    },
  });

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  assert.ok(addr && typeof addr !== "string");
  const rootUrl = `http://127.0.0.1:${addr.port}`;
  const baseUrl = `${rootUrl}/api/v1`;

  try {
    // Liveness stays 200 even while DB is down; readiness returns sanitized 503
    const liveRes = await fetch(`${baseUrl}/health/live`);
    assert.equal(liveRes.status, 200);
    assert.ok(liveRes.headers.get("x-request-id"));

    const readyDownRes = await fetch(`${baseUrl}/health/ready`);
    assert.equal(readyDownRes.status, 503);
    const readyDownText = await readyDownRes.text();
    assert.equal(readyDownText.includes("secretPw"), false);
    assert.equal(readyDownText.includes("DATABASE_UNAVAILABLE"), true);

    // Once DB recovers, readiness reports 200 ready
    dbHealthy = true;
    const readyUpRes = await fetch(`${baseUrl}/health/ready`);
    assert.equal(readyUpRes.status, 200);
    const readyUpJson = (await readyUpRes.json()) as {
      data: { status: string; checks: { database: { status: string } } };
    };
    assert.equal(readyUpJson.data.status, "ready");
    assert.equal(readyUpJson.data.checks.database.status, "up");

    // 4. CORS rejection vs allowed origin
    const badCorsRes = await fetch(`${baseUrl}/health/live`, {
      headers: { origin: "https://evil-attacker.example.com" },
    });
    assert.equal(badCorsRes.status, 403);
    assert.equal((await badCorsRes.json()).error.code, "CORS_FORBIDDEN");

    const goodCorsRes = await fetch(`${baseUrl}/health/live`, {
      headers: { origin: "http://localhost:3000" },
    });
    assert.equal(goodCorsRes.status, 200);
    assert.equal(
      goodCorsRes.headers.get("access-control-allow-origin"),
      "http://localhost:3000"
    );

    // 5. Missing auth -> 401
    const noAuthProj = await fetch(`${baseUrl}/projects`);
    assert.equal(noAuthProj.status, 401);

    // Register User A & User B
    const regA = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Sec User A",
        email: "seca@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(regA.status, 201);
    const regABody = (await regA.json()) as {
      data: { defaultProject: { id: string } };
    };
    const jarA = parseCookieJar(regA.headers.getSetCookie());

    const regB = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "Sec User B",
        email: "secb@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(regB.status, 201);
    const jarB = parseCookieJar(regB.headers.getSetCookie());

    // 6. CSRF enforcement (missing & invalid CSRF token)
    const missingCsrf = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
      },
      body: JSON.stringify({ name: "Blocked Project" }),
    });
    assert.equal(missingCsrf.status, 403);
    assert.equal((await missingCsrf.json()).error.code, "CSRF_TOKEN_MISSING");

    const badCsrf = await fetch(`${baseUrl}/projects`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
        "x-csrf-token": "wrong-csrf-token",
      },
      body: JSON.stringify({ name: "Blocked Project" }),
    });
    assert.equal(badCsrf.status, 403);
    assert.equal((await badCsrf.json()).error.code, "CSRF_TOKEN_INVALID");

    // 7. Cross-project / cross-user access -> 403 FORBIDDEN
    const crossProj = await fetch(
      `${baseUrl}/projects/${regABody.data.defaultProject.id}`,
      { headers: { cookie: cookieHeader(jarB) } }
    );
    assert.equal(crossProj.status, 403);

    // 8. API Key Auth checks: missing, invalid, read-only scope, expired, revoked
    const noKeyExec = await fetch(
      `${baseUrl}/execute/open-meteo-weather-forecast`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ operation: "current-weather", parameters: {} }),
      }
    );
    assert.equal(noKeyExec.status, 401);

    const invalidKeyExec = await fetch(
      `${baseUrl}/execute/open-meteo-weather-forecast`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: "Bearer ma_live_00001111_doesnotexistkeymaterial12345",
        },
        body: JSON.stringify({ operation: "current-weather", parameters: {} }),
      }
    );
    assert.equal(invalidKeyExec.status, 401);

    // Read-only key -> 403 INSUFFICIENT_SCOPE on execute & route
    const readOnlyKeyRes = await fetch(`${baseUrl}/keys`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
        "x-csrf-token": jarA["ma_csrf_token"]!,
      },
      body: JSON.stringify({
        name: "Read Only Key",
        projectId: regABody.data.defaultProject.id,
        scopes: ["api:read"],
      }),
    });
    assert.equal(readOnlyKeyRes.status, 201);
    const readOnlyKey = (await readOnlyKeyRes.json()).data.rawKey as string;

    const scopeFailExec = await fetch(
      `${baseUrl}/execute/open-meteo-weather-forecast`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${readOnlyKey}`,
        },
        body: JSON.stringify({ operation: "current-weather", parameters: {} }),
      }
    );
    assert.equal(scopeFailExec.status, 403);
    assert.equal((await scopeFailExec.json()).error.code, "INSUFFICIENT_SCOPE");

    // Expired key -> 401 API_KEY_EXPIRED
    const expKeyRes = await fetch(`${baseUrl}/keys`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
        "x-csrf-token": jarA["ma_csrf_token"]!,
      },
      body: JSON.stringify({
        name: "Soon Expired Key",
        projectId: regABody.data.defaultProject.id,
        scopes: ["api:execute"],
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    });
    const expKeyJson = (await expKeyRes.json()) as {
      data: { key: { id: string }; rawKey: string };
    };
    const storedExp = db._store.apiKeys.find(
      (k) => k.id === expKeyJson.data.key.id
    )!;
    storedExp.expiresAt = new Date(Date.now() - 10_000);

    const expExec = await fetch(`${baseUrl}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${expKeyJson.data.rawKey}`,
      },
      body: JSON.stringify({ operation: "current-weather", parameters: {} }),
    });
    assert.equal(expExec.status, 401);
    assert.equal((await expExec.json()).error.code, "API_KEY_EXPIRED");

    // Active full-scope key for gateway tests & rate limit tests
    const execKeyRes = await fetch(`${baseUrl}/keys`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cookieHeader(jarA),
        "x-csrf-token": jarA["ma_csrf_token"]!,
      },
      body: JSON.stringify({
        name: "Full Exec Key",
        projectId: regABody.data.defaultProject.id,
        scopes: ["api:execute", "api:route"],
      }),
    });
    const execKeyJson = (await execKeyRes.json()) as {
      data: { key: { id: string }; rawKey: string };
    };
    const execKey = execKeyJson.data.rawKey;

    // 9. Provider timeout & response-too-large defenses
    mockUpstreamBehavior = "timeout";
    const timeoutRes = await fetch(
      `${baseUrl}/execute/open-meteo-weather-forecast`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${execKey}`,
        },
        body: JSON.stringify({
          operation: "current-weather",
          parameters: { latitude: 35.6762, longitude: 139.6503 },
        }),
      }
    );
    assert.equal(timeoutRes.status, 504);
    assert.equal((await timeoutRes.json()).error.code, "PROVIDER_TIMEOUT");

    mockUpstreamBehavior = "oversized";
    const bigRes = await fetch(`${baseUrl}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 35.6762, longitude: 139.6503 },
      }),
    });
    assert.equal(bigRes.status, 502);
    assert.equal((await bigRes.json()).error.code, "PROVIDER_INVALID_RESPONSE");

    // 10. Caller error (400 INVALID_PARAMETERS) must NEVER trigger automatic fallback
    mockUpstreamBehavior = "bad_param";
    const noFallbackRes = await fetch(`${baseUrl}/route`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 35.6762, longitude: 139.6503 },
        fallback: { enabled: true, maxAttempts: 3 },
      }),
    });
    assert.equal(noFallbackRes.status, 400);
    assert.equal((await noFallbackRes.json()).error.code, "INVALID_PARAMETERS");

    // 11. 4th request exceeds strict limit of 3 -> 429 TOO_MANY_REQUESTS + Retry-After header
    const rateRes = await fetch(`${baseUrl}/route`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        capability: "weather.current",
        parameters: { latitude: 35.6762, longitude: 139.6503 },
      }),
    });
    assert.equal(rateRes.status, 429);
    assert.ok(Number(rateRes.headers.get("retry-after")) >= 1);
    const rateJson = (await rateRes.json()) as { error: { code: string } };
    assert.equal(rateJson.error.code, "TOO_MANY_REQUESTS");

    // 12. SSRF protection rejects private & metadata endpoints directly
    await assert.rejects(
      () => assertDestinationPublic("http://169.254.169.254/latest/meta-data/"),
      { name: "SsrfSecurityError", code: "BLOCKED_HOSTNAME" }
    );
    await assert.rejects(
      () =>
        assertDestinationPublic("https://public.example.com/api", async () => [
          { address: "10.0.0.12" },
        ]),
      { name: "SsrfSecurityError", code: "DNS_REBIND_BLOCKED" }
    );

    // 13. Graceful shutdown closes HTTP server, runs disconnectDb(), and exits 0
    let dbDisconnected = false;
    let exitCode: number | null = null;
    const shutdown = createGracefulShutdownHandler({
      server,
      disconnectDb: async () => {
        dbDisconnected = true;
      },
      exitFn: (code) => {
        exitCode = code;
      },
      timeoutMs: 2000,
    });
    await shutdown("SIGTERM");
    assert.equal(dbDisconnected, true);
    assert.equal(exitCode, 0);
  } finally {
    if (server.listening) {
      server.close();
    }
  }
});
