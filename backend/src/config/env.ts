import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const PLACEHOLDER_SECRET_PATTERNS = [
  "replace-with",
  "changeme",
  "your-secret",
  "example-secret",
];

function looksLikePlaceholderSecret(secret: string): boolean {
  const lower = secret.toLowerCase();
  return PLACEHOLDER_SECRET_PATTERNS.some((pattern) => lower.includes(pattern));
}

const booleanFlagSchema = z
  .enum(["true", "false", "1", "0"])
  .transform((v) => v === "true" || v === "1");

const rawEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().trim().min(1).default("0.0.0.0"),
  TRUST_PROXY: z.string().trim().default("0"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:3000,http://127.0.0.1:3000"),
  CORS_ALLOW_LOCAL_LAN: booleanFlagSchema.default("false"),
  REQUEST_BODY_LIMIT: z.string().min(1).default("100kb"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  DATABASE_URL: z
    .string()
    .min(1, "DATABASE_URL is required")
    .refine(
      (val) =>
        val.startsWith("postgresql://") || val.startsWith("postgres://"),
      "DATABASE_URL must be a valid PostgreSQL connection string"
    ),
  DATABASE_TEST_URL: z
    .string()
    .optional()
    .refine(
      (val) =>
        !val ||
        val.trim().length === 0 ||
        val.startsWith("postgresql://") ||
        val.startsWith("postgres://"),
      "DATABASE_TEST_URL must be a valid PostgreSQL connection string"
    ),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_ACCESS_TTL: z.string().min(2).default("15m"),
  REFRESH_TOKEN_SECRET: z
    .string()
    .min(32, "REFRESH_TOKEN_SECRET must be at least 32 characters"),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  API_KEY_HMAC_SECRET: z
    .string()
    .min(32, "API_KEY_HMAC_SECRET must be at least 32 characters"),
  PROVIDER_CREDENTIAL_ENCRYPTION_KEY: z.string().optional(),
  PASSWORD_RESET_SECRET: z
    .string()
    .min(32, "PASSWORD_RESET_SECRET must be at least 32 characters"),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(15),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SECURE: booleanFlagSchema.optional(),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  RATE_LIMIT_STORE: z.enum(["memory", "redis"]).default("memory"),
  REDIS_URL: z.string().optional(),
  RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().min(1000).default(15 * 60 * 1000),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(1).default(25),
  RATE_LIMIT_RESET_MAX: z.coerce.number().int().min(1).default(8),
  RATE_LIMIT_KEY_MAX: z.coerce.number().int().min(1).default(15),
  RATE_LIMIT_EXECUTION_WINDOW_MS: z.coerce.number().int().min(1000).default(60 * 1000),
  RATE_LIMIT_EXECUTION_MAX: z.coerce.number().int().min(1).default(60),
  RATE_LIMIT_DISCOVERY_MAX: z.coerce.number().int().min(1).default(120),
  RATE_LIMIT_GENERAL_MAX: z.coerce.number().int().min(1).default(300),
  EXECUTION_DEFAULT_TIMEOUT_MS: z.coerce.number().int().min(500).max(30000).default(8000),
  EXECUTION_MAX_RESPONSE_BYTES: z.coerce.number().int().min(1024).max(10_485_760).default(1_048_576),
  AUTO_DISCOVERY_REFRESH_INTERVAL_MS: z.coerce.number().int().min(0).max(86_400_000).optional(),
});

export function parseBackendEnv(rawInput: NodeJS.ProcessEnv) {
  const parsed = rawEnvSchema.safeParse(rawInput);

  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid backend environment configuration: ${formatted}`);
  }

  const data = parsed.data;
  const isProduction = data.NODE_ENV === "production";
  const isTest = data.NODE_ENV === "test";

  const corsOrigins = data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  if (corsOrigins.length === 0) {
    throw new Error(
      "Invalid backend environment configuration: CORS_ORIGIN must include at least one allowed origin"
    );
  }

  const cookieSecure = data.COOKIE_SECURE ?? isProduction;
  if (data.COOKIE_SAME_SITE === "none" && !cookieSecure) {
    throw new Error(
      "Invalid backend environment configuration: COOKIE_SAME_SITE=none requires COOKIE_SECURE=true"
    );
  }

  if (data.RATE_LIMIT_STORE === "redis" && (!data.REDIS_URL || !data.REDIS_URL.trim())) {
    throw new Error(
      "Invalid backend environment configuration: REDIS_URL is required when RATE_LIMIT_STORE=redis"
    );
  }

  if (isProduction) {
    const secretChecks: Array<[string, string]> = [
      ["JWT_ACCESS_SECRET", data.JWT_ACCESS_SECRET],
      ["REFRESH_TOKEN_SECRET", data.REFRESH_TOKEN_SECRET],
      ["API_KEY_HMAC_SECRET", data.API_KEY_HMAC_SECRET],
      ["PASSWORD_RESET_SECRET", data.PASSWORD_RESET_SECRET],
    ];
    for (const [name, value] of secretChecks) {
      if (looksLikePlaceholderSecret(value)) {
        throw new Error(
          `Invalid production environment: ${name} appears to contain a placeholder value`
        );
      }
    }
    if (data.JWT_ACCESS_SECRET === data.REFRESH_TOKEN_SECRET) {
      throw new Error(
        "Invalid production environment: JWT_ACCESS_SECRET and REFRESH_TOKEN_SECRET must be distinct"
      );
    }
    for (const origin of corsOrigins) {
      if (origin === "*" || origin.includes("localhost") || origin.includes("127.0.0.1")) {
        throw new Error(
          `Invalid production environment: unsafe CORS_ORIGIN "${origin}" is disallowed in production`
        );
      }
      if (!origin.startsWith("https://")) {
        throw new Error(
          `Invalid production environment: production CORS_ORIGIN "${origin}" must use https://`
        );
      }
    }
  }

  const numericProxy = Number.parseInt(data.TRUST_PROXY, 10);
  const trustProxy: boolean | number | string =
    data.TRUST_PROXY === "true"
      ? true
      : data.TRUST_PROXY === "false" || data.TRUST_PROXY === "0"
        ? false
        : Number.isFinite(numericProxy)
          ? numericProxy
          : data.TRUST_PROXY;

  return {
    ...data,
    isProduction,
    isTest,
    trustProxy,
    cookieSecure,
    cookieSameSite: data.COOKIE_SAME_SITE,
    allowLocalLanCors: !isProduction && data.CORS_ALLOW_LOCAL_LAN,
    autoDiscoveryRefreshIntervalMs:
      data.AUTO_DISCOVERY_REFRESH_INTERVAL_MS ?? (isTest ? 0 : 15 * 60 * 1000),
    cookieDomain:
      data.COOKIE_DOMAIN && data.COOKIE_DOMAIN.trim().length > 0
        ? data.COOKIE_DOMAIN.trim()
        : undefined,
    corsOrigins,
  };
}

export const env = parseBackendEnv(process.env);
export type BackendEnv = typeof env;
