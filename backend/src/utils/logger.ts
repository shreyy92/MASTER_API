import { env } from "../config/env";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEY_PATTERN =
  /password|passwd|secret|token|authorization|cookie|set-cookie|apikey|api_key|rawkey|keyhash|privatekey/i;

const SECRET_VALUE_PATTERNS: Array<[RegExp, string]> = [
  [/ma_live_[0-9a-f]{8}_[A-Za-z0-9_-]+/g, "ma_live_[REDACTED]"],
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]"],
  [/postgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@/gi, "postgresql://[REDACTED]:[REDACTED]@"],
];

export function redactString(input: string): string {
  let out = input;
  for (const [pattern, replacement] of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;

  if (typeof value === "string") {
    return redactString(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message),
    };
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        clean[key] = "[REDACTED]";
      } else {
        clean[key] = redactSensitive(val, depth + 1);
      }
    }
    return clean;
  }
  return String(value);
}

export function formatStructuredLog(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {}
): string {
  const safeMeta = redactSensitive(meta) as Record<string, unknown>;
  return JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    service: "master-api-backend",
    environment: env.NODE_ENV,
    event,
    ...safeMeta,
  });
}

function shouldLog(level: LogLevel): boolean {
  const configuredLevel = env.LOG_LEVEL ?? "info";
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[configuredLevel];
}

export const logger = {
  debug(event: string, meta: Record<string, unknown> = {}): void {
    if (!shouldLog("debug")) return;
    console.debug(formatStructuredLog("debug", event, meta));
  },
  info(event: string, meta: Record<string, unknown> = {}): void {
    if (!shouldLog("info")) return;
    console.info(formatStructuredLog("info", event, meta));
  },
  warn(event: string, meta: Record<string, unknown> = {}): void {
    if (!shouldLog("warn")) return;
    console.warn(formatStructuredLog("warn", event, meta));
  },
  error(event: string, meta: Record<string, unknown> = {}): void {
    if (!shouldLog("error")) return;
    console.error(formatStructuredLog("error", event, meta));
  },
};
