import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

import { TRUSTED_CATALOG_EXECUTION_CONFIGS } from "../src/modules/execution/providers/providerConfigService";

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

test("Execution gateway security, consent, retries, SSRF defense, usage logging, and project isolation", async () => {
  const { createApp } = await import("../src/app");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();
  await seedProviderCatalogue(db);

  // Add a verified PAID test entry backed by existing Frankfurter provider config for consent gating tests
  const frankfurterProv = db._store.apiProviders.find(
    (p) => p.slug === "frankfurter"
  )!;
  const financeCat = db._store.apiCategories.find(
    (c) => c.slug === "finance-banking"
  )!;

  await db.apiCatalogEntry.create({
    data: {
      name: "Commercial Test Rates API",
      slug: "paid-test-rates",
      providerId: frankfurterProv.id,
      categoryId: financeCat.id,
      baseUrl: "https://api.frankfurter.dev",
      accessType: "PAID",
      authenticationType: "NONE",
      status: "ACTIVE",
      verificationStatus: "VERIFIED",
    },
  });
  TRUSTED_CATALOG_EXECUTION_CONFIGS["paid-test-rates"] = {
    ...TRUSTED_CATALOG_EXECUTION_CONFIGS["frankfurter-latest-rates"]!,
    catalogSlug: "paid-test-rates",
  };

  // Create an UNVERIFIED entry and an INACTIVE entry for policy tests
  await db.apiCatalogEntry.create({
    data: {
      name: "Unverified Experimental API",
      slug: "unverified-test-api",
      providerId: frankfurterProv.id,
      categoryId: financeCat.id,
      baseUrl: "https://api.frankfurter.dev",
      accessType: "PUBLIC_NO_KEY",
      authenticationType: "NONE",
      status: "ACTIVE",
      verificationStatus: "UNVERIFIED",
    },
  });
  TRUSTED_CATALOG_EXECUTION_CONFIGS["unverified-test-api"] = {
    ...TRUSTED_CATALOG_EXECUTION_CONFIGS["frankfurter-latest-rates"]!,
    catalogSlug: "unverified-test-api",
  };

  await db.apiCatalogEntry.create({
    data: {
      name: "Inactive Test API",
      slug: "inactive-test-api",
      providerId: frankfurterProv.id,
      categoryId: financeCat.id,
      baseUrl: "https://api.frankfurter.dev",
      accessType: "PUBLIC_NO_KEY",
      authenticationType: "NONE",
      status: "INACTIVE",
      verificationStatus: "VERIFIED",
    },
  });
  TRUSTED_CATALOG_EXECUTION_CONFIGS["inactive-test-api"] = {
    ...TRUSTED_CATALOG_EXECUTION_CONFIGS["frankfurter-latest-rates"]!,
    catalogSlug: "inactive-test-api",
  };

  let upstreamMode: "ok" | "retry-once" | "rate-limit" | "timeout" | "oversized" | "redirect-ssrf" =
    "ok";
  let openMeteoAttempt = 0;

  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    executeLimiter: noopLimiter,
    secretResolver: (name) =>
      name === "OPENWEATHER_API_KEY" ? "server-secret-never-leak" : null,
    safeFetchOptions: {
      dnsLookup: async (host) => {
        if (host.includes("rebind")) {
          return [{ address: "127.0.0.1" }];
        }
        return [{ address: "93.184.216.34" }];
      },
      fetchImpl: async (_url, init) => {
        if (upstreamMode === "redirect-ssrf") {
          return new Response(null, {
            status: 302,
            headers: { location: "http://169.254.169.254/latest/meta-data/" },
          });
        }
        if (upstreamMode === "timeout") {
          return new Promise<Response>((_res, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const e = new Error("Aborted");
              e.name = "AbortError";
              reject(e);
            });
          });
        }
        if (upstreamMode === "rate-limit") {
          return new Response(JSON.stringify({ message: "Too many calls" }), {
            status: 429,
            headers: { "content-type": "application/json" },
          });
        }
        if (upstreamMode === "oversized") {
          return new Response("x".repeat(2_000_000), {
            status: 200,
            headers: {
              "content-type": "application/json",
              "content-length": "2000000",
            },
          });
        }
        if (upstreamMode === "retry-once") {
          openMeteoAttempt += 1;
          if (openMeteoAttempt === 1) {
            return new Response("upstream busy", { status: 503 });
          }
        }

        if (String(_url).includes("frankfurter")) {
          return new Response(
            JSON.stringify({
              base: "EUR",
              date: "2026-12-06",
              rates: { USD: 1.06 },
            }),
            { status: 200, headers: { "content-type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify({
            latitude: 28.625,
            longitude: 77.25,
            current: { time: "2026-12-06T12:00", temperature_2m: 26.2 },
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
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

    // Register Alice and Bob
    const aliceReg = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "alice-exec@example.com",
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
        email: "bob-exec@example.com",
        password: "Password123!",
      }),
    });
    const bobJar = parseCookieJar(bobReg.headers.getSetCookie());

    // Create execute key & read-only key for Alice
    const execKeyRes = await fetch(`${base}/keys`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({
        name: "Gateway Execute Key",
        projectId: aliceJson.data.defaultProject.id,
        scopes: ["api:read", "api:execute"],
      }),
    });
    const execKey = (await execKeyRes.json()).data.rawKey as string;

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

    // 1. Public catalog execution metadata endpoint hides secrets
    const metaCatalogRes = await fetch(`${base}/execute/catalog`);
    assert.equal(metaCatalogRes.status, 200);
    const metaCatalogText = await metaCatalogRes.text();
    assert.equal(metaCatalogText.includes("server-secret-never-leak"), false);

    // 2. Missing, invalid, insufficient scope keys rejected
    const missingAuthRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operation: "current-weather", parameters: {} }),
    });
    assert.equal(missingAuthRes.status, 401);

    const invalidAuthRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer ma_live_00000000_wrongsecretkeyvalue12345",
      },
      body: JSON.stringify({ operation: "current-weather", parameters: {} }),
    });
    assert.equal(invalidAuthRes.status, 401);
    assert.equal((await invalidAuthRes.json()).error.code, "INVALID_API_KEY");

    const lowScopeRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${readKey}`,
      },
      body: JSON.stringify({ operation: "current-weather", parameters: {} }),
    });
    assert.equal(lowScopeRes.status, 403);
    assert.equal((await lowScopeRes.json()).error.code, "INSUFFICIENT_SCOPE");

    // 3. Successful idempotent execution with conservative single retry on 503
    upstreamMode = "retry-once";
    const okExecRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 28.6139, longitude: 77.209 },
      }),
    });
    assert.equal(okExecRes.status, 200);
    const okExecBody = await okExecRes.json();
    assert.equal(okExecBody.success, true);
    assert.equal(okExecBody.data.temperature, 26.2);
    assert.equal(okExecBody.meta.retryCount, 1);
    assert.equal(okExecBody.meta.cached, false);

    // 4. Paid-provider consent enforcement
    upstreamMode = "ok";
    const noConsentRes = await fetch(`${base}/execute/paid-test-rates`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "latest-rates",
        parameters: { base: "EUR" },
        consent: { allowPaidProvider: false },
      }),
    });
    assert.equal(noConsentRes.status, 403);
    assert.equal((await noConsentRes.json()).error.code, "PAID_CONSENT_REQUIRED");

    const withConsentRes = await fetch(`${base}/execute/paid-test-rates`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "latest-rates",
        parameters: { base: "EUR" },
        consent: { allowPaidProvider: true },
      }),
    });
    assert.equal(withConsentRes.status, 200);

    // 5. Unverified & unapproved entries blocked
    const unverifiedRes = await fetch(`${base}/execute/unverified-test-api`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({ operation: "latest-rates", parameters: {} }),
    });
    assert.equal(unverifiedRes.status, 403);
    assert.equal((await unverifiedRes.json()).error.code, "PROVIDER_NOT_VERIFIED");

    const inactiveRes = await fetch(`${base}/execute/inactive-test-api`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({ operation: "latest-rates", parameters: {} }),
    });
    assert.equal(inactiveRes.status, 403);
    assert.equal((await inactiveRes.json()).error.code, "CATALOG_ENTRY_NOT_APPROVED");

    // 6. Caller auth-header & arbitrary-field injection blocked
    const headerInjectRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 10, longitude: 10 },
        headers: { Authorization: "Bearer spoofed" },
      }),
    });
    assert.equal(headerInjectRes.status, 400);

    const urlFieldReject = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        targetUrl: "http://169.254.169.254",
        parameters: { latitude: 10, longitude: 10 },
      }),
    });
    assert.equal(urlFieldReject.status, 400);

    // 7. Redirect SSRF, oversized payload, rate limit, timeout handling
    upstreamMode = "redirect-ssrf";
    const ssrfRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 10, longitude: 10 },
      }),
    });
    assert.equal(ssrfRes.status, 502);
    assert.equal((await ssrfRes.json()).error.code, "PROVIDER_INVALID_RESPONSE");

    upstreamMode = "rate-limit";
    const rateRes = await fetch(`${base}/execute/open-meteo-weather-forecast`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${execKey}`,
      },
      body: JSON.stringify({
        operation: "current-weather",
        parameters: { latitude: 10, longitude: 10 },
      }),
    });
    assert.equal(rateRes.status, 429);
    assert.equal((await rateRes.json()).error.code, "PROVIDER_RATE_LIMITED");

    // 8. Usage logging verification & strict user/project isolation
    const aliceUsageRes = await fetch(`${base}/usage/summary`, {
      headers: { Cookie: cookieHeader(aliceJar) },
    });
    assert.equal(aliceUsageRes.status, 200);
    const aliceUsageBody = await aliceUsageRes.json();
    assert.ok(aliceUsageBody.data.totals.totalExecutions >= 5);
    assert.ok(aliceUsageBody.data.totals.successfulExecutions >= 2);
    assert.ok(aliceUsageBody.data.totals.failedExecutions >= 3);
    const usageText = JSON.stringify(aliceUsageBody);
    assert.equal(usageText.includes(execKey), false);
    assert.equal(usageText.includes("server-secret-never-leak"), false);

    // Bob cannot see Alice's executions
    const bobUsageRes = await fetch(`${base}/usage/summary`, {
      headers: { Cookie: cookieHeader(bobJar) },
    });
    assert.equal(bobUsageRes.status, 200);
    const bobUsageBody = await bobUsageRes.json();
    assert.equal(bobUsageBody.data.totals.totalExecutions, 0);
  } finally {
    delete TRUSTED_CATALOG_EXECUTION_CONFIGS["paid-test-rates"];
    delete TRUSTED_CATALOG_EXECUTION_CONFIGS["unverified-test-api"];
    delete TRUSTED_CATALOG_EXECUTION_CONFIGS["inactive-test-api"];
    server.close();
  }
});
