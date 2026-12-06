import type {
  AuthenticationType,
  CircuitBreakerState,
  CostClassification,
  ExecutionStatus,
  ProviderAccessType,
  ProviderHealthState,
  RoutingStrategy,
} from "../../../models";

export interface RoutingPreferencesInput {
  accessPriority: RoutingStrategy;
  maxResponseTimeMs?: number | null;
  preferredRegion?: string | null;
  preferredProviderSlug?: string | null;
  providerAllowlist: string[];
  providerDenylist: string[];
}

export interface RoutingConsentInput {
  allowPaidProvider: boolean;
  allowPotentialOverage: boolean;
}

export interface RoutingFallbackInput {
  enabled: boolean;
  maxAttempts: number;
}

export interface RouteRequestInput {
  capability: string;
  parameters: Record<string, unknown>;
  headers?: Record<string, string>;
  preferences: RoutingPreferencesInput;
  consent: RoutingConsentInput;
  fallback: RoutingFallbackInput;
  includeRaw?: boolean;
  apiKeyContext: {
    keyId: string;
    keyPrefix: string;
    userId: string;
    projectId: string;
    scopes: string[];
  };
}

export interface CapabilityParameterDefinition {
  name: string;
  type: "string" | "number" | "boolean";
  required: boolean;
  description: string;
  example: string | number | boolean;
}

export interface CapabilityProviderBinding {
  catalogSlug: string;
  providerSlug: string;
  operation: string;
  idempotent: boolean;
  mapParameters: (capabilityParams: Record<string, unknown>) => Record<string, unknown>;
}

export interface CapabilityDefinition {
  capability: string;
  description: string;
  idempotent: boolean;
  outputContract: string[];
  parameters: CapabilityParameterDefinition[];
  bindings: CapabilityProviderBinding[];
  validateCapabilityParams: (params: Record<string, unknown>) => Record<string, unknown>;
}

export interface ProviderHealthSnapshot {
  providerId: string;
  providerSlug: string;
  providerName: string;
  healthState: ProviderHealthState;
  circuitBreakerState: CircuitBreakerState;
  totalObservations: number;
  successCount: number;
  failureCount: number;
  timeoutCount: number;
  rateLimitCount: number;
  authFailureCount: number;
  successRate: number | null;
  averageLatencyMs: number | null;
  recentLatencyMs: number | null;
  consecutiveFailures: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
}

export type QuotaCertainty =
  | "OFFICIAL_DOCUMENTED"
  | "INTERNAL_ESTIMATE"
  | "PROVIDER_REPORTED"
  | "UNKNOWN_QUOTA";

export interface ProviderQuotaSnapshot {
  providerSlug: string;
  catalogSlug: string;
  documentedQuotaAmount: number | null;
  quotaPeriod: "MINUTE" | "DAY" | "MONTH" | "UNKNOWN";
  internalObservedUsage: number;
  remainingEstimatedQuota: number | null;
  utilizationRatio: number | null;
  quotaSource: string | null;
  verificationTimestamp: string | null;
  certainty: QuotaCertainty;
}

export interface ProviderCostEvaluation {
  costClassification: CostClassification;
  estimatedCostKnown: boolean;
  pricingSummary: string;
  pricingUnit: string | null;
  currency: string | null;
  pricingSource: string | null;
  lastVerifiedAt: string | null;
  requiresPaidConsent: boolean;
  requiresOverageConsent: boolean;
  eligibleUnderConsent: boolean;
  uncertaintyNote: string | null;
}

export interface ScoreBreakdown {
  accessAndCostScore: number;
  reliabilityScore: number;
  latencyScore: number;
  quotaScore: number;
  verificationAndDocsScore: number;
  preferenceAndRegionScore: number;
  totalScore: number;
}

export interface RoutingCandidateEvaluation {
  catalogEntryId: string;
  catalogSlug: string;
  catalogName: string;
  providerId: string;
  providerSlug: string;
  providerName: string;
  operation: string;
  idempotent: boolean;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  supportedRegions: string[];
  documentationUrl: string | null;
  openApiUrl: string | null;
  verificationStatus: string;
  credentialsConfigured: boolean;
  eligible: boolean;
  excludedReason: string | null;
  exclusionCode: string | null;
  health: ProviderHealthSnapshot;
  quota: ProviderQuotaSnapshot;
  cost: ProviderCostEvaluation;
  score: ScoreBreakdown;
}

export interface RoutingAttemptSummary {
  attemptNumber: number;
  providerId: string;
  providerSlug: string;
  providerName: string;
  catalogEntryId: string;
  catalogSlug: string;
  operation: string;
  status: ExecutionStatus;
  httpStatus: number;
  durationMs: number;
  errorCode: string | null;
  errorMessage: string | null;
  circuitBreakerState: CircuitBreakerState;
  accessType: ProviderAccessType;
  costClassification: CostClassification;
}

export interface RoutingAlternativeSummary {
  providerSlug: string;
  catalogSlug: string;
  accessType: ProviderAccessType;
  eligible: boolean;
  totalScore: number | null;
  healthState: ProviderHealthState;
  costClassification: CostClassification;
  reason: string;
}

export interface NormalizedRoutingResponse {
  success: true;
  data: Record<string, unknown>;
  raw?: unknown;
  meta: {
    requestId: string;
    capability: string;
    selectedProvider: string;
    catalogSlug: string;
    operation: string;
    strategy: RoutingStrategy;
    fallbackUsed: boolean;
    attemptCount: number;
    accessType: ProviderAccessType;
    costClassification: CostClassification;
    executedAt: string;
    durationMs: number;
    cached: boolean;
  };
  routing: {
    reason: string;
    alternativesConsidered: number;
    alternatives: RoutingAlternativeSummary[];
    attempts: Array<{
      attemptNumber: number;
      provider: string;
      catalogSlug: string;
      status: ExecutionStatus;
      durationMs: number;
      errorCode: string | null;
    }>;
  };
  error: null;
}
