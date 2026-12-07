import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:3000"),
  REQUEST_BODY_LIMIT: z.string().min(1).default("100kb"),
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
  PASSWORD_RESET_SECRET: z
    .string()
    .min(32, "PASSWORD_RESET_SECRET must be at least 32 characters"),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(15),
  COOKIE_DOMAIN: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = parsed.error.issues
    .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid backend environment configuration: ${formatted}`);
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === "production",
  isTest: parsed.data.NODE_ENV === "test",
  cookieDomain:
    parsed.data.COOKIE_DOMAIN && parsed.data.COOKIE_DOMAIN.trim().length > 0
      ? parsed.data.COOKIE_DOMAIN.trim()
      : undefined,
  corsOrigins: parsed.data.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
