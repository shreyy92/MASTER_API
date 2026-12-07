import { ApiError } from "../../../utils/ApiError";
import type { createExecutionService } from "../../execution/services/executionService";
import type { NormalizedExecutionSuccess } from "../../execution/types/executionTypes";
import { routingError } from "../errors/routingErrors";
import type { ProviderHealthService } from "../health/providerHealthService";
import type {
  CapabilityDefinition,
  RouteRequestInput,
  RoutingAttemptSummary,
  RoutingCandidateEvaluation,
} from "../types/routingTypes";

const ELIGIBLE_FALLBACK_ERROR_CODES = new Set([
  "PROVIDER_TIMEOUT",
  "PROVIDER_UNAVAILABLE",
  "PROVIDER_RATE_LIMITED",
  "PROVIDER_INVALID_RESPONSE",
  "PROVIDER_AUTHENTICATION_FAILED",
]);

export class FallbackService {
  private readonly executionService: ReturnType<typeof createExecutionService>;
  private readonly healthService: ProviderHealthService;

  constructor(deps: {
    executionService: ReturnType<typeof createExecutionService>;
    healthService: ProviderHealthService;
  }) {
    this.executionService = deps.executionService;
    this.healthService = deps.healthService;
  }

  public isFallbackEligible(
    errorCode: string,
    idempotent: boolean,
    fallbackEnabled: boolean
  ): boolean {
    if (!fallbackEnabled || !idempotent) return false;
    return ELIGIBLE_FALLBACK_ERROR_CODES.has(errorCode);
  }

  public async executeWithFallback(
    input: {
      capabilityDef: CapabilityDefinition;
      validatedCapabilityParams: Record<string, unknown>;
      candidates: RoutingCandidateEvaluation[];
      request: RouteRequestInput;
    },
    attemptsOut?: RoutingAttemptSummary[]
  ): Promise<{
    winner: RoutingCandidateEvaluation;
    executionResponse: NormalizedExecutionSuccess;
    attempts: RoutingAttemptSummary[];
    fallbackUsed: boolean;
  }> {
    const maxAttempts = input.request.fallback.enabled
      ? Math.min(Math.max(1, input.request.fallback.maxAttempts), 5)
      : 1;

    const attempts: RoutingAttemptSummary[] = attemptsOut ?? [];
    const attemptedProviders = new Set<string>();
    let lastError: ApiError | null = null;

    for (const candidate of input.candidates) {
      if (attempts.length >= maxAttempts) break;
      if (attemptedProviders.has(candidate.providerSlug)) continue;
      attemptedProviders.add(candidate.providerSlug);

      const binding = input.capabilityDef.bindings.find(
        (b) => b.catalogSlug === candidate.catalogSlug
      );
      if (!binding) continue;

      // Circuit breaker admission check (prevents concurrent recovery stampedes)
      const slot = await this.healthService.tryAcquireExecutionSlot(
        candidate.providerId
      );
      if (!slot.allowed) {
        attempts.push({
          attemptNumber: attempts.length + 1,
          providerId: candidate.providerId,
          providerSlug: candidate.providerSlug,
          providerName: candidate.providerName,
          catalogEntryId: candidate.catalogEntryId,
          catalogSlug: candidate.catalogSlug,
          operation: candidate.operation,
          status: "BLOCKED_POLICY",
          httpStatus: 503,
          durationMs: 0,
          errorCode: "CIRCUIT_BREAKER_OPEN",
          errorMessage: `Circuit breaker is ${slot.circuitState}`,
          circuitBreakerState: slot.circuitState,
          accessType: candidate.accessType,
          costClassification: candidate.cost.costClassification,
        });
        if (!input.request.fallback.enabled) break;
        continue;
      }

      const attemptStarted = Date.now();
      try {
        const mappedParams = binding.mapParameters(
          input.validatedCapabilityParams
        );

        const executionResponse =
          await this.executionService.executeCatalogEntry({
            catalogSlug: candidate.catalogSlug,
            operation: candidate.operation,
            parameters: mappedParams,
            headers: input.request.headers,
            consent: {
              allowPaidProvider: input.request.consent.allowPaidProvider,
            },
            includeRaw: input.request.includeRaw,
            // Count developer key quota at most once per logical routed request, even across fallback attempts
            skipKeyRateLimit: attempts.length > 0,
            apiKeyContext: input.request.apiKeyContext,
          });

        await this.healthService.recordExecutionOutcome({
          providerId: candidate.providerId,
          succeeded: true,
          errorCode: null,
        });

        attempts.push({
          attemptNumber: attempts.length + 1,
          providerId: candidate.providerId,
          providerSlug: candidate.providerSlug,
          providerName: candidate.providerName,
          catalogEntryId: candidate.catalogEntryId,
          catalogSlug: candidate.catalogSlug,
          operation: candidate.operation,
          status: "SUCCESS",
          httpStatus: 200,
          durationMs: executionResponse.meta.durationMs,
          errorCode: null,
          errorMessage: null,
          circuitBreakerState: slot.circuitState,
          accessType: candidate.accessType,
          costClassification: candidate.cost.costClassification,
        });

        return {
          winner: candidate,
          executionResponse,
          attempts,
          fallbackUsed: attempts.length > 1,
        };
      } catch (err) {
        const durationMs = Date.now() - attemptStarted;
        const apiErr =
          err instanceof ApiError
            ? err
            : new ApiError(
                500,
                "EXECUTION_INTERNAL_ERROR",
                "Unexpected provider failure"
              );

        await this.healthService.recordExecutionOutcome({
          providerId: candidate.providerId,
          succeeded: false,
          errorCode: apiErr.code,
        });

        const execStatus =
          apiErr.code === "PROVIDER_TIMEOUT"
            ? "TIMEOUT"
            : apiErr.code === "PROVIDER_RATE_LIMITED" ||
                apiErr.code === "TOO_MANY_REQUESTS" ||
                apiErr.code === "EXECUTION_LIMIT_EXCEEDED"
              ? "RATE_LIMITED"
              : apiErr.code === "PAID_CONSENT_REQUIRED" ||
                  apiErr.code === "INSUFFICIENT_SCOPE"
                ? "BLOCKED_POLICY"
                : "FAILED";

        attempts.push({
          attemptNumber: attempts.length + 1,
          providerId: candidate.providerId,
          providerSlug: candidate.providerSlug,
          providerName: candidate.providerName,
          catalogEntryId: candidate.catalogEntryId,
          catalogSlug: candidate.catalogSlug,
          operation: candidate.operation,
          status: execStatus,
          httpStatus: apiErr.statusCode,
          durationMs,
          errorCode: apiErr.code,
          errorMessage: apiErr.message,
          circuitBreakerState: slot.circuitState,
          accessType: candidate.accessType,
          costClassification: candidate.cost.costClassification,
        });

        lastError = apiErr;

        // Immediately propagate non-fallback failures (auth, consent, validation, security)
        if (
          !this.isFallbackEligible(
            apiErr.code,
            binding.idempotent,
            input.request.fallback.enabled
          )
        ) {
          throw apiErr;
        }
      }
    }

    throw routingError(
      lastError?.statusCode && lastError.statusCode >= 400
        ? lastError.statusCode
        : 502,
      "ALL_PROVIDERS_FAILED",
      `All eligible providers failed for capability "${input.capabilityDef.capability}"`,
      {
        attempts: attempts.map((a) => ({
          attemptNumber: a.attemptNumber,
          provider: a.providerSlug,
          catalogSlug: a.catalogSlug,
          status: a.status,
          errorCode: a.errorCode,
        })),
      }
    );
  }
}
