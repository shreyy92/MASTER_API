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

export interface CategoryCoverageMetrics {
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  totalDiscoveredApis: number;
  verifiedApis: number;
  partiallyVerifiedApis: number;
  unverifiedApis: number;
  freeNoKeyApis: number;
  freeTierApis: number;
  paidApis: number;
  unknownAccessApis: number;
  authRequiredCount: number;
  activeProviderCount: number;
  lastDiscoveryUpdate: string | null;
  needsPopulation: boolean;
}

export interface CategoryUpdateHistoryItem {
  id: string;
  eventType: "DISCOVERED" | "URL_VALIDATED" | "METADATA_REFRESHED" | "VALIDATION_FAILED";
  sourceName: string;
  sourceUrl: string | null;
  summary: string;
  checkedAt: string;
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
  lastDiscoveryAt?: string | null;
  coverage?: CategoryCoverageMetrics;
  recentUpdates?: CategoryUpdateHistoryItem[];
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

export interface SearchSourceStatus {
  slug: string;
  name: string;
  status: "ok" | "cached" | "error" | "skipped";
  itemCount: number;
  error?: string;
}

export interface DiscoveryExampleRequest {
  method: string;
  url: string;
  headers: Record<string, string>;
  sampleParameters: unknown;
}

export interface DiscoverySearchResultItem {
  id: string;
  catalogSlug: string;
  isVerifiedCatalog: boolean;
  executableInGateway: boolean;
  sourceKind: "VERIFIED_CATALOG" | "EXTERNAL_DIRECTORY_CANDIDATE";
  sourceName: string;
  providerName: string;
  providerSlug: string;
  logoUrl: string | null;
  apiName: string;
  description: string;
  categoryName: string;
  categorySlug: string;
  accessGroup: "FREE_NO_KEY" | "FREE_TIER_OR_FREEMIUM" | "PAID" | "UNVERIFIED";
  endpointUrl: string | null;
  requestMethod: string | null;
  exampleRequest: DiscoveryExampleRequest | null;
  exampleResponseFields: string[];
  credentialConfigured: boolean;
  credentialId: string | null;
  officialWebsite: string | null;
  officialDocumentation: string | null;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string;
  authenticationType: AuthenticationType;
  keyRequired: boolean;
  accessType: ProviderAccessType;
  freeNoKeyAvailability: string;
  freeTierQuota: string;
  rateLimits: string;
  paidPlans: string;
  pricingUnit: string;
  supportedOperations: string[];
  availableFeatures: string[];
  geographicCoverage: string;
  responseFormats: string[];
  sdkSupport: string;
  usageRestrictions: string;
  commercialUseRestrictions: string;
  lastVerifiedDate: string | null;
  verificationStatus: CatalogVerificationStatus | "UNVERIFIED";
  openApiUrl: string | null;
  tags: string[];
  capabilities: string[];
  relevanceScore: number;
}

export interface DiscoverySearchPayload {
  query: string;
  items: DiscoverySearchResultItem[];
  pagination: PaginationMeta;
  sources: SearchSourceStatus[];
  partialResults: boolean;
}

export interface DiscoverySearchesPayload {
  suggestedTopics: string[];
  recentSearches: Array<{
    query: string;
    resultCount: number;
    searchedAt: string;
  }>;
}

export interface DynamicCategorySummaryItem {
  slug: string;
  name: string;
  description: string | null;
  icon: string;
  apiCount: number;
  source: "verified_catalogue" | "external_directory";
}

export interface ProviderCredentialDto {
  id: string;
  projectId: string;
  projectName: string;
  providerId: string;
  providerSlug: string;
  providerName: string;
  label: string | null;
  credentialType: AuthenticationType;
  maskedHint: string;
  lastRotatedAt: string;
  updatedAt: string;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string | null;
}

export interface ProviderCredentialSetupItem {
  providerId: string;
  providerSlug: string;
  providerName: string;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  credentialRequired: boolean;
  configuredInProject: boolean;
  credentialId: string | null;
  maskedHint: string | null;
  label: string | null;
  lastRotatedAt: string | null;
  officialSignupUrl: string | null;
  documentationUrl: string | null;
  keyAcquisitionInstructions: string;
}

export type UnifiedApiStatus = "ACTIVE" | "DISABLED";

export interface UnifiedProviderReadinessItem {
  id?: string;
  priorityOrder?: number;
  enabled?: boolean;
  providerId?: string;
  providerName: string;
  providerSlug: string;
  catalogEntryId?: string;
  catalogSlug: string;
  catalogName: string;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType;
  verificationStatus: CatalogVerificationStatus;
  documentationUrl?: string | null;
  requiresPaidConsent?: boolean;
  executableInGateway: boolean;
  credentialsConfigured: boolean;
  missingCredentialReason: string | null;
  supportedCapabilities: string[];
}

export interface UnifiedAvailableCapabilityItem {
  capability: string;
  description: string;
  isCommonAcrossSelected: boolean;
  supportedByProviders: string[];
  parameters: Array<{
    name: string;
    type: string;
    required: boolean;
    description: string;
  }>;
  outputContract: string[];
}

export interface UnifiedPreviewPayload {
  providers: UnifiedProviderReadinessItem[];
  availableCapabilities: UnifiedAvailableCapabilityItem[];
}

export interface UnifiedEndpointDocItem {
  capability: string;
  description: string;
  method: "POST";
  endpointPath: string;
  strategy: RoutingStrategy;
  parameters: Array<{
    name: string;
    type: string;
    required: boolean;
    description: string;
  }>;
  outputContract: string[];
  sampleBody: { parameters: Record<string, unknown> };
  curlExample: string;
}

export interface UnifiedApiConfigurationDto {
  id: string;
  projectId: string;
  projectName: string;
  name: string;
  slug: string;
  topic: string;
  categorySlug: string | null;
  description: string | null;
  routingStrategy: RoutingStrategy;
  fallbackEnabled: boolean;
  maxFallbackAttempts: number;
  allowPaidProviders: boolean;
  allowPotentialOverage: boolean;
  status: UnifiedApiStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  providers: UnifiedProviderReadinessItem[];
  capabilities: Array<{
    capability: string;
    enabled: boolean;
    supportedByProviders: string[];
  }>;
  commonCapabilities: string[];
  providerSpecificCapabilities: Array<{
    capability: string;
    providers: string[];
  }>;
  endpoints: UnifiedEndpointDocItem[];
}

export interface UnifiedRuntimeEnvelope extends RouteSuccessEnvelope {
  unifiedApi: {
    id: string;
    name: string;
    slug: string;
    topic: string;
    version: number;
    configuredStrategy: RoutingStrategy;
  };
}

export interface DiscoveryIngestionReport {
  categorySlug: string;
  categoryName: string;
  categoryCreated: boolean;
  evaluatedCount: number;
  addedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  failedValidationCount: number;
  sourcesQueried: SearchSourceStatus[];
  addedEntries: Array<{
    id: string;
    slug: string;
    name: string;
    providerName: string;
    accessType: ProviderAccessType;
    authenticationType: AuthenticationType;
    verificationStatus: CatalogVerificationStatus;
    documentationUrl: string | null;
  }>;
}

export interface CategoryRefreshPayload {
  refresh: {
    categorySlug: string;
    categoryName: string;
    mode: "auto" | "manual";
    skippedCooldown: boolean;
    ingestion: DiscoveryIngestionReport | null;
    urlValidation: { checkedCount: number; failedCount: number };
    coverageBefore: CategoryCoverageMetrics | null;
    coverageAfter: CategoryCoverageMetrics | null;
  };
  category: ApiCategoryItem;
}

export interface BatchRefreshPayload {
  mode: "auto" | "manual";
  startedAt: string;
  completedAt: string;
  categoriesProcessed: number;
  totalAddedApis: number;
  totalUpdatedApis: number;
  skippedDueToLock: boolean;
}

export interface ScoreBreakdown {
  relevance: number;
  featureCoverage: number;
  freeAvailability: number;
  authFriction: number;
  pricingClarity: number;
  rateLimits: number;
  documentationQuality: number;
  measuredReliability: number;
  measuredLatency: number;
  verificationAndFeedback: number;
}

export interface RecommendedProviderCard {
  catalogSlug: string;
  catalogEntryId: string;
  providerId: string;
  providerName: string;
  providerSlug: string;
  apiName: string;
  description: string;
  categoryName: string;
  categorySlug: string;
  accessType: ProviderAccessType;
  authenticationType: AuthenticationType | string;
  verificationStatus: CatalogVerificationStatus | "UNVERIFIED";
  keyRequired: boolean;
  freeTierQuota: string;
  rateLimits: string;
  paidPlans: string;
  documentationUrl: string | null;
  officialWebsite: string | null;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string;
  endpointUrl: string | null;
  supportedFeatures: string[];
  totalScore: number;
  scoreBreakdown: ScoreBreakdown;
  whyRecommended: string[];
  advantages: string[];
  limitations: string[];
  whyRankedLower: string | null;
  telemetry: {
    healthState: string;
    totalObservations: number;
    successRate: number | null;
    averageLatencyMs: number | null;
    feedbackPositiveCount: number;
    feedbackNegativeCount: number;
    feedbackSelectionCount: number;
  };
}

export interface RecommendationPayload {
  query: string;
  normalizedTopic: string;
  categorySlug: string | null;
  autoDiscoveredCount: number;
  bestMatch: RecommendedProviderCard | null;
  alternatives: RecommendedProviderCard[];
  totalEvaluated: number;
  knowledgeBaseMeta: {
    scoringMode: "deterministic_weighted_with_telemetry";
    trainedMlModel: false;
    totalExecutionObservations: number;
    totalFeedbackSignalsUsed: number;
    explanation: string;
  };
  emptyReason: string | null;
}

export interface DiscoveryUpdatesPayload {
  updates: Array<{
    id: string;
    providerId: string;
    catalogEntryId: string | null;
    categorySlug: string | null;
    eventType: string;
    sourceName: string;
    sourceUrl: string | null;
    summary: string;
    checkedAt: string;
    provider?: { name: string; slug: string };
    catalogEntry?: {
      name: string;
      slug: string;
      accessType: ProviderAccessType;
      verificationStatus: CatalogVerificationStatus;
    } | null;
  }>;
  coverage: CategoryCoverageMetrics[];
}
