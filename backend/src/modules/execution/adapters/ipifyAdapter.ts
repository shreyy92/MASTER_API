import { executionError } from "../errors/executionErrors";
import { executeSafeProviderGet } from "../security/executionSecurity";
import type {
  ProviderAdapter,
  ProviderExecutionContext,
  ProviderExecutionRequest,
  ProviderExecutionResult,
} from "../types/executionTypes";

interface IpifyJsonResponse {
  ip?: string;
}

export class IpifyAdapter implements ProviderAdapter {
  public readonly providerSlug = "ipify";

  public supports(operation: string): boolean {
    return operation === "public-ip-lookup";
  }

  public async execute(
    request: ProviderExecutionRequest,
    context: ProviderExecutionContext
  ): Promise<ProviderExecutionResult> {
    const url = new URL("/", context.config.allowedBaseUrl);
    url.searchParams.set("format", "json");

    const { result, retryCount } = await executeSafeProviderGet({
      url: url.toString(),
      timeoutMs: context.operationConfig.timeoutMs,
      maxRetries: context.operationConfig.maxRetries,
      idempotent: context.operationConfig.idempotent,
      safeFetchOptions: context.safeFetchOptions,
    });

    let parsed: IpifyJsonResponse;
    try {
      parsed = JSON.parse(result.body) as IpifyJsonResponse;
    } catch {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "ipify returned invalid JSON"
      );
    }

    if (!parsed || typeof parsed.ip !== "string" || !parsed.ip.trim()) {
      throw executionError(
        502,
        "PROVIDER_INVALID_RESPONSE",
        "ipify response missing ip field"
      );
    }

    return {
      normalizedData: {
        egressIp: parsed.ip.trim(),
        ipVersion: parsed.ip.includes(":") ? "IPv6" : "IPv4",
      },
      rawProviderResponse: request.includeRaw ? parsed : undefined,
      upstreamStatus: result.status,
      retryCount,
      executedUrlHost: url.hostname,
    };
  }
}
