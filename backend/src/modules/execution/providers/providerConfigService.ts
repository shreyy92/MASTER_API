import { z } from "zod";

import { executionError } from "../errors/executionErrors";
import type { TrustedCatalogExecutionConfig } from "../types/executionTypes";

function parseStrict<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  params: Record<string, unknown>
): Record<string, unknown> {
  const result = schema.strict().safeParse(params);
  if (!result.success) {
    throw executionError(
      400,
      "INVALID_PARAMETERS",
      result.error.issues
        .map((i) => `${i.path.join(".") || "parameters"}: ${i.message}`)
        .join("; "),
      result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      }))
    );
  }
  return result.data as Record<string, unknown>;
}

const openMeteoCurrentSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  timezone: z.string().trim().min(1).max(60).optional(),
});

const openMeteoForecastSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  forecastDays: z.coerce.number().int().min(1).max(16).optional(),
  timezone: z.string().trim().min(1).max(60).optional(),
});

const frankfurterLatestSchema = z.object({
  base: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "Currency code must be a 3-letter ISO code")
    .optional(),
  symbols: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z]{3}(,[A-Za-z]{3})*$/,
      "symbols must be comma-separated 3-letter ISO currency codes"
    )
    .optional(),
});

const restCountryCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2,3}$/, "code must be a 2 or 3 letter ISO country code"),
});

const emptyObjectSchema = z.object({});

const openWeatherCitySchema = z
  .object({
    city: z.string().trim().min(1).max(100).optional(),
    latitude: z.coerce.number().min(-90).max(90).optional(),
    longitude: z.coerce.number().min(-180).max(180).optional(),
    units: z.enum(["metric", "imperial", "standard"]).optional(),
  })
  .refine(
    (data) =>
      Boolean(data.city) ||
      (typeof data.latitude === "number" && typeof data.longitude === "number"),
    {
      message: "Provide either city or both latitude and longitude",
    }
  );

const DEFAULT_TIMEOUT = Number.parseInt(
  process.env.EXECUTION_DEFAULT_TIMEOUT_MS ?? "8000",
  10
);
const SAFE_TIMEOUT = Number.isFinite(DEFAULT_TIMEOUT) ? DEFAULT_TIMEOUT : 8000;

export const TRUSTED_CATALOG_EXECUTION_CONFIGS: Record<
  string,
  TrustedCatalogExecutionConfig
> = {
  "open-meteo-weather-forecast": {
    catalogSlug: "open-meteo-weather-forecast",
    providerSlug: "open-meteo",
    allowedBaseUrl: "https://api.open-meteo.com",
    credential: { type: "NONE" },
    perKeyLimitPerMinute: 30,
    perProviderLimitPerMinute: 120,
    operations: {
      "current-weather": {
        operation: "current-weather",
        label: "Current Weather Observation",
        description:
          "Fetch current temperature, wind speed, relative humidity, and weather code by coordinates.",
        method: "GET",
        endpointPath: "/v1/forecast",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [
          {
            name: "latitude",
            type: "number",
            required: true,
            description: "WGS84 latitude (-90 to 90)",
            example: 28.6139,
          },
          {
            name: "longitude",
            type: "number",
            required: true,
            description: "WGS84 longitude (-180 to 180)",
            example: 77.209,
          },
          {
            name: "timezone",
            type: "string",
            required: false,
            description: "IANA timezone or auto",
            example: "auto",
          },
        ],
        validateParams: (params) => parseStrict(openMeteoCurrentSchema, params),
      },
      "daily-forecast": {
        operation: "daily-forecast",
        label: "Daily Weather Forecast",
        description:
          "Fetch multi-day daily max/min temperatures and precipitation forecast.",
        method: "GET",
        endpointPath: "/v1/forecast",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [
          {
            name: "latitude",
            type: "number",
            required: true,
            description: "WGS84 latitude (-90 to 90)",
            example: 52.52,
          },
          {
            name: "longitude",
            type: "number",
            required: true,
            description: "WGS84 longitude (-180 to 180)",
            example: 13.41,
          },
          {
            name: "forecastDays",
            type: "number",
            required: false,
            description: "Number of forecast days (1 to 16)",
            example: 3,
          },
          {
            name: "timezone",
            type: "string",
            required: false,
            description: "IANA timezone or auto",
            example: "GMT",
          },
        ],
        validateParams: (params) => parseStrict(openMeteoForecastSchema, params),
      },
    },
  },

  "frankfurter-latest-rates": {
    catalogSlug: "frankfurter-latest-rates",
    providerSlug: "frankfurter",
    allowedBaseUrl: "https://api.frankfurter.dev",
    credential: { type: "NONE" },
    perKeyLimitPerMinute: 30,
    perProviderLimitPerMinute: 120,
    operations: {
      "latest-rates": {
        operation: "latest-rates",
        label: "Latest FX Exchange Rates",
        description:
          "Retrieve European Central Bank reference foreign exchange rates.",
        method: "GET",
        endpointPath: "/v1/latest",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [
          {
            name: "base",
            type: "string",
            required: false,
            description: "3-letter base currency code (defaults to EUR)",
            example: "USD",
          },
          {
            name: "symbols",
            type: "string",
            required: false,
            description: "Comma-separated target currency codes",
            example: "EUR,GBP,INR",
          },
        ],
        validateParams: (params) => parseStrict(frankfurterLatestSchema, params),
      },
    },
  },

  "rest-countries-all": {
    catalogSlug: "rest-countries-all",
    providerSlug: "rest-countries",
    allowedBaseUrl: "https://restcountries.com",
    credential: { type: "NONE" },
    perKeyLimitPerMinute: 25,
    perProviderLimitPerMinute: 90,
    operations: {
      "country-by-code": {
        operation: "country-by-code",
        label: "Country Lookup by ISO Code",
        description:
          "Retrieve normalized capital, population, currencies, and languages by ISO alpha-2/3 code.",
        method: "GET",
        endpointPath: "/v3.1/alpha/{code}",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [
          {
            name: "code",
            type: "string",
            required: true,
            description: "2 or 3 letter ISO country code",
            example: "DE",
          },
        ],
        validateParams: (params) => parseStrict(restCountryCodeSchema, params),
      },
      "list-countries": {
        operation: "list-countries",
        label: "Country Directory Summary",
        description:
          "Retrieve normalized directory summary of countries using field projection.",
        method: "GET",
        endpointPath: "/v3.1/all",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [],
        validateParams: (params) => parseStrict(emptyObjectSchema, params),
      },
    },
  },

  "ipify-public-ip": {
    catalogSlug: "ipify-public-ip",
    providerSlug: "ipify",
    allowedBaseUrl: "https://api.ipify.org",
    credential: { type: "NONE" },
    perKeyLimitPerMinute: 30,
    perProviderLimitPerMinute: 120,
    operations: {
      "public-ip-lookup": {
        operation: "public-ip-lookup",
        label: "Public Gateway Egress IP",
        description:
          "Return the public IP address of the executing MASTER_API gateway instance.",
        method: "GET",
        endpointPath: "/",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [],
        validateParams: (params) => parseStrict(emptyObjectSchema, params),
      },
    },
  },

  "openweathermap-current-weather": {
    catalogSlug: "openweathermap-current-weather",
    providerSlug: "openweathermap",
    allowedBaseUrl: "https://api.openweathermap.org",
    credential: {
      type: "API_KEY_QUERY",
      envVarName: "OPENWEATHER_API_KEY",
      headerOrQueryName: "appid",
    },
    perKeyLimitPerMinute: 20,
    perProviderLimitPerMinute: 50,
    operations: {
      "current-weather-by-city": {
        operation: "current-weather-by-city",
        label: "Current Weather by City",
        description:
          "Fetch city weather observations via server-configured OpenWeather API key.",
        method: "GET",
        endpointPath: "/data/2.5/weather",
        idempotent: true,
        cacheable: false,
        cacheTtlSeconds: 0,
        timeoutMs: SAFE_TIMEOUT,
        maxRetries: 1,
        parameters: [
          {
            name: "city",
            type: "string",
            required: true,
            description: "City name (optionally with country code, e.g. London,UK)",
            example: "London",
          },
          {
            name: "units",
            type: "string",
            required: false,
            description: "metric, imperial, or standard",
            example: "metric",
          },
        ],
        validateParams: (params) => {
          const result = openWeatherCitySchema.safeParse(params);
          if (!result.success) {
            throw executionError(
              400,
              "INVALID_PARAMETERS",
              result.error.issues
                .map((i) => `${i.path.join(".") || "parameters"}: ${i.message}`)
                .join("; ")
            );
          }
          const allowedKeys = new Set(["city", "latitude", "longitude", "units"]);
          const unknownKey = Object.keys(params).find((k) => !allowedKeys.has(k));
          if (unknownKey) {
            throw executionError(
              400,
              "INVALID_PARAMETERS",
              `Unrecognized parameter key: "${unknownKey}"`
            );
          }
          return result.data as Record<string, unknown>;
        },
      },
    },
  },
};

export interface SecretResolver {
  (envVarName: string): string | null;
}

export const defaultSecretResolver: SecretResolver = (envVarName) => {
  const value = process.env[envVarName];
  return value && value.trim().length > 0 ? value.trim() : null;
};

export class ProviderConfigurationService {
  private readonly secretResolver: SecretResolver;

  constructor(secretResolver: SecretResolver = defaultSecretResolver) {
    this.secretResolver = secretResolver;
  }

  public getConfigOrThrow(catalogSlug: string): TrustedCatalogExecutionConfig {
    const config = TRUSTED_CATALOG_EXECUTION_CONFIGS[catalogSlug];
    if (!config) {
      throw executionError(
        400,
        "UNSUPPORTED_OPERATION",
        `Catalogue entry "${catalogSlug}" is not enabled for execution yet`
      );
    }
    return config;
  }

  public getOperationOrThrow(
    config: TrustedCatalogExecutionConfig,
    operation: string
  ) {
    const op = config.operations[operation];
    if (!op) {
      throw executionError(
        400,
        "UNSUPPORTED_OPERATION",
        `Operation "${operation}" is not supported for "${config.catalogSlug}"`
      );
    }
    return op;
  }

  public isCredentialConfigured(config: TrustedCatalogExecutionConfig): boolean {
    if (config.credential.type === "NONE") return true;
    if (!config.credential.envVarName) return false;
    return this.secretResolver(config.credential.envVarName) !== null;
  }

  public resolveCredentialOrThrow(
    config: TrustedCatalogExecutionConfig
  ): string | null {
    if (config.credential.type === "NONE") {
      return null;
    }
    if (!config.credential.envVarName) {
      throw executionError(
        503,
        "PROVIDER_NOT_CONFIGURED",
        `Provider "${config.providerSlug}" credential mapping is not configured`
      );
    }
    const secret = this.secretResolver(config.credential.envVarName);
    if (!secret) {
      throw executionError(
        503,
        "PROVIDER_NOT_CONFIGURED",
        `Provider "${config.providerSlug}" credential is not configured on the server`
      );
    }
    return secret;
  }

  public listConfiguredCatalogSlugs(): string[] {
    return Object.keys(TRUSTED_CATALOG_EXECUTION_CONFIGS);
  }
}
