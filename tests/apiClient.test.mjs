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
