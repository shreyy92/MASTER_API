import assert from "node:assert/strict";
import test from "node:test";
import type { NextFunction, Request, Response } from "express";

// Configure test environment secrets before importing app modules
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
    else delete jar[name];
  }
  return jar;
}

function cookieHeader(jar: Record<string, string>): string {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("; ");
}

test("Authentication, session rotation, password management, and project ownership", async () => {
  const { createApp } = await import("../src/app");
  const { generateOpaqueToken, hashPasswordResetToken } = await import(
    "../src/utils/crypto"
  );
  const { createInMemoryPrisma } = await import("./inMemoryPrisma");

  const db = createInMemoryPrisma();
  const app = createApp({
    db,
    authLimiter: noopLimiter,
    keyLimiter: noopLimiter,
    disableRequestLog: true,
  });

  const srv = app.listen(0, "127.0.0.1");
  await new Promise<void>((resolve) => srv.once("listening", resolve));
  const addr = srv.address();
  assert.ok(addr && typeof addr === "object");
  const base = `http://127.0.0.1:${addr.port}/api/v1`;

  try {
    // 1. Weak password & invalid email rejection
    const badEmailRes = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "not-an-email",
        password: "Password123",
      }),
    });
    assert.equal(badEmailRes.status, 400);

    const weakPwRes = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice",
        email: "alice@example.com",
        password: "short",
      }),
    });
    assert.equal(weakPwRes.status, 400);

    // 2. Successful registration + default project + HttpOnly cookies
    const regRes = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice Developer",
        email: "alice@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(regRes.status, 201);
    const regJson = (await regRes.json()) as {
      success: boolean;
      data: { user: { id: string; email: string }; defaultProject: { id: string } };
    };
    assert.equal(regJson.success, true);
    assert.equal(regJson.data.user.email, "alice@example.com");
    assert.ok(regJson.data.defaultProject.id);

    const storedUser = db._store.users[0]!;
    assert.notEqual(storedUser.passwordHash, "Password123!");
    assert.ok(storedUser.passwordHash.startsWith("$2"));

    let aliceJar = parseCookieJar(regRes.headers.getSetCookie());
    assert.ok(aliceJar.ma_access_token);
    assert.ok(aliceJar.ma_refresh_token);
    assert.ok(aliceJar.ma_csrf_token);

    // 3. Duplicate email rejection
    const dupRes = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alice Clone",
        email: "alice@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(dupRes.status, 409);

    // 4. Protected route without authentication -> 401
    const unauthMe = await fetch(`${base}/auth/me`);
    assert.equal(unauthMe.status, 401);

    // 5. Protected route with valid session -> 200
    const authMe = await fetch(`${base}/auth/me`, {
      headers: { Cookie: cookieHeader(aliceJar) },
    });
    assert.equal(authMe.status, 200);
    const authMeJson = (await authMe.json()) as {
      data: { id: string; email: string };
    };
    assert.equal(authMeJson.data.email, "alice@example.com");

    // 6. Refresh-token rotation + reuse detection
    const firstRefresh = aliceJar.ma_refresh_token!;
    const refreshRes = await fetch(`${base}/auth/refresh`, {
      method: "POST",
      headers: {
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
    });
    assert.equal(refreshRes.status, 200);
    aliceJar = {
      ...aliceJar,
      ...parseCookieJar(refreshRes.headers.getSetCookie()),
    };
    assert.notEqual(aliceJar.ma_refresh_token, firstRefresh);

    // Replaying old rotated refresh token must fail (401)
    const replayRes = await fetch(`${base}/auth/refresh`, {
      method: "POST",
      headers: {
        Cookie: cookieHeader({
          ma_refresh_token: firstRefresh,
          ma_csrf_token: aliceJar.ma_csrf_token!,
        }),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
    });
    assert.equal(replayRes.status, 401);

    // 7. Invalid password rejection (generic error)
    const badLogin = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "alice@example.com",
        password: "WrongPassword999",
      }),
    });
    assert.equal(badLogin.status, 401);

    // 8. Successful login + password change
    const loginRes = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "alice@example.com",
        password: "Password123!",
      }),
    });
    assert.equal(loginRes.status, 200);
    aliceJar = parseCookieJar(loginRes.headers.getSetCookie());

    const changePwRes = await fetch(`${base}/auth/change-password`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({
        currentPassword: "Password123!",
        newPassword: "NewPassword456!",
      }),
    });
    assert.equal(changePwRes.status, 200);
    aliceJar = {
      ...aliceJar,
      ...parseCookieJar(changePwRes.headers.getSetCookie()),
    };

    // 9. Logout invalidates refresh token
    const logoutRefresh = aliceJar.ma_refresh_token!;
    const logoutRes = await fetch(`${base}/auth/logout`, {
      method: "POST",
      headers: {
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
    });
    assert.equal(logoutRes.status, 200);

    const postLogoutRefresh = await fetch(`${base}/auth/refresh`, {
      method: "POST",
      headers: {
        Cookie: cookieHeader({
          ma_refresh_token: logoutRefresh,
          ma_csrf_token: aliceJar.ma_csrf_token!,
        }),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
    });
    assert.equal(postLogoutRefresh.status, 401);

    // 10. Single-use password reset token flow
    const rawReset = generateOpaqueToken(32);
    await db.passwordResetToken.create({
      data: {
        userId: regJson.data.user.id,
        tokenHash: hashPasswordResetToken(rawReset),
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });

    const resetRes = await fetch(`${base}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: rawReset,
        newPassword: "ResetPassword789!",
      }),
    });
    assert.equal(resetRes.status, 200);

    // Reusing single-use reset token fails
    const secondReset = await fetch(`${base}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: rawReset,
        newPassword: "AnotherPassword789!",
      }),
    });
    assert.equal(secondReset.status, 400);

    // Login with reset password succeeds
    const aliceLogin2 = await fetch(`${base}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "alice@example.com",
        password: "ResetPassword789!",
      }),
    });
    assert.equal(aliceLogin2.status, 200);
    aliceJar = parseCookieJar(aliceLogin2.headers.getSetCookie());

    // 11. Project CRUD + CSRF enforcement + cross-user ownership rejection
    const noCsrfProj = await fetch(`${base}/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
      },
      body: JSON.stringify({ name: "CSRF Blocked" }),
    });
    assert.equal(noCsrfProj.status, 403);

    const createProjRes = await fetch(`${base}/projects`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({
        name: "Analytics Edge",
        description: "Alice project",
      }),
    });
    assert.equal(createProjRes.status, 201);
    const createdProj = (await createProjRes.json()) as {
      data: { id: string; name: string };
    };

    const listProjRes = await fetch(`${base}/projects`, {
      headers: { Cookie: cookieHeader(aliceJar) },
    });
    assert.equal(listProjRes.status, 200);
    const listProjJson = (await listProjRes.json()) as {
      data: { items: Array<{ id: string }> };
    };
    assert.equal(listProjJson.data.items.length, 2);

    const updateProjRes = await fetch(`${base}/projects/${createdProj.data.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieHeader(aliceJar),
        "X-CSRF-Token": aliceJar.ma_csrf_token!,
      },
      body: JSON.stringify({ name: "Analytics Edge v2" }),
    });
    assert.equal(updateProjRes.status, 200);

    // Register User B (Bob) and verify he cannot read, update, or delete Alice's project
    const bobReg = await fetch(`${base}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Bob Builder",
        email: "bob@example.com",
        password: "BobPassword123!",
      }),
    });
    assert.equal(bobReg.status, 201);
    const bobJar = parseCookieJar(bobReg.headers.getSetCookie());

    const bobGetAliceProj = await fetch(
      `${base}/projects/${createdProj.data.id}`,
      { headers: { Cookie: cookieHeader(bobJar) } }
    );
    assert.equal(bobGetAliceProj.status, 403);

    const bobPatchAliceProj = await fetch(
      `${base}/projects/${createdProj.data.id}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieHeader(bobJar),
          "X-CSRF-Token": bobJar.ma_csrf_token!,
        },
        body: JSON.stringify({ name: "Hijacked" }),
      }
    );
    assert.equal(bobPatchAliceProj.status, 403);

    const bobDeleteAliceProj = await fetch(
      `${base}/projects/${createdProj.data.id}`,
      {
        method: "DELETE",
        headers: {
          Cookie: cookieHeader(bobJar),
          "X-CSRF-Token": bobJar.ma_csrf_token!,
        },
      }
    );
    assert.equal(bobDeleteAliceProj.status, 403);

    // Alice deletes her own project
    const aliceDeleteProj = await fetch(
      `${base}/projects/${createdProj.data.id}`,
      {
        method: "DELETE",
        headers: {
          Cookie: cookieHeader(aliceJar),
          "X-CSRF-Token": aliceJar.ma_csrf_token!,
        },
      }
    );
    assert.equal(aliceDeleteProj.status, 200);
  } finally {
    srv.close();
  }
});
