import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://postgres:postgres@127.0.0.1:59999/master_api_test";
process.env.JWT_ACCESS_SECRET = "test-access-secret-at-least-32-characters-long";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret-at-least-32-characters-long";
process.env.API_KEY_HMAC_SECRET = "test-hmac-secret-at-least-32-characters-long";
process.env.PASSWORD_RESET_SECRET = "test-reset-secret-at-least-32-characters-long";

const noopLimiter = (_req: Request, _res: Response, next: NextFunction) => next();

test("Provider registry seed idempotency, catalogue queries, filtering, and error responses", async () => {
  const { createApp } = await import("../src/app");
  const { seedProviderCatalogue } = await import("../prisma/seed");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();

  // 1. Seed once and assert counts
  const firstSeed = await seedProviderCatalogue(db);
  assert.deepEqual(firstSeed, {
    categoriesCount: 11,
    providersCount: 24,
    catalogEntriesCount: 28,
  });

  // 2. Re-run seed to verify idempotency (no duplicate rows)
  const secondSeed = await seedProviderCatalogue(db);
  assert.deepEqual(secondSeed, firstSeed);
  assert.equal(db._store.apiCategories.length, 11);
  assert.equal(db._store.apiProviders.length, 24);
  assert.equal(db._store.apiCatalogEntries.length, 28);

  const app = createApp({
    db,
    authRateLimiter: noopLimiter,
    apiRateLimiter: noopLimiter,
  });

  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const base = `http://127.0.0.1:${addr.port}/api/v1`;

    // 3. List categories ordered cleanly
    const categoriesRes = await fetch(`${base}/categories?limit=50`);
    assert.equal(categoriesRes.status, 200);
    const categoriesBody = await categoriesRes.json();
    assert.equal(categoriesBody.success, true);
    assert.equal(categoriesBody.data.items.length, 11);
    assert.equal(categoriesBody.data.items[0].slug, "ai-ml");
    assert.ok(categoriesBody.data.items.every((c: { apiCount: number }) => c.apiCount >= 1));

    // 4. Get category by slug & its APIs
    const weatherCatRes = await fetch(`${base}/categories/weather-climate`);
    assert.equal(weatherCatRes.status, 200);
    const weatherCatBody = await weatherCatRes.json();
    assert.equal(weatherCatBody.data.slug, "weather-climate");
    assert.equal(weatherCatBody.data.providerCount, 3);

    const weatherApisRes = await fetch(`${base}/categories/weather-climate/apis`);
    assert.equal(weatherApisRes.status, 200);
    const weatherApisBody = await weatherApisRes.json();
    assert.equal(weatherApisBody.data.items.length, 3);

    // 5. Unknown category returns 404
    const missingCatRes = await fetch(`${base}/categories/does-not-exist`);
    assert.equal(missingCatRes.status, 404);
    const missingCatBody = await missingCatRes.json();
    assert.equal(missingCatBody.error.code, "CATEGORY_NOT_FOUND");

    // 6. List providers with filtering & pagination
    const providersRes = await fetch(`${base}/providers?accessType=PUBLIC_NO_KEY&limit=2&page=1`);
    assert.equal(providersRes.status, 200);
    const providersBody = await providersRes.json();
    assert.equal(providersBody.data.items.length, 2);
    assert.ok(providersBody.data.pagination.total >= 5);
    assert.ok(
      providersBody.data.items.every(
        (p: { accessType: string }) => p.accessType === "PUBLIC_NO_KEY"
      )
    );

    // 7. Get provider detail + APIs
    const openMeteoRes = await fetch(`${base}/providers/open-meteo`);
    assert.equal(openMeteoRes.status, 200);
    const openMeteoBody = await openMeteoRes.json();
    assert.equal(openMeteoBody.data.slug, "open-meteo");
    assert.ok(Array.isArray(openMeteoBody.data.apis));
    assert.equal(openMeteoBody.data.apis.length, 2);

    const openMeteoApisRes = await fetch(`${base}/providers/open-meteo/apis`);
    assert.equal(openMeteoApisRes.status, 200);
    const openMeteoApisBody = await openMeteoApisRes.json();
    assert.equal(openMeteoApisBody.data.items.length, 2);

    const missingProvRes = await fetch(`${base}/providers/no-such-provider`);
    assert.equal(missingProvRes.status, 404);
    const missingProvBody = await missingProvRes.json();
    assert.equal(missingProvBody.error.code, "PROVIDER_NOT_FOUND");

    // 8. Catalogue search & multi-filter query
    const catalogSearchRes = await fetch(
      `${base}/catalog/search?search=weather&accessType=PUBLIC_NO_KEY&authenticationType=NONE`
    );
    assert.equal(catalogSearchRes.status, 200);
    const catalogSearchBody = await catalogSearchRes.json();
    assert.equal(catalogSearchBody.data.items.length, 1);
    assert.ok(
      catalogSearchBody.data.items.some(
        (item: { provider: { slug: string } }) =>
          item.provider.slug === "open-meteo"
      )
    );

    // 9. Catalogue sorting & pagination
    const sortedCatalogRes = await fetch(
      `${base}/catalog?limit=5&page=1&sortBy=name&sortOrder=asc`
    );
    assert.equal(sortedCatalogRes.status, 200);
    const sortedCatalogBody = await sortedCatalogRes.json();
    assert.equal(sortedCatalogBody.data.items.length, 5);
    assert.equal(sortedCatalogBody.data.pagination.total, 28);
    assert.equal(sortedCatalogBody.data.pagination.totalPages, 6);

    // 10. Catalogue detail endpoint
    const entryDetailRes = await fetch(`${base}/catalog/open-meteo-weather-forecast`);
    assert.equal(entryDetailRes.status, 200);
    const entryDetailBody = await entryDetailRes.json();
    assert.equal(entryDetailBody.data.slug, "open-meteo-weather-forecast");
    assert.ok(Array.isArray(entryDetailBody.data.capabilities));
    assert.ok(Array.isArray(entryDetailBody.data.outputFormats));
    assert.ok(entryDetailBody.data.inputParameters !== null);

    // 11. Empty result handling
    const emptyRes = await fetch(`${base}/catalog/search?search=zzzz-nonexistent-query`);
    assert.equal(emptyRes.status, 200);
    const emptyBody = await emptyRes.json();
    assert.equal(emptyBody.data.items.length, 0);
    assert.equal(emptyBody.data.pagination.total, 0);
    assert.equal(emptyBody.data.pagination.totalPages, 0);

    // 12. Invalid query validation returns 400
    const badFilterRes = await fetch(`${base}/catalog?accessType=INVALID_TIER`);
    assert.equal(badFilterRes.status, 400);
    const badFilterBody = await badFilterRes.json();
    assert.equal(badFilterBody.error.code, "VALIDATION_ERROR");

    const badLimitRes = await fetch(`${base}/providers?limit=500`);
    assert.equal(badLimitRes.status, 400);

    // 13. Unknown catalogue slug returns 404
    const missingEntryRes = await fetch(`${base}/catalog/nonexistent-entry`);
    assert.equal(missingEntryRes.status, 404);
    const missingEntryBody = await missingEntryRes.json();
    assert.equal(missingEntryBody.error.code, "CATALOG_ENTRY_NOT_FOUND");

    // 14. Public write endpoints are not exposed
    const writeCatalogRes = await fetch(`${base}/catalog`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Injected API" }),
    });
    assert.equal(writeCatalogRes.status, 404);
  } finally {
    server.close();
  }
});

test("Catalogue route returns clean 503 DATABASE_UNAVAILABLE when database is unreachable", async () => {
  const { createApp } = await import("../src/app");
  const { prisma } = await import("../src/config/database");

  const app = createApp({
    authRateLimiter: noopLimiter,
    apiRateLimiter: noopLimiter,
  });

  const server = await new Promise<import("node:http").Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === "object");
    const res = await fetch(`http://127.0.0.1:${addr.port}/api/v1/catalog`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error.code, "DATABASE_UNAVAILABLE");
  } finally {
    server.close();
    await prisma.$disconnect().catch(() => undefined);
  }
});
