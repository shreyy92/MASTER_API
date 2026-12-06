import type { AuthenticationType, ProviderAccessType } from "../../../models";
import type {
  NormalizedExecutionSuccess,
  ProviderExecutionResult,
} from "../types/executionTypes";

export class ResponseNormalizer {
  public normalizeSuccess(input: {
    requestId: string;
    providerSlug: string;
    catalogSlug: string;
    operation: string;
    accessType: ProviderAccessType;
    authenticationType: AuthenticationType;
    executedAt: Date;
    durationMs: number;
    result: ProviderExecutionResult;
  }): NormalizedExecutionSuccess {
    return {
      success: true,
      data: input.result.normalizedData,
      ...(input.result.rawProviderResponse !== undefined
        ? { raw: input.result.rawProviderResponse }
        : {}),
      meta: {
        requestId: input.requestId,
        provider: input.providerSlug,
        catalogSlug: input.catalogSlug,
        operation: input.operation,
        accessType: input.accessType,
        authenticationType: input.authenticationType,
        executedAt: input.executedAt.toISOString(),
        durationMs: input.durationMs,
        retryCount: input.result.retryCount,
        cached: false,
      },
      error: null,
    };
  }
}
