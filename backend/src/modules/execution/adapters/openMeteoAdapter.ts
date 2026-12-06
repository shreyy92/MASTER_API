import { executionError } from "../errors/executionErrors";
import { executeSafeProviderGet } from "../security/executionSecurity";
import type {
  ProviderAdapter,
  ProviderExecutionContext,
  ProviderExecutionRequest,
  ProviderExecutionResult,
} from "../types/executionTypes";

interface OpenMeteoResponse {
  latitude?: number;
  longitude?: number;
  timezone?: string;
  elevation?: number;
  current_units?: Record<string, string>;
  current?: {
    time?: string;
    temperature_2m?: number;
    wind_speed_10m?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
  };
  daily?: Record<string, unknown[]>;
  error?: boolean;
  reason?: string;
}

export class OpenMeteoAdapter implements ProviderAdapter {
  public readonly providerSlug = "open-meteo";

  public supports(operation: string): boolean {
    return operation === "current-weather" || operation === "daily-forecast";
  }

  public async execute(
    request: ProviderExecutionRequest,
    context: ProviderExecutionContext
  ): Promise<ProviderExecutionResult> {
    const lat = Number(request.parameters.latitude);
    const lon = Number(request.parameters.longitude);
    const timezone =
      typeof request.parameters.timezone === "string"
        ? request.parameters.timezone
        : "auto";

    const url = new URL("/v1/forecast", context.config.allowedBaseUrl);
    url.searchParams.set("latitude", String(lat));
    url.searchParams.set("longitude", String(lon));
    url.searchParams.set("timezone", timezone);

    if (request.operation === "current-weather") {
      url.searchParams.set(
        "current",
        "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code"
      );
    } else {
      const days = Number(request.parameters.forecastDays ?? 3);
      url.searchParams.set(
        "daily",
        "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code"
      );
      url.searchParams.set("forecast_days", String(days));
    }

    const { result, retryCount } = await executeSafeProviderGet({
      url: url.toString(),
      timeoutMs: context.operationConfig.timeoutMs,
      maxRetries: context.operationConfig.maxRetries,
      idempotent: context.operationConfig.idempotent,
      safeFetchOptions: context.safeFetchOptions,
    });

    let parsed: OpenMeteoResponse;
    try {
      parsed = JSON.parse(result.body) as OpenMeteoResponse;
    } catch {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "Open-Meteo returned invalid JSON"
      );
    }

    if (!parsed || typeof parsed !== "object" || parsed.error) {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        parsed?.reason ?? "Open-Meteo returned an error payload"
      );
    }

    if (request.operation === "current-weather") {
      if (!parsed.current || typeof parsed.current.temperature_2m !== "number") {
        throw executionError(
          502,
          "PROVIDER_INVALID_RESPONSE",
          "Open-Meteo response missing current weather observation fields"
        );
      }

      return {
        normalizedData: {
          latitude: parsed.latitude ?? lat,
          longitude: parsed.longitude ?? lon,
          timezone: parsed.timezone ?? null,
          observedAt: parsed.current.time ?? null,
          temperature: parsed.current.temperature_2m,
          temperatureUnit: parsed.current_units?.temperature_2m ?? "°C",
          windSpeed: parsed.current.wind_speed_10m ?? null,
          windSpeedUnit: parsed.current_units?.wind_speed_10m ?? "km/h",
          relativeHumidity: parsed.current.relative_humidity_2m ?? null,
          weatherCode: parsed.current.weather_code ?? null,
        },
        rawProviderResponse: request.includeRaw ? parsed : undefined,
        upstreamStatus: result.status,
        retryCount,
        executedUrlHost: url.hostname,
      };
    }

    if (!parsed.daily || !Array.isArray(parsed.daily.time)) {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "Open-Meteo response missing daily forecast array"
      );
    }

    return {
      normalizedData: {
        latitude: parsed.latitude ?? lat,
        longitude: parsed.longitude ?? lon,
        timezone: parsed.timezone ?? null,
        dates: parsed.daily.time,
        temperatureMax: parsed.daily.temperature_2m_max ?? [],
        temperatureMin: parsed.daily.temperature_2m_min ?? [],
        precipitationSum: parsed.daily.precipitation_sum ?? [],
      },
      rawProviderResponse: request.includeRaw ? parsed : undefined,
      upstreamStatus: result.status,
      retryCount,
      executedUrlHost: url.hostname,
    };
  }
}
