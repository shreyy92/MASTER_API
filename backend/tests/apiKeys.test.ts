import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/master_api_test";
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
    const name = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (val) jar[name] = decodeURIComponent(val);
  }
  return jar;
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");
}

test("MASTER_API key generation, hashing, masking, rotation, revocation, expiration, and scope middleware", async () => {
  const express = (await import("express")).default;
  const { errorHandler } = await import("../src/middleware/errorHandler");
  const { createApp } = await import("../src/app");
  const { requireApiKey } = await import("../src/middleware/apiKeyAuth");
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();
  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    disableRequestLog: true,
  });

  // Dedicated Express test harness to exercise Phase 5 requireApiKey middleware
  const gatewayApp = express();
  gatewayApp.get(
    "/protected-read",
    requireApiKey({ requiredScopes: ["api:read"], db }),
    (req, res) => {
      res.json({ success: true, context: req.apiKeyContext });
    }
  );
  gatewayApp.post(
    "/protected-execute",
    requireApiKey({ requiredScopes: ["api:execute"], db }),
    (req, res) => {
      res.json({ success: true, context: req.apiKeyContext });
    }
  );
  gatewayApp.use(errorHandler);

  const srv = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => srv.once("listening", resolve));
  const addr = srv.address();
  assert.ok(addr && typeof addr === "object");
  const base = `http://127.0.0.1:${addr.port}/api/v1`;

  const gatewaySrv = gatewayApp.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => gatewaySrv.once("listening", resolve));
  const gatewayAddr = gatewaySrv.address();
  assert.ok(gatewayAddr && typeof gatewayAddr === "object");
  const gatewayBase = `http://127.0.0.1:${gatewayAddr.port}`;

  try {
    // Register Alice and Bob
    const aliceReg = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "alice-keys@example.com",
        password: "Password123!",
      }),
    });
    const aliceJson = (await aliceReg.json()) as {
      data: { user: { id: string }; defaultProject: { id: string } };
    };
    const aliceJar = parseCookieJar(aliceReg.headers.getSetCookie());

    const bobReg = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bob",
        email: "bob-keys@example.com",
        password: "Password123!",
      }),
    });
    const bobJar = parseCookieJar(bobReg.headers.getSetCookie());

    // 1. Generate a read-only API key for Alice's project
    const createKeyRes = await fetch(`${base}/keys`, {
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
    assert.equal(createKeyRes.status, 201);
    const createdKeyJson = (await createKeyRes.json()) as {
      data: {
        rawKey: string;
        key: { id: string; keyPrefix: string; maskedKey: string; status: string };
      };
    };

    const rawKey = createdKeyJson.data.rawKey;
    const keyId = createdKeyJson.data.key.id;
    assert.ok(rawKey.startsWith("ma_live_"));
    assert.ok(createdKeyJson.data.key.maskedKey.includes("••"));

    // Confirm raw API key is NEVER stored in DB; only hash & prefix are stored
    const storedKey = db._store.apiKeys[0]!;
    assert.notEqual(storedKey.keyHash, rawKey);
    assert.equal(storedKey.keyHash.length, 64);

    // 2. Confirm list & detail endpoints return masked metadata only (never rawKey or keyHash)
    const listRes = await fetch(`${base}/keys`, {
      headers: { Cookie: cookieHeader(aliceJar) },
    });
    assert.equal(listRes.status, 200);
    const listText = await listRes.text();
    assert.equal(listText.includes(rawKey), false);
    assert.equal(listText.includes(storedKey.keyHash), false);

    const detailRes = await fetch(`${base}/keys/${keyId}`, {
      headers: { Cookie: cookieHeader(aliceJar) },
    });
    assert.equal(detailRes.status, 200);
    const detailText = await detailRes.text();
    assert.equal(detailText.includes(rawKey), false);
    assert.equal(detailText.includes(storedKey.keyHash), false);

    // 3. Cross-user ownership check: Bob cannot view or revoke Alice's key
    const bobGetKey = await fetch(`${base}/keys/${keyId}`, {
      headers: { Cookie: cookieHeader(bobJar) },
    });
    assert.equal(bobGetKey.status, 403);

    // 4. Verify key via requireApiKey middleware (sufficient scope -> 200, updates lastUsedAt)
    const validProbe = await fetch(`${gatewayBase}/protected-read`, {
      headers: { Authorization: `Bearer ${rawKey}` },
    });
    assert.equal(validProbe.status, 200);
    const validProbeJson = (await validProbe.json()) as {
      context: { userId: string; projectId: string; keyId: string };
    };
    assert.equal(validProbeJson.context.userId, aliceJson.data.user.id);
    assert.equal(
      validProbeJson.context.projectId,
      aliceJson.data.defaultProject.id
    );
    assert.ok(db._store.apiKeys[0]!.lastUsedAt instanceof Date);

    // 5. Insufficient scope rejected (403)
    const insufficientProbe = await fetch(`${gatewayBase}/protected-execute`, {
      method: "POST",
      headers: { Authorization: `Bearer ${rawKey}` },
    });
    assert.equal(insufficientProbe.status, 403);

    // 6. Invalid key rejected (401)
    const invalidProbe = await fetch(`${gatewayBase}/protected-read`, {
      headers: { Authorization: "Bearer ma_live_00000000_invalidsecretvalue123456" },
    });
    assert.equal(invalidProbe.status, 401);

    // 7. Rotate key: issues new rawKey and revokes previous key immediately
    const rotateRes = await fetch(`${base}/keys/${keyId}/rotate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({}),
    });
    assert.equal(rotateRes.status, 201);
    const rotateJson = (await rotateRes.json()) as {
      data: { rawKey: string; key: { id: string }; revokedKeyId: string };
    };
    assert.equal(rotateJson.data.revokedKeyId, keyId);
    assert.notEqual(rotateJson.data.rawKey, rawKey);

    // Old key must fail (401 revoked)
    const oldKeyProbe = await fetch(`${gatewayBase}/protected-read`, {
      headers: { Authorization: `Bearer ${rawKey}` },
    });
    assert.equal(oldKeyProbe.status, 401);

    // New rotated key succeeds (200)
    const newKeyProbe = await fetch(`${gatewayBase}/protected-read`, {
      headers: { Authorization: `Bearer ${rotateJson.data.rawKey}` },
    });
    assert.equal(newKeyProbe.status, 200);

    // 8. Revoke rotated key -> fails (401)
    const revokeRes = await fetch(
      `${base}/keys/${rotateJson.data.key.id}/revoke`,
      {
        method: "POST",
        headers: {
          Cookie: cookieHeader(aliceJar),
          "X-CSRF-Token": aliceJar.ma_csrf_token!,
        },
      }
    );
    assert.equal(revokeRes.status, 200);

    const revokedProbe = await fetch(`${gatewayBase}/protected-read`, {
      headers: { Authorization: `Bearer ${rotateJson.data.rawKey}` },
    });
    assert.equal(revokedProbe.status, 401);

    // 9. Expired key rejection -> fails (401)
    const expCreateRes = await fetch(`${base}/keys`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({
        name: "Expiring Key",
        projectId: aliceJson.data.defaultProject.id,
        scopes: ["api:read"],
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      }),
    });
    assert.equal(expCreateRes.status, 201);
    const expCreateJson = (await expCreateRes.json()) as {
      data: { rawKey: string; key: { id: string } };
    };
    // Simulate expiration timestamp passing
    const expStored = db._store.apiKeys.find(
      (k) => k.id === expCreateJson.data.key.id
    )!;
    expStored.expiresAt = new Date(Date.now() - 1000);

    const expiredProbe = await fetch(`${gatewayBase}/protected-read`, {
      headers: { Authorization: `Bearer ${expCreateJson.data.rawKey}` },
    });
    assert.equal(expiredProbe.status, 401);
  } finally {
    srv.close();
    gatewaySrv.close();
  }
});
