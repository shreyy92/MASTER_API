import {
  assertDestinationPublic,
  safeFetchExternal,
  SsrfSecurityError,
} from "../../discovery/security/ssrfGuard";
import type { SafeFetchOptions, SafeFetchResult } from "../../discovery/types/discoveryTypes";
import { executionError } from "../errors/executionErrors";

const FORBIDDEN_HEADER_NAMES = new Set([
  "authorization",
  "proxy-authorization",
  "cookie",
  "set-cookie",
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "te",
  "trailer",
  "upgrade",
  "x-api-key",
  "x-forwarded-for",
  "x-real-ip",
]);

const CRLF_OR_NULL_RE = /[\r\n\0]/;

export function sanitizeDeveloperHeaders(
  rawHeaders: Record<string, string> | undefined
): Record<string, string> {
  if (!rawHeaders) return {};

  const sanitized: Record<string, string> = {};
  for (const [rawKey, rawVal] of Object.entries(rawHeaders)) {
    const key = rawKey.trim().toLowerCase();
    if (!key) continue;

    if (CRLF_OR_NULL_RE.test(rawKey) || CRLF_OR_NULL_RE.test(rawVal)) {
      throw executionError(
        400,
        "INVALID_PARAMETERS",
        `Header "${rawKey}" contains illegal newline or null characters`
      );
    }

    if (!/^[a-z0-9-]+$/.test(key)) {
      throw executionError(
        400,
        "INVALID_PARAMETERS",
        `Header name "${rawKey}" contains invalid characters`
      );
    }

    if (FORBIDDEN_HEADER_NAMES.has(key)) {
      throw executionError(
        400,
        "INVALID_PARAMETERS",
        `Header "${rawKey}" cannot be supplied or overridden by callers`
      );
    }

    sanitized[key] = rawVal.trim().slice(0, 512);
  }

  return sanitized;
}

export function sanitizeSecretFromText(
  text: string,
  secret: string | null | undefined
): string {
  if (!secret || secret.length < 4) return text;
  return text.split(secret).join("[REDACTED]");
}

interface BucketWindow {
  count: number;
  resetAt: number;
}

export class ExecutionRateLimiter {
  private readonly keyBuckets = new Map<string, BucketWindow>();
  private readonly providerBuckets = new Map<string, BucketWindow>();

  public checkAndConsume(options: {
    apiKeyId: string;
    providerSlug: string;
    perKeyLimitPerMinute: number;
    perProviderLimitPerMinute: number;
    skipKeyRateLimit?: boolean;
    nowMs?: number;
  }): void {
    const now = options.nowMs ?? Date.now();
    if (!options.skipKeyRateLimit) {
      this.consumeBucket(
        this.keyBuckets,
        options.apiKeyId,
        options.perKeyLimitPerMinute,
        now,
        "Developer API key execution rate limit exceeded"
      );
    }
    this.consumeBucket(
      this.providerBuckets,
      options.providerSlug,
      options.perProviderLimitPerMinute,
      now,
      `Shared quota protection triggered for provider "${options.providerSlug}"`
    );
  }

  private consumeBucket(
    store: Map<string, BucketWindow>,
    key: string,
    limit: number,
    now: number,
    message: string
  ): void {
    const existing = store.get(key);
    if (!existing || existing.resetAt <= now) {
      store.set(key, { count: 1, resetAt: now + 60_000 });
      return;
    }

    if (existing.count >= limit) {
      throw executionError(429, "TOO_MANY_REQUESTS", message, {
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      });
    }

    existing.count += 1;
  }
}

export async function executeSafeProviderGet(options: {
  url: string;
  timeoutMs: number;
  maxRetries: number;
  idempotent: boolean;
  resolvedSecret?: string | null;
  safeFetchOptions?: SafeFetchOptions;
}): Promise<{ result: SafeFetchResult; retryCount: number }> {
  const maxBytes = Number.parseInt(
    process.env.EXECUTION_MAX_RESPONSE_BYTES ?? "1048576",
    10
  );

  // Explicit pre-flight SSRF check before any upstream call
  try {
    await assertDestinationPublic(options.url, options.safeFetchOptions?.dnsLookup);
  } catch (err) {
    if (err instanceof SsrfSecurityError) {
      throw executionError(
        403,
        "CATALOG_ENTRY_NOT_APPROVED",
        sanitizeSecretFromText(err.message, options.resolvedSecret)
      );
    }
    throw err;
  }

  const allowedRetries = options.idempotent ? Math.min(options.maxRetries, 2) : 0;
  let retryCount = 0;

  for (let attempt = 0; attempt <= allowedRetries; attempt += 1) {
    try {
      const fetchResult = await safeFetchExternal(options.url, {
        ...options.safeFetchOptions,
        timeoutMs: options.safeFetchOptions?.timeoutMs ?? options.timeoutMs,
        maxBytes:
          options.safeFetchOptions?.maxBytes ??
          (Number.isFinite(maxBytes) ? maxBytes : 1_048_576),
        maxRedirects: 2,
        // Handle retry loop explicitly below for backoff and retryCount tracking
        maxRetries: 0,
        allowedContentTypes: [
          "application/json",
          "text/plain",
        ],
      });

      return { result: fetchResult, retryCount };
    } catch (err) {
      const ssrfErr = err instanceof SsrfSecurityError ? err : null;

      // Never retry auth errors (401/403), rate limits (429), validation (400), or SSRF policy blocks
      if (ssrfErr?.code === "UPSTREAM_HTTP_ERROR") {
        if (ssrfErr.message.includes("HTTP 401") || ssrfErr.message.includes("HTTP 403")) {
          throw executionError(
            502,
            "PROVIDER_AUTHENTICATION_FAILED",
            "External provider rejected configured credentials"
          );
        }
        if (ssrfErr.message.includes("HTTP 429")) {
          throw executionError(
            429,
            "PROVIDER_RATE_LIMITED",
            "External provider rate limit reached"
          );
        }
        if (
          ssrfErr.message.includes("HTTP 400") ||
          ssrfErr.message.includes("HTTP 404") ||
          ssrfErr.message.includes("HTTP 422")
        ) {
          throw executionError(
            400,
            "INVALID_PARAMETERS",
            "External provider rejected request parameters"
          );
        }
      }

      if (
        ssrfErr &&
        (ssrfErr.code.includes("BLOCKED") ||
          ssrfErr.code === "DNS_REBIND_BLOCKED" ||
          ssrfErr.code === "DISALLOWED_CONTENT_TYPE" ||
          ssrfErr.code === "RESPONSE_TOO_LARGE" ||
          ssrfErr.code === "TOO_MANY_REDIRECTS")
      ) {
        throw executionError(
          502,
          "PROVIDER_INVALID_RESPONSE",
          sanitizeSecretFromText(ssrfErr.message, options.resolvedSecret)
        );
      }

      const isTransient =
        ssrfErr?.code === "FETCH_TIMEOUT" ||
        ssrfErr?.code === "NETWORK_ERROR" ||
        ssrfErr?.code === "UPSTREAM_HTTP_ERROR";

      if (!isTransient || attempt >= allowedRetries) {
        if (ssrfErr?.code === "FETCH_TIMEOUT") {
          throw executionError(
            504,
            "PROVIDER_TIMEOUT",
            `External provider request timed out after ${options.timeoutMs}ms`
          );
        }
        throw executionError(
          502,
          "PROVIDER_UNAVAILABLE",
          "External provider is temporarily unavailable"
        );
      }

      retryCount += 1;
      const delayMs = process.env.NODE_ENV === "test" ? 5 : 150 * 2 ** (attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw executionError(
    502,
    "PROVIDER_UNAVAILABLE",
    "External provider execution exhausted retries"
  );
}
