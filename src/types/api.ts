export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type ProviderAccessType =
  | "PUBLIC_NO_KEY"
  | "FREE_TIER"
  | "FREEMIUM"
  | "PAID"
  | "UNKNOWN";
export type ProviderStatus = "ACTIVE" | "DEGRADED" | "INACTIVE";
export type CategoryStatus = "ACTIVE" | "INACTIVE";
export type AuthenticationType =
  | "NONE"
  | "API_KEY"
  | "BEARER_TOKEN"
  | "OAUTH2"
  | "BASIC"
  | "CUSTOM_HEADER"
  | "UNKNOWN";
export type CatalogVerificationStatus =
  | "VERIFIED"
  | "PARTIALLY_VERIFIED"
  | "STALE"
  | "UNVERIFIED"
  | "DEPRECATED";

export interface BackendHealthData {
  status: "ok";
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface DatabaseHealthData {
  status: "connected";
  database: "postgresql";
  latencyMs: number;
  timestamp: string;
}

export interface ApiCategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  displayOrder: number;
  status: CategoryStatus;
  providerCount: number;
  apiCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiProviderItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  websiteUrl: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  logoUrl: string | null;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  status: ProviderStatus;
  supportedRegions: string[];
  termsUrl: string | null;
  privacyUrl: string | null;
  verificationStatus: CatalogVerificationStatus;
  openApiUrl?: string | null;
  sourceUrl: string | null;
  lastVerifiedAt: string | null;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
  apiCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogEntryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  requestMethod: string | null;
  endpointPath: string | null;
  status: ProviderStatus;
  rateLimit: string | null;
  freeTierLimit: string | null;
  pricingDescription: string | null;
  supportedRegions: string[];
  tags: string[];
  verificationStatus: CatalogVerificationStatus;
  openApiUrl?: string | null;
  sourceUrl: string | null;
  lastVerifiedAt: string | null;
  provider: {
    id: string;
    name: string;
    slug: string;
    websiteUrl: string | null;
  };
  category: {
    id: string;
    name: string;
    slug: string;
    icon: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CatalogEntryDetailItem extends CatalogEntryItem {
  capabilities: string[];
  inputParameters: Record<string, unknown> | null;
  outputFormats: string[];
  supportedOperations: string[];
  usageRestrictions: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  deprecationNotes: string | null;
}

export interface ApiProviderDetailItem extends ApiProviderItem {
  apis: CatalogEntryItem[];
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface DiscoveryStatusSnapshot {
  catalogStats: {
    totalApis: number;
    verifiedApis: number;
    staleApis: number;
    totalProviders: number;
    publicNoKeyApis: number;
    freeTierApis: number;
    freemiumApis: number;
    paidApis: number;
    unknownAccessApis: number;
  };
  discoveryStats: {
    enabledSources: number;
    totalRuns: number;
    lastDiscoveryUpdate: string | null;
    totalCandidates: number;
    candidatesAwaitingReview: number;
    verifiedCandidates: number;
    duplicateCandidates: number;
  };
}

export interface DiscoverySourceItem {
  id: string;
  name: string;
  slug: string;
  sourceType: string;
  documentationUrl: string | null;
  licenseName: string | null;
  trustLevel: string;
  lastRunAt: string | null;
  lastSuccessfulRunAt: string | null;
}

export interface ComparisonEntryItem {
  id: string;
  slug: string;
  name: string;
  provider: {
    id: string;
    name: string;
    slug: string;
    websiteUrl: string | null;
  };
  category: {
    id: string;
    name: string;
    slug: string;
  };
  selectionPriorityRank: number;
  selectionTierLabel: string;
  requiresExplicitConsent: boolean;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  freeTierLimit: string | null;
  rateLimit: string | null;
  pricingDescription: string | null;
  supportedRegions: string[];
  verificationStatus: CatalogVerificationStatus;
  lastVerifiedAt: string | null;
  documentationUrl: string | null;
  openApiUrl: string | null;
  termsUrl: string | null;
  usageRestrictions: string | null;
  documentationQuality: "HIGH" | "MEDIUM" | "LIMITED";
  capabilities: string[];
  missingFields: string[];
  comparisonNotes: string[];
}

export interface ProviderComparisonPayload {
  selectionPolicy: string;
  totalCompared: number;
  items: ComparisonEntryItem[];
}

export interface ExecutionParameterSpec {
  name: string;
  type: "string" | "number" | "boolean";
  required: boolean;
  description: string;
  example: string | number | boolean;
}

export interface ExecutableOperationSpec {
  operation: string;
  label: string;
  description: string;
  method: "GET" | "POST";
  endpointPath: string;
  idempotent: boolean;
  parameters: ExecutionParameterSpec[];
}

export interface ExecutableCatalogItem {
  catalogSlug: string;
  name: string;
  description: string | null;
  providerSlug: string;
  providerName: string;
  categorySlug: string;
  categoryName: string;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  verificationStatus: CatalogVerificationStatus;
  documentationUrl: string | null;
  requiresPaidConsent: boolean;
  credentialsConfigured: boolean;
  cachingEnabled: boolean;
  operations: ExecutableOperationSpec[];
}

export interface ExecutionSuccessEnvelope {
  success: true;
  data: Record<string, unknown>;
  raw?: unknown;
  meta: {
    requestId: string;
    provider: string;
    catalogSlug: string;
    operation: string;
    accessType: ProviderAccessType;
    authenticationType: AuthenticationType;
    executedAt: string;
    durationMs: number;
    retryCount: number;
    cached: boolean;
  };
  error: null;
}

export interface UsageExecutionRecord {
  id: string;
  requestId: string;
  catalogSlug: string;
  catalogName: string;
  providerSlug: string;
  providerName: string;
  projectId: string;
  projectName: string;
  apiKeyId: string;
  apiKeyName: string;
  apiKeyPrefix: string;
  operation: string;
  accessType: ProviderAccessType;
  status: "SUCCESS" | "FAILED" | "BLOCKED_POLICY" | "RATE_LIMITED" | "TIMEOUT";
  httpStatus: number;
  durationMs: number;
  retryCount: number;
  errorCode: string | null;
  cached: boolean;
  executedAt: string;
}

export interface UsageSummaryPayload {
  totals: {
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    averageDurationMs: number;
  };
  mostUsedApis: Array<{
    catalogSlug: string;
    name: string;
    providerName: string;
    count: number;
    successCount: number;
  }>;
  usageByProject: Array<{
    projectId: string;
    projectName: string;
    count: number;
    failedCount: number;
  }>;
  usageByApiKey: Array<{
    apiKeyId: string;
    keyName: string;
    keyPrefix: string;
    count: number;
    failedCount: number;
  }>;
  recentExecutions: UsageExecutionRecord[];
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  apiKeyCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ApiKeyStatus = "ACTIVE" | "REVOKED" | "EXPIRED";
export type ApiKeyScope = "api:read" | "api:execute" | "api:route" | "usage:read";

export type RoutingStrategy =
  | "LOWEST_COST"
  | "HIGHEST_RELIABILITY"
  | "LOWEST_LATENCY"
  | "BALANCED"
  | "USER_PREFERRED";

export type ProviderHealthState = "HEALTHY" | "DEGRADED" | "UNAVAILABLE" | "UNKNOWN";
export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";
export type CostClassification =
  | "NO_COST"
  | "WITHIN_FREE_QUOTA"
  | "APPROACHING_QUOTA"
  | "POTENTIAL_OVERAGE"
  | "PAID_REQUIRED"
  | "UNKNOWN";

export interface RoutingCapabilityItem {
  capability: string;
  description: string;
  idempotent: boolean;
  outputContract: string[];
  parameters: ExecutionParameterSpec[];
  compatibleProviders: Array<{
    catalogSlug: string;
    providerSlug: string;
    providerName: string;
    operation: string;
    accessType: ProviderAccessType;
    verificationStatus: CatalogVerificationStatus;
    credentialsConfigured: boolean;
  }>;
}

export interface ProviderHealthOverviewItem {
  providerId: string;
  providerSlug: string;
  providerName: string;
  accessType: ProviderAccessType;
  verificationStatus: CatalogVerificationStatus;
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
  quota: {
    documentedQuotaAmount: number | null;
    quotaPeriod: "MINUTE" | "DAY" | "MONTH" | "UNKNOWN";
    internalObservedUsage: number;
    remainingEstimatedQuota: number | null;
    utilizationRatio: number | null;
    quotaSource: string | null;
    verificationTimestamp: string | null;
    certainty:
      | "OFFICIAL_DOCUMENTED"
      | "INTERNAL_ESTIMATE"
      | "PROVIDER_REPORTED"
      | "UNKNOWN_QUOTA";
  };
}

export interface RouteSuccessEnvelope {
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
    alternatives: Array<{
      providerSlug: string;
      catalogSlug: string;
      accessType: ProviderAccessType;
      eligible: boolean;
      totalScore: number | null;
      healthState: ProviderHealthState;
      costClassification: CostClassification;
      reason: string;
    }>;
    attempts: Array<{
      attemptNumber: number;
      provider: string;
      catalogSlug: string;
      status: string;
      durationMs: number;
      errorCode: string | null;
    }>;
  };
  error: null;
}

export interface RoutingAnalyticsPayload {
  totals: {
    totalRoutedRequests: number;
    successfulRoutedRequests: number;
    failedRoutedRequests: number;
    fallbackCount: number;
    averageRoutingDurationMs: number;
  };
  mostSelectedProviders: Array<{
    providerSlug: string;
    providerName: string;
    count: number;
  }>;
  providerFailureRates: Array<{
    providerSlug: string;
    providerName: string;
    totalAttempts: number;
    failedAttempts: number;
    failureRate: number;
  }>;
  strategyDistribution: Array<{ strategy: string; count: number }>;
  accessTierDistribution: Array<{ accessType: string; count: number }>;
  recentRoutedRequests: Array<{
    id: string;
    requestId: string;
    capability: string;
    strategy: RoutingStrategy;
    selectedProvider: string | null;
    selectedProviderName: string | null;
    selectedCatalogSlug: string | null;
    projectName: string;
    status: string;
    fallbackUsed: boolean;
    attemptCount: number;
    totalDurationMs: number;
    errorCode: string | null;
    selectionReason: string | null;
    executedAt: string;
    attempts: Array<{
      attemptNumber: number;
      providerSlug: string;
      status: string;
      httpStatus: number;
      durationMs: number;
      errorCode: string | null;
      accessType: ProviderAccessType;
      costClassification: CostClassification;
      circuitBreakerState: CircuitBreakerState;
    }>;
  }>;
}

export interface ApiKeyMetadata {
  id: string;
  name: string;
  keyPrefix: string;
  maskedKey: string;
  projectId: string;
  projectName: string;
  status: ApiKeyStatus;
  scopes: ApiKeyScope[];
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
}

export interface CreatedApiKeyPayload {
  key: ApiKeyMetadata;
  rawKey: string;
  securityNotice: string;
}

export interface RotatedApiKeyPayload extends CreatedApiKeyPayload {
  revokedKeyId: string;
}
