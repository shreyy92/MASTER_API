import { ApiClientError, apiRequest, getApiBaseUrl } from "@/lib/apiClient";
import type {
  ApiCategoryItem,
  ApiKeyMetadata,
  ApiKeyScope,
  ApiKeyStatus,
  ApiProviderDetailItem,
  ApiProviderItem,
  AuthenticationType,
  AuthUser,
  BackendHealthData,
  BatchRefreshPayload,
  CatalogEntryDetailItem,
  CatalogEntryItem,
  CategoryRefreshPayload,
  CreatedApiKeyPayload,
  DatabaseHealthData,
  DiscoveryIngestionReport,
  DiscoverySearchPayload,
  DiscoverySearchesPayload,
  DiscoverySourceItem,
  DiscoveryStatusSnapshot,
  DiscoveryUpdatesPayload,
  DynamicCategorySummaryItem,
  ExecutableCatalogItem,
  ExecutionSuccessEnvelope,
  PaginatedResult,
  ProjectItem,
  ProviderAccessType,
  ProviderComparisonPayload,
  ProviderCredentialDto,
  ProviderCredentialSetupItem,
  ProviderHealthOverviewItem,
  ProviderStatus,
  RecommendationPayload,
  RotatedApiKeyPayload,
  RouteSuccessEnvelope,
  RoutingAnalyticsPayload,
  RoutingCapabilityItem,
  RoutingStrategy,
  UnifiedApiConfigurationDto,
  UnifiedApiStatus,
  UnifiedPreviewPayload,
  UnifiedRuntimeEnvelope,
  UsageSummaryPayload,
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
  category?: string;
  accessType?: ProviderAccessType;
  authenticationType?: AuthenticationType;
  status?: ProviderStatus;
  sortBy?: "accessType" | "name" | "createdAt";
  sortOrder?: "asc" | "desc";
}

export interface ListCatalogParams {
  category?: string;
  provider?: string;
  accessType?: ProviderAccessType;
  authenticationType?: AuthenticationType;
  status?: ProviderStatus;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: "accessType" | "name" | "lastVerifiedAt" | "createdAt";
  sortOrder?: "asc" | "desc";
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

// Health & Registry / Catalogue Endpoints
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

export async function fetchCategoryBySlug(
  slug: string,
  options?: { autoPopulate?: boolean }
): Promise<ApiCategoryItem> {
  const qs = buildQueryString({
    autoPopulate: options?.autoPopulate ? "true" : undefined,
  });
  return apiRequest<ApiCategoryItem>(
    `/categories/${encodeURIComponent(slug)}${qs}`,
    options?.autoPopulate ? { timeoutMs: 25000 } : {}
  );
}

export async function refreshCategoryDiscovery(
  slug: string
): Promise<CategoryRefreshPayload> {
  return apiRequest<CategoryRefreshPayload>(
    `/categories/${encodeURIComponent(slug)}/refresh`,
    {
      method: "POST",
      timeoutMs: 25000,
    }
  );
}

export async function discoverCategoryTopic(input: {
  topic: string;
  limit?: number;
  verifyUrls?: boolean;
}): Promise<DiscoveryIngestionReport> {
  return apiRequest<DiscoveryIngestionReport>("/categories/discover", {
    method: "POST",
    body: input,
    timeoutMs: 25000,
  });
}

export async function fetchCategoryApis(
  slug: string,
  params: ListCatalogParams = {}
): Promise<PaginatedResult<CatalogEntryItem>> {
  const qs = buildQueryString({
    provider: params.provider,
    accessType: params.accessType,
    authenticationType: params.authenticationType,
    status: params.status,
    search: params.search,
    page: params.page,
    limit: params.limit,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });
  return apiRequest<PaginatedResult<CatalogEntryItem>>(
    `/categories/${encodeURIComponent(slug)}/apis${qs}`
  );
}

export async function fetchApiProviders(
  params: ListProvidersParams = {}
): Promise<PaginatedResult<ApiProviderItem>> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    category: params.category,
    accessType: params.accessType,
    authenticationType: params.authenticationType,
    status: params.status,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });
  return apiRequest<PaginatedResult<ApiProviderItem>>(`/providers${qs}`);
}

export async function fetchProviderBySlug(
  slug: string
): Promise<ApiProviderDetailItem> {
  return apiRequest<ApiProviderDetailItem>(
    `/providers/${encodeURIComponent(slug)}`
  );
}

export async function fetchProviderApis(
  slug: string,
  params: ListCatalogParams = {}
): Promise<PaginatedResult<CatalogEntryItem>> {
  const qs = buildQueryString({
    category: params.category,
    accessType: params.accessType,
    authenticationType: params.authenticationType,
    status: params.status,
    search: params.search,
    page: params.page,
    limit: params.limit,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });
  return apiRequest<PaginatedResult<CatalogEntryItem>>(
    `/providers/${encodeURIComponent(slug)}/apis${qs}`
  );
}

export async function fetchCatalogEntries(
  params: ListCatalogParams = {}
): Promise<PaginatedResult<CatalogEntryItem>> {
  const qs = buildQueryString({
    category: params.category,
    provider: params.provider,
    accessType: params.accessType,
    authenticationType: params.authenticationType,
    status: params.status,
    search: params.search,
    page: params.page,
    limit: params.limit,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });
  return apiRequest<PaginatedResult<CatalogEntryItem>>(`/catalog${qs}`);
}

export async function searchCatalogEntries(
  params: ListCatalogParams = {}
): Promise<PaginatedResult<CatalogEntryItem>> {
  const qs = buildQueryString({
    category: params.category,
    provider: params.provider,
    accessType: params.accessType,
    authenticationType: params.authenticationType,
    status: params.status,
    search: params.search,
    page: params.page,
    limit: params.limit,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
  });
  return apiRequest<PaginatedResult<CatalogEntryItem>>(`/catalog/search${qs}`);
}

export async function fetchCatalogEntryBySlug(
  slug: string
): Promise<CatalogEntryDetailItem> {
  return apiRequest<CatalogEntryDetailItem>(
    `/catalog/${encodeURIComponent(slug)}`
  );
}

export async function fetchDiscoveryStatus(): Promise<DiscoveryStatusSnapshot> {
  return apiRequest<DiscoveryStatusSnapshot>("/discovery/status");
}

export async function fetchDiscoverySources(): Promise<{
  items: DiscoverySourceItem[];
}> {
  return apiRequest<{ items: DiscoverySourceItem[] }>("/discovery/sources");
}

export async function compareCatalogProviders(params: {
  search?: string;
  category?: string;
  slugs?: string[];
  limit?: number;
} = {}): Promise<ProviderComparisonPayload> {
  const qs = buildQueryString({
    search: params.search,
    category: params.category,
    slugs: params.slugs?.join(","),
    limit: params.limit,
  });
  return apiRequest<ProviderComparisonPayload>(`/discovery/compare${qs}`);
}

export async function fetchExecutableCatalog(): Promise<{
  items: ExecutableCatalogItem[];
}> {
  return apiRequest<{ items: ExecutableCatalogItem[] }>("/execute/catalog");
}

export async function executeCatalogApi(
  catalogSlug: string,
  apiKey: string,
  body: {
    operation: string;
    parameters: Record<string, unknown>;
    headers?: Record<string, string>;
    consent: { allowPaidProvider: boolean };
    includeRaw?: boolean;
  }
): Promise<ExecutionSuccessEnvelope> {
  const url = `${getApiBaseUrl()}/execute/${encodeURIComponent(catalogSlug)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });

  const parsed = (await res.json()) as
    | ExecutionSuccessEnvelope
    | {
        success: false;
        error?: { code?: string; message?: string; details?: unknown };
      };

  if (!res.ok || !parsed.success) {
    const errObj = !parsed.success ? parsed.error : undefined;
    throw new ApiClientError(
      res.status,
      errObj?.code ?? "EXECUTION_FAILED",
      errObj?.message ?? `Execution request failed with status ${res.status}`,
      errObj?.details
    );
  }

  return parsed;
}

export async function fetchUsageSummary(params: {
  projectId?: string;
  apiKeyId?: string;
  limit?: number;
} = {}): Promise<UsageSummaryPayload> {
  const qs = buildQueryString({
    projectId: params.projectId,
    apiKeyId: params.apiKeyId,
    limit: params.limit,
  });
  return apiRequest<UsageSummaryPayload>(`/usage/summary${qs}`);
}

export async function fetchRoutingCapabilities(): Promise<{
  items: RoutingCapabilityItem[];
}> {
  return apiRequest<{ items: RoutingCapabilityItem[] }>("/route/capabilities");
}

export async function fetchProviderHealth(): Promise<{
  items: ProviderHealthOverviewItem[];
}> {
  return apiRequest<{ items: ProviderHealthOverviewItem[] }>("/route/health");
}

export async function routeCapabilityApi(
  apiKey: string,
  body: {
    capability: string;
    parameters: Record<string, unknown>;
    headers?: Record<string, string>;
    preferences?: {
      accessPriority: RoutingStrategy;
      maxResponseTimeMs?: number | null;
      preferredRegion?: string | null;
      preferredProviderSlug?: string | null;
      providerAllowlist?: string[];
      providerDenylist?: string[];
    };
    consent?: {
      allowPaidProvider: boolean;
      allowPotentialOverage: boolean;
    };
    fallback?: {
      enabled: boolean;
      maxAttempts: number;
    };
    includeRaw?: boolean;
  }
): Promise<RouteSuccessEnvelope> {
  const url = `${getApiBaseUrl()}/route`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });

  const parsed = (await res.json()) as
    | RouteSuccessEnvelope
    | {
        success: false;
        error?: { code?: string; message?: string; details?: unknown };
      };

  if (!res.ok || !parsed.success) {
    const errObj = !parsed.success ? parsed.error : undefined;
    throw new ApiClientError(
      res.status,
      errObj?.code ?? "ROUTING_FAILED",
      errObj?.message ?? `Routing request failed with status ${res.status}`,
      errObj?.details
    );
  }

  return parsed;
}

export async function fetchRoutingAnalytics(params: {
  projectId?: string;
  limit?: number;
} = {}): Promise<RoutingAnalyticsPayload> {
  const qs = buildQueryString({
    projectId: params.projectId,
    limit: params.limit,
  });
  return apiRequest<RoutingAnalyticsPayload>(`/usage/routing${qs}`);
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

// Intelligent Multi-Source Discovery Search
export interface SearchDiscoveryParams {
  q?: string;
  projectId?: string;
  category?: string;
  accessType?: ProviderAccessType;
  noKeyOnly?: boolean;
  freeOnly?: boolean;
  freeTierOnly?: boolean;
  paidOnly?: boolean;
  authRequired?: boolean;
  authType?: AuthenticationType;
  verifiedOnly?: boolean;
  format?: string;
  feature?: string;
  region?: string;
  includeExternal?: boolean;
  sortBy?: "accessPriority" | "relevance" | "name" | "verifiedDate";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export async function searchDiscoveryApis(
  params: SearchDiscoveryParams = {}
): Promise<DiscoverySearchPayload> {
  const qs = buildQueryString({
    q: params.q,
    projectId: params.projectId,
    category: params.category,
    accessType: params.accessType,
    noKeyOnly: params.noKeyOnly !== undefined ? String(params.noKeyOnly) : undefined,
    freeOnly: params.freeOnly !== undefined ? String(params.freeOnly) : undefined,
    freeTierOnly:
      params.freeTierOnly !== undefined ? String(params.freeTierOnly) : undefined,
    paidOnly: params.paidOnly !== undefined ? String(params.paidOnly) : undefined,
    authRequired:
      params.authRequired !== undefined ? String(params.authRequired) : undefined,
    authType: params.authType,
    verifiedOnly:
      params.verifiedOnly !== undefined ? String(params.verifiedOnly) : undefined,
    format: params.format,
    feature: params.feature,
    region: params.region,
    includeExternal:
      params.includeExternal !== undefined
        ? String(params.includeExternal)
        : undefined,
    sortBy: params.sortBy,
    sortOrder: params.sortOrder,
    page: params.page,
    limit: params.limit,
  });
  return apiRequest<DiscoverySearchPayload>(`/discovery/search${qs}`);
}

export async function fetchDiscoverySearches(): Promise<DiscoverySearchesPayload> {
  return apiRequest<DiscoverySearchesPayload>("/discovery/searches");
}

export async function fetchDynamicDiscoveryCategories(): Promise<{
  items: DynamicCategorySummaryItem[];
}> {
  return apiRequest<{ items: DynamicCategorySummaryItem[] }>(
    "/discovery/categories"
  );
}

export async function fetchApiRecommendations(params: {
  q?: string;
  category?: string;
  projectId?: string;
  allowPaid?: boolean;
  autoDiscover?: boolean;
  includeExternal?: boolean;
  limit?: number;
}): Promise<RecommendationPayload> {
  const qs = buildQueryString({
    q: params.q,
    category: params.category,
    projectId: params.projectId,
    allowPaid: params.allowPaid !== undefined ? String(params.allowPaid) : undefined,
    autoDiscover:
      params.autoDiscover !== undefined ? String(params.autoDiscover) : undefined,
    includeExternal:
      params.includeExternal !== undefined
        ? String(params.includeExternal)
        : undefined,
    limit: params.limit,
  });
  return apiRequest<RecommendationPayload>(`/discovery/recommend${qs}`, {
    timeoutMs: 25000,
  });
}

export async function submitRecommendationFeedback(input: {
  query: string;
  categorySlug?: string;
  projectId?: string;
  catalogEntryId?: string;
  catalogSlug?: string;
  signalType: "SELECTED" | "HELPFUL" | "NOT_HELPFUL";
  satisfactionScore?: number;
  notes?: string;
}): Promise<{ id: string; catalogEntryId: string; signalType: string; createdAt: string }> {
  return apiRequest<{
    id: string;
    catalogEntryId: string;
    signalType: string;
    createdAt: string;
  }>("/discovery/feedback", {
    method: "POST",
    body: input,
  });
}

export async function refreshDiscoveryBatch(input?: {
  maxCategories?: number;
  minApisPerCategory?: number;
  verifyUrls?: boolean;
  ensureExpansionCategories?: boolean;
}): Promise<BatchRefreshPayload> {
  return apiRequest<BatchRefreshPayload>("/discovery/refresh", {
    method: "POST",
    body: input ?? {},
    timeoutMs: 30000,
  });
}

export async function fetchDiscoveryUpdates(params?: {
  categorySlug?: string;
  limit?: number;
}): Promise<DiscoveryUpdatesPayload> {
  const qs = buildQueryString({
    categorySlug: params?.categorySlug,
    limit: params?.limit,
  });
  return apiRequest<DiscoveryUpdatesPayload>(`/discovery/updates${qs}`);
}

// Project-Scoped Encrypted Third-Party Provider Credentials
export async function fetchProjectProviderCredentials(
  projectId?: string
): Promise<{ items: ProviderCredentialDto[] }> {
  const qs = buildQueryString({ projectId });
  return apiRequest<{ items: ProviderCredentialDto[] }>(`/credentials${qs}`);
}

export async function fetchProviderCredentialSetupOverview(
  projectId: string
): Promise<{ items: ProviderCredentialSetupItem[] }> {
  const qs = buildQueryString({ projectId });
  return apiRequest<{ items: ProviderCredentialSetupItem[] }>(
    `/credentials/providers${qs}`
  );
}

export async function saveProviderCredential(input: {
  projectId: string;
  providerSlug: string;
  label?: string;
  secret: string;
}): Promise<{ credential: ProviderCredentialDto }> {
  return apiRequest<{ credential: ProviderCredentialDto }>("/credentials", {
    method: "POST",
    body: input,
  });
}

export async function deleteProviderCredential(
  id: string
): Promise<{ deleted: true; id: string }> {
  return apiRequest<{ deleted: true; id: string }>(
    `/credentials/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

export async function revealProviderCredential(
  id: string
): Promise<{ id: string; projectId: string; providerSlug: string; secret: string }> {
  return apiRequest<{ id: string; projectId: string; providerSlug: string; secret: string }>(
    `/credentials/${encodeURIComponent(id)}/reveal`,
    {
      method: "POST",
    }
  );
}

// Unified API Builder & Runtime Endpoints
export async function previewUnifiedBuilder(params: {
  projectId: string;
  catalogSlugs: string[];
}): Promise<UnifiedPreviewPayload> {
  const qs = buildQueryString({
    projectId: params.projectId,
    catalogSlugs: params.catalogSlugs.join(","),
  });
  return apiRequest<UnifiedPreviewPayload>(`/unified-apis/preview${qs}`);
}

export async function fetchUnifiedApis(params?: {
  projectId?: string;
  status?: UnifiedApiStatus;
  page?: number;
  limit?: number;
}): Promise<PaginatedResult<UnifiedApiConfigurationDto>> {
  const qs = buildQueryString({
    projectId: params?.projectId,
    status: params?.status,
    page: params?.page,
    limit: params?.limit,
  });
  return apiRequest<PaginatedResult<UnifiedApiConfigurationDto>>(
    `/unified-apis${qs}`
  );
}

export async function createUnifiedApi(input: {
  projectId: string;
  name: string;
  slug?: string;
  topic: string;
  categorySlug?: string | null;
  description?: string | null;
  providers: Array<{
    catalogSlug: string;
    priorityOrder?: number;
    enabled?: boolean;
  }>;
  capabilities: string[];
  routingStrategy: RoutingStrategy;
  fallbackEnabled: boolean;
  maxFallbackAttempts: number;
  allowPaidProviders: boolean;
  allowPotentialOverage: boolean;
}): Promise<{ unifiedApi: UnifiedApiConfigurationDto }> {
  return apiRequest<{ unifiedApi: UnifiedApiConfigurationDto }>("/unified-apis", {
    method: "POST",
    body: input,
  });
}

export async function updateUnifiedApi(
  id: string,
  input: {
    name?: string;
    description?: string | null;
    providers?: Array<{
      catalogSlug: string;
      priorityOrder?: number;
      enabled?: boolean;
    }>;
    capabilities?: string[];
    routingStrategy?: RoutingStrategy;
    fallbackEnabled?: boolean;
    maxFallbackAttempts?: number;
    allowPaidProviders?: boolean;
    allowPotentialOverage?: boolean;
    status?: UnifiedApiStatus;
  }
): Promise<{ unifiedApi: UnifiedApiConfigurationDto }> {
  return apiRequest<{ unifiedApi: UnifiedApiConfigurationDto }>(
    `/unified-apis/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: input,
    }
  );
}

export async function deleteUnifiedApi(
  id: string
): Promise<{ deleted: true; id: string }> {
  return apiRequest<{ deleted: true; id: string }>(
    `/unified-apis/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    }
  );
}

export async function executeUnifiedEndpointWithApiKey(input: {
  apiKey: string;
  topicSlug: string;
  capability: string;
  parameters: Record<string, unknown>;
  consent?: {
    allowPaidProvider?: boolean;
    allowPotentialOverage?: boolean;
  };
  includeRaw?: boolean;
}): Promise<UnifiedRuntimeEnvelope> {
  const endpointPath = `/unified/${encodeURIComponent(input.topicSlug)}/${encodeURIComponent(input.capability)}`;
  const response = await fetch(`${getApiBaseUrl()}${endpointPath}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${input.apiKey.trim()}`,
    },
    body: JSON.stringify({
      parameters: input.parameters,
      consent: input.consent,
      includeRaw: Boolean(input.includeRaw),
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || payload.success === false) {
    const code = payload?.error?.code ?? `HTTP_${response.status}`;
    const msg =
      payload?.error?.message ??
      `Unified execution failed with status ${response.status}`;
    throw new ApiClientError(response.status, code, msg, payload?.error?.details);
  }
  return payload as UnifiedRuntimeEnvelope;
}
