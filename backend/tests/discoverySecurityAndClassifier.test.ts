import assert from "node:assert/strict";
import test from "node:test";

import { classifyAccessModel } from "../src/modules/discovery/scoring/accessClassifier";
import {
  assertDestinationPublic,
  isBlockedIpAddress,
  safeFetchExternal,
  SsrfSecurityError,
} from "../src/modules/discovery/security/ssrfGuard";

test("SSRF guard blocks private IPs, loopback, IPv4-mapped IPv6, cloud metadata, and embedded credentials", async () => {
  const blockedIps = [
    "127.0.0.1",
    "10.0.0.1",
    "172.16.4.2",
    "192.168.1.50",
    "169.254.169.254",
    "100.100.100.200",
    "::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "fd00:ec2::254",
    "fe80::1",
  ];
  for (const ip of blockedIps) {
    assert.equal(isBlockedIpAddress(ip), true, `Expected ${ip} to be blocked`);
  }
  assert.equal(isBlockedIpAddress("93.184.216.34"), false);

  const blockedUrls = [
    "http://127.0.0.1/status",
    "http://localhost/admin",
    "http://169.254.169.254/latest/meta-data/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "https://user:secret@api.example.com/openapi.json",
    "file:///etc/passwd",
    "https://api.example.com:8443/spec.json",
  ];

  for (const target of blockedUrls) {
    await assert.rejects(
      () =>
        assertDestinationPublic(target, async () => [{ address: "93.184.216.34" }]),
      (err) => err instanceof SsrfSecurityError
    );
  }
});

test("safeFetchExternal blocks DNS rebinding, malicious redirects, disallowed content types, oversized bodies, and timeouts", async () => {
  // 1. DNS rebinding check
  await assert.rejects(
    () =>
      safeFetchExternal("https://rebind.attacker.example/spec.json", {
        dnsLookup: async () => [{ address: "169.254.169.254" }],
      }),
    (err) => err instanceof SsrfSecurityError && err.code === "DNS_REBIND_BLOCKED"
  );

  // 2. Malicious redirect to metadata endpoint
  await assert.rejects(
    () =>
      safeFetchExternal("https://public-api.example/docs", {
        dnsLookup: async () => [{ address: "93.184.216.34" }],
        fetchImpl: async () =>
          new Response(null, {
            status: 302,
            headers: { location: "http://169.254.169.254/latest/meta-data/" },
          }),
      }),
    (err) => err instanceof SsrfSecurityError && err.code === "BLOCKED_HOSTNAME"
  );

  // 3. Disallowed Content-Type
  await assert.rejects(
    () =>
      safeFetchExternal("https://public-api.example/payload", {
        dnsLookup: async () => [{ address: "93.184.216.34" }],
        fetchImpl: async () =>
          new Response("alert(1)", {
            status: 200,
            headers: { "content-type": "application/javascript" },
          }),
      }),
    (err) =>
      err instanceof SsrfSecurityError && err.code === "DISALLOWED_CONTENT_TYPE"
  );

  // 4. Oversized response
  await assert.rejects(
    () =>
      safeFetchExternal("https://public-api.example/huge.json", {
        maxBytes: 32,
        dnsLookup: async () => [{ address: "93.184.216.34" }],
        fetchImpl: async () =>
          new Response("x".repeat(128), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
      }),
    (err) => err instanceof SsrfSecurityError && err.code === "RESPONSE_TOO_LARGE"
  );

  // 5. Timeout handling
  await assert.rejects(
    () =>
      safeFetchExternal("https://slow-api.example/docs", {
        timeoutMs: 25,
        maxRetries: 0,
        dnsLookup: async () => [{ address: "93.184.216.34" }],
        fetchImpl: async (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const e = new Error("aborted");
              e.name = "AbortError";
              reject(e);
            });
          }),
      }),
    (err) => err instanceof SsrfSecurityError && err.code === "FETCH_TIMEOUT"
  );
});

test("Access classifier prioritizes official docs, rejects third-party free claims, and classifies all tiers", () => {
  // Third-party directory alone must remain UNKNOWN (never auto-classified PUBLIC_NO_KEY or FREE_TIER)
  const directoryOnly = classifyAccessModel([
    {
      sourceType: "GITHUB_REPOSITORY",
      sourceUrl: "https://github.com/public-apis/public-apis",
      authenticationType: "NONE",
      requiresKey: false,
      hasFreeAllowance: true,
    },
  ]);
  assert.equal(directoryOnly.accessType, "UNKNOWN");

  const publicNoKey = classifyAccessModel([
    {
      sourceType: "GITHUB_REPOSITORY",
      sourceUrl: "https://github.com/public-apis/public-apis",
      authenticationType: "NONE",
    },
    {
      sourceType: "OFFICIAL_DOCUMENTATION",
      sourceUrl: "https://open-meteo.com/en/docs",
      authenticationType: "NONE",
      requiresKey: false,
      requiresRegistration: false,
    },
  ]);
  assert.equal(publicNoKey.accessType, "PUBLIC_NO_KEY");

  const freeTier = classifyAccessModel([
    {
      sourceType: "OFFICIAL_DOCUMENTATION",
      sourceUrl: "https://api.example.com/docs",
      authenticationType: "API_KEY",
      requiresKey: true,
      hasFreeAllowance: true,
      freeTierLimit: "1,000 requests/day",
    },
  ]);
  assert.equal(freeTier.accessType, "FREE_TIER");

  const freemium = classifyAccessModel([
    {
      sourceType: "OFFICIAL_DOCUMENTATION",
      sourceUrl: "https://api.example.com/pricing",
      authenticationType: "API_KEY",
      requiresKey: true,
      hasFreeAllowance: true,
      hasPaidTier: true,
    },
  ]);
  assert.equal(freemium.accessType, "FREEMIUM");

  const paid = classifyAccessModel([
    {
      sourceType: "OFFICIAL_DOCUMENTATION",
      sourceUrl: "https://platform.openai.com/docs/pricing",
      authenticationType: "BEARER_TOKEN",
      requiresKey: true,
      paidRequired: true,
    },
  ]);
  assert.equal(paid.accessType, "PAID");

  // Conflicting official evidence (FREE_TIER vs UNKNOWN/different auth models -> FREEMIUM or UNKNOWN)
  const conflicting = classifyAccessModel([
    {
      sourceType: "OFFICIAL_DOCUMENTATION",
      sourceUrl: "https://docs.example.com/v1",
      authenticationType: "NONE",
      requiresKey: false,
    },
    {
      sourceType: "OFFICIAL_DOCUMENTATION",
      sourceUrl: "https://docs.example.com/pricing",
      authenticationType: "API_KEY",
      paidRequired: true,
    },
  ]);
  assert.equal(conflicting.accessType, "FREEMIUM");
});
