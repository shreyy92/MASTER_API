import type { RoutingStrategy } from "../../../models";
import type { NormalizedExecutionSuccess } from "../../execution/types/executionTypes";
import type {
  NormalizedRoutingResponse,
  RoutingAlternativeSummary,
  RoutingAttemptSummary,
  RoutingCandidateEvaluation,
} from "../types/routingTypes";

export class RoutingNormalizer {
  public normalizeRoutedResponse(input: {
    requestId: string;
    capability: string;
    strategy: RoutingStrategy;
    winner: RoutingCandidateEvaluation;
    executionResponse: NormalizedExecutionSuccess;
    attempts: RoutingAttemptSummary[];
    alternatives: RoutingAlternativeSummary[];
    selectionReason: string;
    fallbackUsed: boolean;
    totalDurationMs: number;
  }): NormalizedRoutingResponse {
    return {
      success: true,
      data: input.executionResponse.data,
      ...(input.executionResponse.raw !== undefined
        ? { raw: input.executionResponse.raw }
        : {}),
      meta: {
        requestId: input.requestId,
        capability: input.capability,
        selectedProvider: input.winner.providerSlug,
        catalogSlug: input.winner.catalogSlug,
        operation: input.winner.operation,
        strategy: input.strategy,
        fallbackUsed: input.fallbackUsed,
        attemptCount: input.attempts.length,
        accessType: input.winner.accessType,
        costClassification: input.winner.cost.costClassification,
        executedAt: input.executionResponse.meta.executedAt,
        durationMs: input.totalDurationMs,
        cached: input.executionResponse.meta.cached,
      },
      routing: {
        reason: input.selectionReason,
        alternativesConsidered: input.alternatives.length,
        alternatives: input.alternatives,
        attempts: input.attempts.map((a) => ({
          attemptNumber: a.attemptNumber,
          provider: a.providerSlug,
          catalogSlug: a.catalogSlug,
          status: a.status,
          durationMs: a.durationMs,
          errorCode: a.errorCode,
        })),
      },
      error: null,
    };
  }
}
