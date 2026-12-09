import type { CookieOptions, Response } from "express";

import { env } from "../config/env";

export const ACCESS_COOKIE_NAME = "ma_access_token";
export const REFRESH_COOKIE_NAME = "ma_refresh_token";
export const CSRF_COOKIE_NAME = "ma_csrf_token";

function baseCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  };
}

export function setAuthCookies(
  res: Response,
  tokens: {
    accessToken: string;
    refreshToken: string;
    csrfToken: string;
  }
): void {
  const refreshMaxAgeMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

  res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    ...baseCookieOptions(),
    path: "/",
    maxAge: 15 * 60 * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    ...baseCookieOptions(),
    path: "/api/v1/auth",
    maxAge: refreshMaxAgeMs,
  });

  // Readable double-submit CSRF cookie (sent back in X-CSRF-Token header by browser client)
  res.cookie(CSRF_COOKIE_NAME, tokens.csrfToken, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: refreshMaxAgeMs,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  });
  res.setHeader("X-CSRF-Token", tokens.csrfToken);
}

export function issueCsrfCookie(res: Response, csrfToken: string): void {
  const maxAgeMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: maxAgeMs,
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  });
  res.setHeader("X-CSRF-Token", csrfToken);
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, {
    ...baseCookieOptions(),
    path: "/",
  });
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...baseCookieOptions(),
    path: "/api/v1/auth",
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    ...(env.cookieDomain ? { domain: env.cookieDomain } : {}),
  });
}
