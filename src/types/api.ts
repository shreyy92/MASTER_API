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
export type ApiKeyScope = "api:read" | "api:execute" | "usage:read";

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
