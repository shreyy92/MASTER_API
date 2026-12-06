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

export type ProviderAccessType = "PUBLIC_NO_KEY" | "FREE_TIER" | "PAID";
export type ProviderStatus = "ACTIVE" | "DEGRADED" | "INACTIVE";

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
  providerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ApiProviderItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  baseUrl: string;
  documentationUrl: string | null;
  accessType: ProviderAccessType;
  status: ProviderStatus;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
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
