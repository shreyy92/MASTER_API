import { executionError } from "../errors/executionErrors";
import { executeSafeProviderGet } from "../security/executionSecurity";
import type {
  ProviderAdapter,
  ProviderExecutionContext,
  ProviderExecutionRequest,
  ProviderExecutionResult,
} from "../types/executionTypes";

interface FrankfurterResponse {
  amount?: number;
  base?: string;
  date?: string;
  rates?: Record<string, number>;
}

export class FrankfurterAdapter implements ProviderAdapter {
  public readonly providerSlug = "frankfurter";

  public supports(operation: string): boolean {
    return operation === "latest-rates";
  }

  public async execute(
    request: ProviderExecutionRequest,
    context: ProviderExecutionContext
  ): Promise<ProviderExecutionResult> {
    const base =
      typeof request.parameters.base === "string"
        ? request.parameters.base.toUpperCase()
        : "EUR";
    const symbols =
      typeof request.parameters.symbols === "string"
        ? request.parameters.symbols
            .split(",")
            .map((s) => s.trim().toUpperCase())
            .filter(Boolean)
            .join(",")
        : undefined;

    const url = new URL("/v1/latest", context.config.allowedBaseUrl);
    url.searchParams.set("base", base);
    if (symbols) {
      url.searchParams.set("symbols", symbols);
    }

    const { result, retryCount } = await executeSafeProviderGet({
      url: url.toString(),
      timeoutMs: context.operationConfig.timeoutMs,
      maxRetries: context.operationConfig.maxRetries,
      idempotent: context.operationConfig.idempotent,
      safeFetchOptions: context.safeFetchOptions,
    });

    let parsed: FrankfurterResponse;
    try {
      parsed = JSON.parse(result.body) as FrankfurterResponse;
    } catch {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "Frankfurter returned invalid JSON"
      );
    }

    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.base ||
      !parsed.rates ||
      typeof parsed.rates !== "object"
    ) {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "Frankfurter response missing required base or rates fields"
      );
    }

    return {
      normalizedData: {
        baseCurrency: parsed.base,
        referenceDate: parsed.date ?? null,
        amount: parsed.amount ?? 1,
        rates: parsed.rates,
        currencyCount: Object.keys(parsed.rates).length,
      },
      rawProviderResponse: request.includeRaw ? parsed : undefined,
      upstreamStatus: result.status,
      retryCount,
      executedUrlHost: url.hostname,
    };
  }
}
