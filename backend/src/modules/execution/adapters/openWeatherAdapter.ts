import { executionError } from "../errors/executionErrors";
import {
  executeSafeProviderGet,
  sanitizeSecretFromText,
} from "../security/executionSecurity";
import type {
  ProviderAdapter,
  ProviderExecutionContext,
  ProviderExecutionRequest,
  ProviderExecutionResult,
} from "../types/executionTypes";

interface OpenWeatherResponse {
  name?: string;
  sys?: { country?: string };
  coord?: { lat?: number; lon?: number };
  main?: { temp?: number; feels_like?: number; humidity?: number; pressure?: number };
  wind?: { speed?: number };
  weather?: Array<{ main?: string; description?: string }>;
}

export class OpenWeatherAdapter implements ProviderAdapter {
  public readonly providerSlug = "openweathermap";

  public supports(operation: string): boolean {
    return operation === "current-weather-by-city";
  }

  public async execute(
    request: ProviderExecutionRequest,
    context: ProviderExecutionContext
  ): Promise<ProviderExecutionResult> {
    if (!context.resolvedSecret) {
      throw executionError(
        503,
        "PROVIDER_NOT_CONFIGURED",
        "OpenWeatherMap provider credential (OPENWEATHER_API_KEY) is not configured on the server"
      );
    }

    const city =
      typeof request.parameters.city === "string"
        ? request.parameters.city.trim()
        : null;
    const lat =
      typeof request.parameters.latitude === "number"
        ? request.parameters.latitude
        : null;
    const lon =
      typeof request.parameters.longitude === "number"
        ? request.parameters.longitude
        : null;
    const units =
      typeof request.parameters.units === "string"
        ? request.parameters.units
        : "metric";

    const url = new URL("/data/2.5/weather", context.config.allowedBaseUrl);
    if (city) {
      url.searchParams.set("q", city);
    } else if (lat !== null && lon !== null) {
      url.searchParams.set("lat", String(lat));
      url.searchParams.set("lon", String(lon));
    }
    url.searchParams.set("units", units);
    url.searchParams.set("appid", context.resolvedSecret);

    const { result, retryCount } = await executeSafeProviderGet({
      url: url.toString(),
      timeoutMs: context.operationConfig.timeoutMs,
      maxRetries: context.operationConfig.maxRetries,
      idempotent: context.operationConfig.idempotent,
      resolvedSecret: context.resolvedSecret,
      safeFetchOptions: context.safeFetchOptions,
    });

    let parsed: OpenWeatherResponse;
    try {
      parsed = JSON.parse(result.body) as OpenWeatherResponse;
    } catch {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        sanitizeSecretFromText(
          "OpenWeatherMap returned invalid JSON",
          context.resolvedSecret
        )
      );
    }

    if (!parsed || typeof parsed.main?.temp !== "number") {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "OpenWeatherMap response missing primary weather measurements"
      );
    }

    return {
      normalizedData: {
        location: parsed.name ?? city,
        countryCode: parsed.sys?.country ?? null,
        latitude: parsed.coord?.lat ?? lat,
        longitude: parsed.coord?.lon ?? lon,
        temperature: parsed.main.temp,
        temperatureUnit: units === "imperial" ? "°F" : units === "standard" ? "K" : "°C",
        feelsLike: parsed.main.feels_like ?? null,
        relativeHumidity: parsed.main.humidity ?? null,
        humidity: parsed.main.humidity ?? null,
        windSpeed: parsed.wind?.speed ?? null,
        condition: parsed.weather?.[0]?.description ?? parsed.weather?.[0]?.main ?? null,
        units,
      },
      // Never include request URLs/secrets; raw payload excludes secrets
      rawProviderResponse: request.includeRaw ? parsed : undefined,
      upstreamStatus: result.status,
      retryCount,
      executedUrlHost: url.hostname,
    };
  }
}
