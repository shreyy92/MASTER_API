import { z } from "zod";

import { executionError } from "../../execution/errors/executionErrors";
import { routingError } from "../errors/routingErrors";
import type { CapabilityDefinition } from "../types/routingTypes";

function parseStrictCapability<T extends z.ZodRawShape>(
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

const weatherCurrentCapSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  timezone: z.string().trim().min(1).max(60).optional(),
});

const weatherForecastCapSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  forecastDays: z.coerce.number().int().min(1).max(16).optional(),
  timezone: z.string().trim().min(1).max(60).optional(),
});

const currencyRatesCapSchema = z.object({
  base: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{3}$/, "base must be a 3-letter ISO currency code")
    .optional(),
  symbols: z
    .string()
    .trim()
    .regex(
      /^[A-Za-z]{3}(,[A-Za-z]{3})*$/,
      "symbols must be comma-separated 3-letter ISO codes"
    )
    .optional(),
});

const countryDetailsCapSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z]{2,3}$/, "code must be a 2 or 3 letter ISO country code"),
});

const emptyCapSchema = z.object({});

export const REGISTERED_CAPABILITIES: Record<string, CapabilityDefinition> = {
  "weather.current": {
    capability: "weather.current",
    description:
      "Retrieve normalized real-time temperature, wind speed, and relative humidity for geographic coordinates.",
    idempotent: true,
    outputContract: [
      "latitude",
      "longitude",
      "temperature",
      "temperatureUnit",
      "windSpeed",
      "relativeHumidity",
    ],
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
        description: "Optional IANA timezone name or auto",
        example: "auto",
      },
    ],
    validateCapabilityParams: (params) =>
      parseStrictCapability(weatherCurrentCapSchema, params),
    bindings: [
      {
        catalogSlug: "open-meteo-weather-forecast",
        providerSlug: "open-meteo",
        operation: "current-weather",
        idempotent: true,
        mapParameters: (params) => ({
          latitude: params.latitude,
          longitude: params.longitude,
          ...(params.timezone ? { timezone: params.timezone } : {}),
        }),
      },
      {
        catalogSlug: "openweathermap-current-weather",
        providerSlug: "openweathermap",
        operation: "current-weather-by-city",
        idempotent: true,
        mapParameters: (params) => ({
          latitude: params.latitude,
          longitude: params.longitude,
          units: "metric",
        }),
      },
    ],
  },

  "weather.forecast": {
    capability: "weather.forecast",
    description:
      "Retrieve multi-day daily high/low temperatures and precipitation forecast series.",
    idempotent: true,
    outputContract: [
      "latitude",
      "longitude",
      "dates",
      "temperatureMax",
      "temperatureMin",
      "precipitationSum",
    ],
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
        description: "Forecast horizon in days (1 to 16)",
        example: 3,
      },
      {
        name: "timezone",
        type: "string",
        required: false,
        description: "Optional timezone string",
        example: "GMT",
      },
    ],
    validateCapabilityParams: (params) =>
      parseStrictCapability(weatherForecastCapSchema, params),
    bindings: [
      {
        catalogSlug: "open-meteo-weather-forecast",
        providerSlug: "open-meteo",
        operation: "daily-forecast",
        idempotent: true,
        mapParameters: (params) => ({ ...params }),
      },
    ],
  },

  "currency.latest-rates": {
    capability: "currency.latest-rates",
    description:
      "Retrieve reference foreign exchange conversion rates for a base currency.",
    idempotent: true,
    outputContract: ["baseCurrency", "referenceDate", "rates", "currencyCount"],
    parameters: [
      {
        name: "base",
        type: "string",
        required: false,
        description: "3-letter ISO base currency (defaults to EUR)",
        example: "USD",
      },
      {
        name: "symbols",
        type: "string",
        required: false,
        description: "Comma-separated 3-letter target currency codes",
        example: "EUR,GBP,INR",
      },
    ],
    validateCapabilityParams: (params) =>
      parseStrictCapability(currencyRatesCapSchema, params),
    bindings: [
      {
        catalogSlug: "frankfurter-latest-rates",
        providerSlug: "frankfurter",
        operation: "latest-rates",
        idempotent: true,
        mapParameters: (params) => ({ ...params }),
      },
    ],
  },

  "country.details": {
    capability: "country.details",
    description:
      "Retrieve country metadata, capital, population, currencies, and languages by ISO alpha-2/3 code.",
    idempotent: true,
    outputContract: ["commonName", "officialName", "iso2", "iso3", "capital", "population"],
    parameters: [
      {
        name: "code",
        type: "string",
        required: true,
        description: "2 or 3 letter ISO country code",
        example: "DE",
      },
    ],
    validateCapabilityParams: (params) =>
      parseStrictCapability(countryDetailsCapSchema, params),
    bindings: [
      {
        catalogSlug: "rest-countries-all",
        providerSlug: "rest-countries",
        operation: "country-by-code",
        idempotent: true,
        mapParameters: (params) => ({ code: params.code }),
      },
    ],
  },

  "country.list": {
    capability: "country.list",
    description: "Retrieve compact directory summary across countries.",
    idempotent: true,
    outputContract: ["count", "returnedCount", "countries"],
    parameters: [],
    validateCapabilityParams: (params) =>
      parseStrictCapability(emptyCapSchema, params),
    bindings: [
      {
        catalogSlug: "rest-countries-all",
        providerSlug: "rest-countries",
        operation: "list-countries",
        idempotent: true,
        mapParameters: () => ({}),
      },
    ],
  },

  "network.public-ip": {
    capability: "network.public-ip",
    description: "Resolve the public egress IP address of the executing gateway.",
    idempotent: true,
    outputContract: ["egressIp", "ipVersion"],
    parameters: [],
    validateCapabilityParams: (params) =>
      parseStrictCapability(emptyCapSchema, params),
    bindings: [
      {
        catalogSlug: "ipify-public-ip",
        providerSlug: "ipify",
        operation: "public-ip-lookup",
        idempotent: true,
        mapParameters: () => ({}),
      },
    ],
  },
};

export class CapabilityMatchingService {
  public getCapabilityOrThrow(capabilityId: string): CapabilityDefinition {
    const def = REGISTERED_CAPABILITIES[capabilityId.trim()];
    if (!def) {
      throw routingError(
        400,
        "UNSUPPORTED_CAPABILITY",
        `Capability "${capabilityId}" is not registered or supported for routing`
      );
    }
    return def;
  }

  public listCapabilities(): Array<{
    capability: string;
    description: string;
    idempotent: boolean;
    outputContract: string[];
    parameters: CapabilityDefinition["parameters"];
    compatibleProviders: Array<{
      catalogSlug: string;
      providerSlug: string;
      operation: string;
    }>;
  }> {
    return Object.values(REGISTERED_CAPABILITIES).map((def) => ({
      capability: def.capability,
      description: def.description,
      idempotent: def.idempotent,
      outputContract: def.outputContract,
      parameters: def.parameters,
      compatibleProviders: def.bindings.map((b) => ({
        catalogSlug: b.catalogSlug,
        providerSlug: b.providerSlug,
        operation: b.operation,
      })),
    }));
  }
}
