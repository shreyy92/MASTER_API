import { apiRequest } from "@/lib/apiClient";
import type {
  ApiCategoryItem,
  ApiKeyMetadata,
  ApiKeyScope,
  ApiKeyStatus,
  ApiProviderItem,
  AuthUser,
  BackendHealthData,
  CreatedApiKeyPayload,
  DatabaseHealthData,
  PaginatedResult,
  ProjectItem,
  ProviderAccessType,
  ProviderStatus,
  RotatedApiKeyPayload,
} from "@/types/api";

export interface ListCategoriesParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface ListProvidersParams {
  page?: number;
  limit?: number;
  search?: string;
  categorySlug?: string;
  accessType?: ProviderAccessType;
  status?: ProviderStatus;
}

function buildQueryString(
  params: Record<string, string | number | undefined>
): string {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  }
  const encoded = searchParams.toString();
  return encoded ? `?${encoded}` : "";
}

// Health & Discovery Foundation
export async function getBackendHealth(): Promise<BackendHealthData> {
  return apiRequest<BackendHealthData>("/health");
}

export async function getDatabaseHealth(): Promise<DatabaseHealthData> {
  return apiRequest<DatabaseHealthData>("/health/database");
}

export async function fetchApiCategories(
  params: ListCategoriesParams = {}
): Promise<PaginatedResult<ApiCategoryItem>> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
  });
  return apiRequest<PaginatedResult<ApiCategoryItem>>(`/categories${qs}`);
}

export async function fetchApiProviders(
  params: ListProvidersParams = {}
): Promise<PaginatedResult<ApiProviderItem>> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    categorySlug: params.categorySlug,
    accessType: params.accessType,
    status: params.status,
  });
  return apiRequest<PaginatedResult<ApiProviderItem>>(`/providers${qs}`);
}

// Authentication Endpoints
export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{
  user: AuthUser;
  defaultProject?: { id: string; name: string };
}> {
  return apiRequest("/auth/register", {
    method: "POST",
    body: input,
    skipAuthRefresh: true,
  });
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser }> {
  return apiRequest("/auth/login", {
    method: "POST",
    body: input,
    skipAuthRefresh: true,
  });
}

export async function logoutUser(): Promise<{ loggedOut: boolean }> {
  return apiRequest("/auth/logout", {
    method: "POST",
    skipAuthRefresh: true,
  });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  return apiRequest<AuthUser>("/auth/me");
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<{ user: AuthUser }> {
  return apiRequest("/auth/change-password", {
    method: "POST",
    body: input,
  });
}

export async function forgotPassword(input: {
  email: string;
}): Promise<{ accepted: boolean; emailDeliveryConfigured: boolean }> {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    body: input,
    skipAuthRefresh: true,
  });
}

export async function resetPassword(input: {
  token: string;
  newPassword: string;
}): Promise<{ passwordReset: boolean }> {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    body: input,
    skipAuthRefresh: true,
  });
}

// Project Management Endpoints
export async function fetchProjects(): Promise<{ items: ProjectItem[] }> {
  return apiRequest<{ items: ProjectItem[] }>("/projects");
}

export async function createProject(input: {
  name: string;
  description?: string;
}): Promise<ProjectItem> {
  return apiRequest<ProjectItem>("/projects", {
    method: "POST",
    body: input,
  });
}

export async function updateProject(
  id: string,
  input: { name?: string; description?: string | null }
): Promise<ProjectItem> {
  return apiRequest<ProjectItem>(`/projects/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: input,
  });
}

export async function deleteProject(
  id: string
): Promise<{ deleted: boolean; id: string }> {
  return apiRequest(`/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// API Key Management Endpoints
export async function fetchApiKeys(params?: {
  projectId?: string;
  status?: ApiKeyStatus;
}): Promise<{ items: ApiKeyMetadata[] }> {
  const qs = buildQueryString({
    projectId: params?.projectId,
    status: params?.status,
  });
  return apiRequest<{ items: ApiKeyMetadata[] }>(`/keys${qs}`);
}

export async function createApiKey(input: {
  name: string;
  projectId: string;
  scopes: ApiKeyScope[];
  expiresAt?: string | null;
}): Promise<CreatedApiKeyPayload> {
  return apiRequest<CreatedApiKeyPayload>("/keys", {
    method: "POST",
    body: input,
  });
}

export async function revokeApiKey(id: string): Promise<ApiKeyMetadata> {
  return apiRequest<ApiKeyMetadata>(
    `/keys/${encodeURIComponent(id)}/revoke`,
    {
      method: "POST",
    }
  );
}

export async function rotateApiKey(
  id: string,
  input?: { name?: string; expiresAt?: string | null }
): Promise<RotatedApiKeyPayload> {
  return apiRequest<RotatedApiKeyPayload>(
    `/keys/${encodeURIComponent(id)}/rotate`,
    {
      method: "POST",
      body: input ?? {},
    }
  );
}
