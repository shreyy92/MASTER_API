import dns from "node:dns/promises";
import net from "node:net";

import type { SafeFetchOptions, SafeFetchResult } from "../types/discoveryTypes";

const DEFAULT_TIMEOUT_MS = 8000;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024; // 2 MB cap
const DEFAULT_MAX_REDIRECTS = 3;
const DEFAULT_MAX_RETRIES = 1;

const DEFAULT_ALLOWED_CONTENT_TYPES = [
  "application/json",
  "application/vnd.oai.openapi",
  "application/vnd.oai.openapi+json",
  "application/yaml",
  "text/yaml",
  "text/x-yaml",
  "application/x-yaml",
  "text/plain",
  "text/markdown",
  "text/html",
];

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
  "instance-data",
  "169.254.169.254",
  "100.100.100.200",
]);

export class SsrfSecurityError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SsrfSecurityError";
    this.code = code;
  }
}

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  return (
    ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0
  );
}

function inCidr(ipInt: number, baseIp: string, prefixLen: number): boolean {
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (ipv4ToInt(baseIp) & mask);
}

export function isBlockedIpAddress(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().split("%")[0] ?? "";
  if (!ip) return true;

  if (net.isIPv4(ip)) {
    const n = ipv4ToInt(ip);
    return (
      inCidr(n, "0.0.0.0", 8) || // "This" network
      inCidr(n, "10.0.0.0", 8) || // RFC1918
      inCidr(n, "100.64.0.0", 10) || // CGNAT & cloud metadata 100.100.100.200
      inCidr(n, "127.0.0.0", 8) || // Loopback
      inCidr(n, "169.254.0.0", 16) || // Link-local & AWS/Azure/GCP metadata
      inCidr(n, "172.16.0.0", 12) || // RFC1918
      inCidr(n, "192.0.0.0", 24) || // IETF protocol assignments
      inCidr(n, "192.0.2.0", 24) || // TEST-NET-1
      inCidr(n, "192.88.99.0", 24) || // Deprecated 6to4
      inCidr(n, "192.168.0.0", 16) || // RFC1918
      inCidr(n, "198.18.0.0", 15) || // Benchmarking
      inCidr(n, "198.51.100.0", 24) || // TEST-NET-2
      inCidr(n, "203.0.113.0", 24) || // TEST-NET-3
      inCidr(n, "224.0.0.0", 4) || // Multicast
      inCidr(n, "240.0.0.0", 4) // Reserved/Broadcast
    );
  }

  if (net.isIPv6(ip)) {
    // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:7f00:1
    if (ip.startsWith("::ffff:")) {
      const rest = ip.slice("::ffff:".length);
      if (net.isIPv4(rest)) {
        return isBlockedIpAddress(rest);
      }
      const hexGroups = rest.split(":");
      if (hexGroups.length === 2) {
        const hi = Number.parseInt(hexGroups[0] || "0", 16);
        const lo = Number.parseInt(hexGroups[1] || "0", 16);
        const mappedIpv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpAddress(mappedIpv4);
      }
      return true;
    }

    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // fc00::/7 ULA incl. fd00:ec2::254
    if (
      ip.startsWith("fe8") ||
      ip.startsWith("fe9") ||
      ip.startsWith("fea") ||
      ip.startsWith("feb")
    ) {
      return true; // fe80::/10 link-local
    }
    if (ip.startsWith("ff")) return true; // ff00::/8 multicast
    return false;
  }

  return true;
}

export function validateExternalUrlSyntax(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new SsrfSecurityError("INVALID_URL", "URL syntax is invalid");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SsrfSecurityError(
      "UNSUPPORTED_PROTOCOL",
      `Protocol "${parsed.protocol}" is not permitted`
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfSecurityError(
      "CREDENTIALS_IN_URL",
      "Embedded credentials in discovery URLs are prohibited"
    );
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) {
    throw new SsrfSecurityError("INVALID_HOST", "URL hostname is empty");
  }

  if (
    BLOCKED_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new SsrfSecurityError(
      "BLOCKED_HOSTNAME",
      `Destination host "${host}" is blocked by SSRF policy`
    );
  }

  if (net.isIP(host) !== 0 && isBlockedIpAddress(host)) {
    throw new SsrfSecurityError(
      "BLOCKED_IP",
      `Destination IP "${host}" falls within a private, loopback, or metadata range`
    );
  }

  if (parsed.port) {
    const portNum = Number.parseInt(parsed.port, 10);
    if (portNum !== 80 && portNum !== 443) {
      throw new SsrfSecurityError(
        "BLOCKED_PORT",
        `Non-standard port "${parsed.port}" is blocked by discovery policy`
      );
    }
  }

  return parsed;
}

export async function assertDestinationPublic(
  rawUrl: string,
  dnsLookup: SafeFetchOptions["dnsLookup"] = (hostname) =>
    dns.lookup(hostname, { all: true })
): Promise<URL> {
  const parsed = validateExternalUrlSyntax(rawUrl);
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

  if (net.isIP(host) !== 0) {
    if (isBlockedIpAddress(host)) {
      throw new SsrfSecurityError(
        "BLOCKED_IP",
        `Literal IP "${host}" is blocked by SSRF policy`
      );
    }
    return parsed;
  }

  let resolved: Array<{ address: string }>;
  try {
    resolved = await dnsLookup(host);
  } catch (err) {
    throw new SsrfSecurityError(
      "DNS_RESOLUTION_FAILED",
      `DNS lookup failed for "${host}": ${err instanceof Error ? err.message : "unknown error"}`
    );
  }

  if (!resolved || resolved.length === 0) {
    throw new SsrfSecurityError(
      "DNS_EMPTY",
      `DNS returned no records for "${host}"`
    );
  }

  // Reject if ANY DNS A/AAAA record points to private/loopback/metadata IP (anti-DNS-rebinding)
  for (const record of resolved) {
    if (isBlockedIpAddress(record.address)) {
      throw new SsrfSecurityError(
        "DNS_REBIND_BLOCKED",
        `Resolved IP "${record.address}" for "${host}" is private, loopback, or cloud metadata`
      );
    }
  }

  return parsed;
}

function isAllowedContentType(
  rawContentType: string | null,
  allowedList: string[]
): { ok: boolean; normalized: string } {
  const normalized = (rawContentType ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase() ?? "";
  if (!normalized) {
    return { ok: false, normalized: "unknown" };
  }
  const ok = allowedList.some(
    (allowed) =>
      normalized === allowed || normalized.endsWith("+json") && allowed === "application/json"
  );
  return { ok, normalized };
}

async function readBodyWithLimit(
  response: Response,
  maxBytes: number
): Promise<{ body: string; byteLength: number }> {
  const contentLengthHeader = response.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new SsrfSecurityError(
        "RESPONSE_TOO_LARGE",
        `Declared response size (${declaredLength} bytes) exceeds limit of ${maxBytes} bytes`
      );
    }
  }

  if (!response.body) {
    const text = await response.text();
    const byteLength = Buffer.byteLength(text, "utf8");
    if (byteLength > maxBytes) {
      throw new SsrfSecurityError(
        "RESPONSE_TOO_LARGE",
        `Response size (${byteLength} bytes) exceeds limit of ${maxBytes} bytes`
      );
    }
    return { body: text, byteLength };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new SsrfSecurityError(
        "RESPONSE_TOO_LARGE",
        `Streamed response exceeded limit of ${maxBytes} bytes`
      );
    }
    chunks.push(value);
  }

  const combined = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  return { body: combined.toString("utf8"), byteLength: total };
}

export async function safeFetchExternal(
  initialUrl: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const allowedContentTypes =
    options.allowedContentTypes ?? DEFAULT_ALLOWED_CONTENT_TYPES;
  const fetchFn = options.fetchImpl ?? fetch;

  let currentUrl = initialUrl;
  const initialOrigin = new URL(initialUrl).origin;
  const redirectChain: string[] = [];

  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const validatedUrl = await assertDestinationPublic(
      currentUrl,
      options.dnsLookup
    );
    const sameOriginAsInitial = validatedUrl.origin === initialOrigin;

    let lastError: unknown = null;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchFn(validatedUrl.toString(), {
          method: "GET",
          redirect: "manual",
          signal: controller.signal,
          headers: {
            Accept:
              "application/json, application/vnd.oai.openapi+json, text/markdown, text/plain, text/html;q=0.8",
            "User-Agent": "MASTER_API-Discovery-Verifier/1.0 (+public-docs-only)",
            ...(sameOriginAsInitial ? options.providerHeaders : {}),
          },
        });
        clearTimeout(timer);

        // Handle HTTP redirects with destination revalidation
        if (
          response.status >= 300 &&
          response.status < 400 &&
          response.headers.get("location")
        ) {
          if (hop >= maxRedirects) {
            throw new SsrfSecurityError(
              "TOO_MANY_REDIRECTS",
              `Exceeded maximum redirect limit (${maxRedirects})`
            );
          }
          const locationHeader = response.headers.get("location")!;
          const nextUrl = new URL(locationHeader, validatedUrl).toString();
          await assertDestinationPublic(nextUrl, options.dnsLookup);
          redirectChain.push(nextUrl);
          currentUrl = nextUrl;
          break; // proceed to next hop
        }

        if (response.status >= 500 && attempt < maxRetries) {
          lastError = new Error(`Upstream HTTP ${response.status}`);
          continue;
        }

        if (!response.ok) {
          throw new SsrfSecurityError(
            "UPSTREAM_HTTP_ERROR",
            `External URL returned HTTP ${response.status}`
          );
        }

        const ctCheck = isAllowedContentType(
          response.headers.get("content-type"),
          allowedContentTypes
        );
        if (!ctCheck.ok) {
          throw new SsrfSecurityError(
            "DISALLOWED_CONTENT_TYPE",
            `Content-Type "${ctCheck.normalized}" is not allowed for discovery`
          );
        }

        const { body, byteLength } = await readBodyWithLimit(response, maxBytes);
        return {
          finalUrl: validatedUrl.toString(),
          status: response.status,
          contentType: ctCheck.normalized,
          body,
          byteLength,
          redirectChain,
          usedHttps: validatedUrl.protocol === "https:",
        };
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof SsrfSecurityError) {
          throw err;
        }
        if (err instanceof Error && err.name === "AbortError") {
          lastError = new SsrfSecurityError(
            "FETCH_TIMEOUT",
            `Request timed out after ${timeoutMs}ms`
          );
        } else {
          lastError = err;
        }
        if (attempt >= maxRetries) {
          if (lastError instanceof SsrfSecurityError) throw lastError;
          throw new SsrfSecurityError(
            "NETWORK_ERROR",
            lastError instanceof Error ? lastError.message : "Network failure"
          );
        }
      }
    }
  }

  throw new SsrfSecurityError(
    "TOO_MANY_REDIRECTS",
    `Exceeded maximum redirect limit (${maxRedirects})`
  );
}
