import type { ApiErrorResponse, ApiResponse } from "@/types/api";

const DEFAULT_API_BASE_URL = "http://localhost:4000/api/v1";
const DEFAULT_TIMEOUT_MS = 8000;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const LOCAL_OR_PRIVATE_HOST_RE =
  /^(localhost|127\.0\.0\.1|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2})$/i;

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  const base =
    configured && configured.length > 0 ? configured : DEFAULT_API_BASE_URL;
  const trimmed = base.replace(/\/+$/, "");

  // When running in browser on 127.0.0.1 or a local LAN IP (e.g. 192.168.56.1:3000),
  // align loopback API host to window.location.hostname so cookies & CORS match cleanly.
  if (typeof window !== "undefined" && window.location?.hostname) {
    try {
      const parsed = new URL(trimmed);
      const browserHost = window.location.hostname;
      if (
        (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
        LOCAL_OR_PRIVATE_HOST_RE.test(browserHost) &&
        parsed.hostname !== browserHost
      ) {
        parsed.hostname = browserHost;
        return parsed.toString().replace(/\/+$/, "");
      }
    } catch {
      // Keep trimmed configured value if URL parsing fails
    }
  }

  return trimmed;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|;\\s*)${escaped}=([^;]*)`).exec(
    document.cookie
  );
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    requestId?: string
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  timeoutMs?: number;
  skipAuthRefresh?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;
let memoryCsrfToken: string | null = null;
let csrfFetchInFlight: Promise<string | null> | null = null;

const CSRF_EXEMPT_PATHS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/csrf",
]);

function getActiveCsrfToken(): string | null {
  return readCookie("ma_csrf_token") ?? memoryCsrfToken;
}

function captureCsrfHeader(res: Response): void {
  const headerToken = res.headers.get("x-csrf-token")?.trim();
  if (headerToken) {
    memoryCsrfToken = headerToken;
  }
}

async function ensureCsrfToken(): Promise<string | null> {
  const existing = getActiveCsrfToken();
  if (existing) return existing;
  if (csrfFetchInFlight) return csrfFetchInFlight;

  csrfFetchInFlight = (async () => {
    try {
      const res = await fetch(`${getApiBaseUrl()}/auth/csrf`, {
        method: "GET",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      captureCsrfHeader(res);
      if (memoryCsrfToken) return memoryCsrfToken;
      const body = (await res.json().catch(() => null)) as
        | { data?: { csrfToken?: string } }
        | null;
      if (body?.data?.csrfToken) {
        memoryCsrfToken = body.data.csrfToken;
        return memoryCsrfToken;
      }
      return readCookie("ma_csrf_token");
    } catch {
      return null;
    } finally {
      csrfFetchInFlight = null;
    }
  })();

  return csrfFetchInFlight;
}

async function attemptSessionRefresh(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const csrfToken = await ensureCsrfToken();
      const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        },
      });
      captureCsrfHeader(res);
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    body,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers,
    signal,
    skipAuthRefresh = false,
    method = "GET",
    ...rest
  } = options;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${getApiBaseUrl()}${normalizedPath}`;
  const upperMethod = method.toUpperCase();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  signal?.addEventListener("abort", onExternalAbort, { once: true });

  const needsCsrf =
    MUTATING_METHODS.has(upperMethod) && !CSRF_EXEMPT_PATHS.has(normalizedPath);
  const csrfToken = needsCsrf ? await ensureCsrfToken() : null;

  try {
    const response = await fetch(url, {
      ...rest,
      method: upperMethod,
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    captureCsrfHeader(response);
    if (normalizedPath.startsWith("/auth/logout") && response.ok) {
      memoryCsrfToken = null;
    }

    if (
      response.status === 401 &&
      !skipAuthRefresh &&
      !normalizedPath.startsWith("/auth/login") &&
      !normalizedPath.startsWith("/auth/register") &&
      !normalizedPath.startsWith("/auth/refresh")
    ) {
      const refreshed = await attemptSessionRefresh();
      if (refreshed) {
        return apiRequest<T>(normalizedPath, {
          ...options,
          skipAuthRefresh: true,
        });
      }
    }

    let payload: ApiResponse<T> | null = null;
    try {
      payload = (await response.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }

    if (!response.ok || !payload || !payload.success) {
      const errorBody =
        payload && !payload.success
          ? (payload as ApiErrorResponse).error
          : undefined;
      const requestId = response.headers.get("x-request-id") ?? undefined;
      throw new ApiClientError(
        response.status,
        errorBody?.code ?? "API_REQUEST_FAILED",
        errorBody?.message ?? `Request failed with HTTP ${response.status}`,
        errorBody?.details,
        requestId
      );
    }

    return payload.data;
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiClientError(408, "REQUEST_TIMEOUT", "Backend request timed out");
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      `Unable to reach MASTER_API backend (${getApiBaseUrl()}). Verify the backend server is running and CORS allows this origin.`
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onExternalAbort);
  }
}
