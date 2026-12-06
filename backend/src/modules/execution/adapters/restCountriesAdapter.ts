import { executionError } from "../errors/executionErrors";
import { executeSafeProviderGet } from "../security/executionSecurity";
import type {
  ProviderAdapter,
  ProviderExecutionContext,
  ProviderExecutionRequest,
  ProviderExecutionResult,
} from "../types/executionTypes";

interface RestCountryRaw {
  name?: { common?: string; official?: string };
  cca2?: string;
  cca3?: string;
  capital?: string[];
  region?: string;
  subregion?: string;
  population?: number;
  currencies?: Record<string, { name?: string; symbol?: string }>;
  languages?: Record<string, string>;
}

export class RestCountriesAdapter implements ProviderAdapter {
  public readonly providerSlug = "rest-countries";

  public supports(operation: string): boolean {
    return operation === "country-by-code" || operation === "list-countries";
  }

  public async execute(
    request: ProviderExecutionRequest,
    context: ProviderExecutionContext
  ): Promise<ProviderExecutionResult> {
    let url: URL;
    if (request.operation === "country-by-code") {
      const code = String(request.parameters.code).trim().toUpperCase();
      url = new URL(
        `/v3.1/alpha/${encodeURIComponent(code)}`,
        context.config.allowedBaseUrl
      );
    } else {
      url = new URL("/v3.1/all", context.config.allowedBaseUrl);
      url.searchParams.set(
        "fields",
        "name,cca2,cca3,capital,region,subregion,population,currencies,languages"
      );
    }

    const { result, retryCount } = await executeSafeProviderGet({
      url: url.toString(),
      timeoutMs: context.operationConfig.timeoutMs,
      maxRetries: context.operationConfig.maxRetries,
      idempotent: context.operationConfig.idempotent,
      safeFetchOptions: context.safeFetchOptions,
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(result.body);
    } catch {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "REST Countries returned invalid JSON"
      );
    }

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "REST Countries returned an empty or malformed country payload"
      );
    }

    const mapped = (parsed as RestCountryRaw[])
      .slice(0, request.operation === "list-countries" ? 25 : 5)
      .map((c) => ({
        commonName: c.name?.common ?? null,
        officialName: c.name?.official ?? null,
        iso2: c.cca2 ?? null,
        iso3: c.cca3 ?? null,
        capital: Array.isArray(c.capital) && c.capital.length > 0 ? c.capital[0] : null,
        region: c.region ?? null,
        subregion: c.subregion ?? null,
        population: typeof c.population === "number" ? c.population : null,
        currencies: c.currencies
          ? Object.entries(c.currencies).map(([code, meta]) => ({
              code,
              name: meta.name ?? null,
              symbol: meta.symbol ?? null,
            }))
          : [],
        languages: c.languages ? Object.values(c.languages) : [],
      }));

    if (request.operation === "country-by-code") {
      return {
        normalizedData: mapped[0]!,
        rawProviderResponse: request.includeRaw ? parsed : undefined,
        upstreamStatus: result.status,
        retryCount,
        executedUrlHost: url.hostname,
      };
    }

    return {
      normalizedData: {
        count: parsed.length,
        returnedCount: mapped.length,
        countries: mapped,
      },
      rawProviderResponse: request.includeRaw ? parsed : undefined,
      upstreamStatus: result.status,
      retryCount,
      executedUrlHost: url.hostname,
    };
  }
}
