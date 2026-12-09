import crypto from "node:crypto";
import type {
  ApiKeyStatus,
  AuthenticationType,
  CandidateReviewStatus,
  CandidateVerificationStatus,
  CatalogVerificationStatus,
  CategoryStatus,
  CircuitBreakerState,
  CostClassification,
  DiscoveryEvidenceType,
  DiscoveryRunStatus,
  DiscoverySourceType,
  DiscoveryTrustLevel,
  ExecutionStatus,
  Prisma,
  PrismaClient,
  ProviderAccessType,
  ProviderStatus,
  ProviderUpdateEventType,
  RecommendationSignalType,
  RoutingStatus,
  RoutingStrategy,
  UnifiedApiStatus,
  VerificationCheckStatus,
  VerificationCheckType,
} from "@prisma/client";

interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

interface ProjectRow {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface RefreshTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface PasswordResetTokenRow {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  userId: string;
  projectId: string;
  status: ApiKeyStatus;
  scopes: string[];
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  revokedAt: Date | null;
}

interface ApiCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  displayOrder: number;
  status: CategoryStatus;
  lastDiscoveryAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ApiProviderRow {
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
  openApiUrl: string | null;
  sourceUrl: string | null;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string | null;
  pricingUnit: string | null;
  paidPlanSummary: string | null;
  commercialUseAllowed: boolean | null;
  sdkSupport: string[];
  discoveryCandidateId: string | null;
  lastVerifiedAt: Date | null;
  lastCheckedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DiscoverySearchHistoryRow {
  id: string;
  userId: string | null;
  query: string;
  normalizedTopic: string;
  resultCount: number;
  sourcesQueried: string[];
  searchedAt: Date;
}

interface ProviderCredentialRow {
  id: string;
  userId: string;
  projectId: string;
  providerId: string;
  providerSlug: string;
  label: string | null;
  credentialType: AuthenticationType;
  encryptedSecret: string;
  iv: string;
  authTag: string;
  maskedHint: string;
  lastRotatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface UnifiedApiConfigurationRow {
  id: string;
  userId: string;
  projectId: string;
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
  createdAt: Date;
  updatedAt: Date;
}

interface UnifiedApiProviderRow {
  id: string;
  unifiedApiId: string;
  providerId: string;
  catalogEntryId: string;
  priorityOrder: number;
  enabled: boolean;
  createdAt: Date;
}

interface UnifiedApiCapabilityRow {
  id: string;
  unifiedApiId: string;
  capability: string;
  enabled: boolean;
  createdAt: Date;
}

interface DiscoverySourceRow {
  id: string;
  name: string;
  slug: string;
  sourceType: DiscoverySourceType;
  adapterType: string;
  baseUrl: string;
  documentationUrl: string | null;
  licenseName: string | null;
  enabled: boolean;
  trustLevel: DiscoveryTrustLevel;
  lastRunAt: Date | null;
  lastSuccessfulRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DiscoveryRunRow {
  id: string;
  sourceId: string;
  status: DiscoveryRunStatus;
  categoryFilter: string | null;
  startedAt: Date;
  completedAt: Date | null;
  discoveredCount: number;
  normalizedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  errorSummary: string | null;
  createdAt: Date;
}

interface DiscoveredCandidateRow {
  id: string;
  discoveryRunId: string;
  sourceId: string;
  providerName: string;
  providerSlug: string;
  providerDomain: string;
  apiName: string;
  apiSlug: string;
  description: string | null;
  documentationUrl: string | null;
  websiteUrl: string | null;
  baseUrl: string;
  openApiUrl: string | null;
  categorySuggestion: string;
  tags: string[];
  capabilities: string[];
  authenticationType: AuthenticationType;
  accessType: ProviderAccessType;
  rateLimit: string | null;
  freeTierLimit: string | null;
  pricingDescription: string | null;
  supportedRegions: string[];
  termsUrl: string | null;
  privacyUrl: string | null;
  licenseName: string | null;
  attributionRequired: boolean | null;
  commercialUseNotes: string | null;
  verificationStatus: CandidateVerificationStatus;
  verificationConfidence: number;
  reviewStatus: CandidateReviewStatus;
  duplicateOfCandidateId: string | null;
  duplicateOfCatalogId: string | null;
  duplicateKind: string | null;
  publishedCatalogEntryId: string | null;
  reviewNotes: string | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  lastVerifiedAt: Date | null;
  discoveredAt: Date;
  updatedAt: Date;
}

interface DiscoveryEvidenceRow {
  id: string;
  candidateId: string;
  fieldName: string;
  extractedValue: string;
  sourceUrl: string;
  sourceType: DiscoverySourceType;
  evidenceType: DiscoveryEvidenceType;
  confidence: number;
  retrievedAt: Date;
}

interface VerificationCheckRow {
  id: string;
  candidateId: string;
  checkType: VerificationCheckType;
  status: VerificationCheckStatus;
  result: string;
  sourceUrl: string | null;
  confidence: number;
  details: Prisma.JsonValue | null;
  checkedAt: Date;
}

interface ApiExecutionRow {
  id: string;
  requestId: string;
  userId: string;
  projectId: string;
  apiKeyId: string;
  catalogEntryId: string;
  providerId: string;
  operation: string;
  accessType: ProviderAccessType;
  status: ExecutionStatus;
  httpStatus: number;
  durationMs: number;
  retryCount: number;
  errorCode: string | null;
  cached: boolean;
  executedAt: Date;
}

interface RoutingExecutionRow {
  id: string;
  requestId: string;
  userId: string;
  projectId: string;
  apiKeyId: string;
  capability: string;
  strategy: RoutingStrategy;
  selectedProviderId: string | null;
  selectedCatalogEntryId: string | null;
  status: RoutingStatus;
  fallbackUsed: boolean;
  attemptCount: number;
  totalDurationMs: number;
  errorCode: string | null;
  selectionReason: string | null;
  executedAt: Date;
}

interface RoutingAttemptRow {
  id: string;
  routingExecutionId: string;
  providerId: string;
  catalogEntryId: string;
  attemptNumber: number;
  status: ExecutionStatus;
  httpStatus: number;
  durationMs: number;
  errorCode: string | null;
  circuitBreakerState: CircuitBreakerState;
  accessType: ProviderAccessType;
  costClassification: CostClassification;
  attemptedAt: Date;
}

interface ProviderCircuitBreakerRow {
  id: string;
  providerId: string;
  state: CircuitBreakerState;
  consecutiveFailures: number;
  openedAt: Date | null;
  halfOpenProbeInFlight: boolean;
  halfOpenProbeStartedAt: Date | null;
  lastSuccessAt: Date | null;
  lastFailureAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ProviderCategoryRow {
  providerId: string;
  categoryId: string;
  assignedAt: Date;
}

interface ApiCatalogEntryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  providerId: string;
  categoryId: string;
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
  capabilities: string[];
  inputParameters: Prisma.JsonValue | null;
  outputFormats: string[];
  supportedOperations: string[];
  usageRestrictions: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  deprecationNotes: string | null;
  verificationStatus: CatalogVerificationStatus;
  openApiUrl: string | null;
  sourceUrl: string | null;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string | null;
  pricingUnit: string | null;
  paidPlanSummary: string | null;
  commercialUseAllowed: boolean | null;
  sdkSupport: string[];
  discoveryCandidateId: string | null;
  lastVerifiedAt: Date | null;
  lastCheckedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DiscoverySearchHistoryRow {
  id: string;
  userId: string | null;
  query: string;
  normalizedTopic: string;
  resultCount: number;
  sourcesQueried: string[];
  searchedAt: Date;
}

interface ProviderCredentialRow {
  id: string;
  userId: string;
  projectId: string;
  providerId: string;
  providerSlug: string;
  label: string | null;
  credentialType: AuthenticationType;
  encryptedSecret: string;
  iv: string;
  authTag: string;
  maskedHint: string;
  lastRotatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface UnifiedApiConfigurationRow {
  id: string;
  userId: string;
  projectId: string;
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
  createdAt: Date;
  updatedAt: Date;
}

interface UnifiedApiProviderRow {
  id: string;
  unifiedApiId: string;
  providerId: string;
  catalogEntryId: string;
  priorityOrder: number;
  enabled: boolean;
  createdAt: Date;
}

interface UnifiedApiCapabilityRow {
  id: string;
  unifiedApiId: string;
  capability: string;
  enabled: boolean;
  createdAt: Date;
}

interface DiscoverySourceRow {
  id: string;
  name: string;
  slug: string;
  sourceType: DiscoverySourceType;
  adapterType: string;
  baseUrl: string;
  documentationUrl: string | null;
  licenseName: string | null;
  enabled: boolean;
  trustLevel: DiscoveryTrustLevel;
  lastRunAt: Date | null;
  lastSuccessfulRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface DiscoveryRunRow {
  id: string;
  sourceId: string;
  status: DiscoveryRunStatus;
  categoryFilter: string | null;
  startedAt: Date;
  completedAt: Date | null;
  discoveredCount: number;
  normalizedCount: number;
  duplicateCount: number;
  rejectedCount: number;
  errorSummary: string | null;
  createdAt: Date;
}

interface DiscoveredCandidateRow {
  id: string;
  discoveryRunId: string;
  sourceId: string;
  providerName: string;
  providerSlug: string;
  providerDomain: string;
  apiName: string;
  apiSlug: string;
  description: string | null;
  documentationUrl: string | null;
  websiteUrl: string | null;
  baseUrl: string;
  openApiUrl: string | null;
  categorySuggestion: string;
  tags: string[];
  capabilities: string[];
  authenticationType: AuthenticationType;
  accessType: ProviderAccessType;
  rateLimit: string | null;
  freeTierLimit: string | null;
  pricingDescription: string | null;
  supportedRegions: string[];
  termsUrl: string | null;
  privacyUrl: string | null;
  licenseName: string | null;
  attributionRequired: boolean | null;
  commercialUseNotes: string | null;
  verificationStatus: CandidateVerificationStatus;
  verificationConfidence: number;
  reviewStatus: CandidateReviewStatus;
  duplicateOfCandidateId: string | null;
  duplicateOfCatalogId: string | null;
  duplicateKind: string | null;
  publishedCatalogEntryId: string | null;
  reviewNotes: string | null;
  reviewedAt: Date | null;
  reviewedBy: string | null;
  lastVerifiedAt: Date | null;
  discoveredAt: Date;
  updatedAt: Date;
}

interface DiscoveryEvidenceRow {
  id: string;
  candidateId: string;
  fieldName: string;
  extractedValue: string;
  sourceUrl: string;
  sourceType: DiscoverySourceType;
  evidenceType: DiscoveryEvidenceType;
  confidence: number;
  retrievedAt: Date;
}

interface VerificationCheckRow {
  id: string;
  candidateId: string;
  checkType: VerificationCheckType;
  status: VerificationCheckStatus;
  result: string;
  sourceUrl: string | null;
  confidence: number;
  details: Prisma.JsonValue | null;
  checkedAt: Date;
}

interface ApiExecutionRow {
  id: string;
  requestId: string;
  userId: string;
  projectId: string;
  apiKeyId: string;
  catalogEntryId: string;
  providerId: string;
  operation: string;
  accessType: ProviderAccessType;
  status: ExecutionStatus;
  httpStatus: number;
  durationMs: number;
  retryCount: number;
  errorCode: string | null;
  cached: boolean;
  executedAt: Date;
}

interface RoutingExecutionRow {
  id: string;
  requestId: string;
  userId: string;
  projectId: string;
  apiKeyId: string;
  capability: string;
  strategy: RoutingStrategy;
  selectedProviderId: string | null;
  selectedCatalogEntryId: string | null;
  status: RoutingStatus;
  fallbackUsed: boolean;
  attemptCount: number;
  totalDurationMs: number;
  errorCode: string | null;
  selectionReason: string | null;
  executedAt: Date;
}

interface RoutingAttemptRow {
  id: string;
  routingExecutionId: string;
  providerId: string;
  catalogEntryId: string;
  attemptNumber: number;
  status: ExecutionStatus;
  httpStatus: number;
  durationMs: number;
  errorCode: string | null;
  circuitBreakerState: CircuitBreakerState;
  accessType: ProviderAccessType;
  costClassification: CostClassification;
  attemptedAt: Date;
}

interface ProviderCircuitBreakerRow {
  id: string;
  providerId: string;
  state: CircuitBreakerState;
  consecutiveFailures: number;
  openedAt: Date | null;
  halfOpenProbeInFlight: boolean;
  halfOpenProbeStartedAt: Date | null;
  lastSuccessAt: Date | null;
  lastFailureAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface ProviderUpdateHistoryRow {
  id: string;
  providerId: string;
  catalogEntryId: string | null;
  categorySlug: string | null;
  eventType: ProviderUpdateEventType;
  sourceName: string;
  sourceUrl: string | null;
  summary: string;
  changes: Prisma.JsonValue | null;
  checkedAt: Date;
}

interface RecommendationFeedbackRow {
  id: string;
  userId: string | null;
  projectId: string | null;
  query: string;
  normalizedTopic: string;
  categorySlug: string | null;
  catalogEntryId: string;
  providerId: string;
  signalType: RecommendationSignalType;
  satisfactionScore: number | null;
  notes: string | null;
  createdAt: Date;
}

function pickSelect<T extends Record<string, unknown>>(
  row: T,
  select?: Record<string, boolean>
): Record<string, unknown> {
  if (!select) return { ...row };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v) out[k] = row[k];
  }
  return out;
}

export function createInMemoryPrisma() {
  const users: UserRow[] = [];
  const projects: ProjectRow[] = [];
  const refreshTokens: RefreshTokenRow[] = [];
  const passwordResetTokens: PasswordResetTokenRow[] = [];
  const apiKeys: ApiKeyRow[] = [];
  const apiCategories: ApiCategoryRow[] = [];
  const apiProviders: ApiProviderRow[] = [];
  const providerCategories: ProviderCategoryRow[] = [];
  const apiCatalogEntries: ApiCatalogEntryRow[] = [];
  const discoverySources: DiscoverySourceRow[] = [];
  const discoveryRuns: DiscoveryRunRow[] = [];
  const discoveredCandidates: DiscoveredCandidateRow[] = [];
  const discoveryEvidence: DiscoveryEvidenceRow[] = [];
  const verificationChecks: VerificationCheckRow[] = [];
  const apiExecutions: ApiExecutionRow[] = [];
  const routingExecutions: RoutingExecutionRow[] = [];
  const routingAttempts: RoutingAttemptRow[] = [];
  const providerCircuitBreakers: ProviderCircuitBreakerRow[] = [];
  const discoverySearchHistories: DiscoverySearchHistoryRow[] = [];
  const providerCredentials: ProviderCredentialRow[] = [];
  const unifiedApiConfigurations: UnifiedApiConfigurationRow[] = [];
  const unifiedApiProviders: UnifiedApiProviderRow[] = [];
  const unifiedApiCapabilities: UnifiedApiCapabilityRow[] = [];
  const providerUpdateHistories: ProviderUpdateHistoryRow[] = [];
  const recommendationFeedbacks: RecommendationFeedbackRow[] = [];

  const nextId = (prefix: string) =>
    `${prefix}_${crypto.randomBytes(6).toString("hex")}`;

  function matchesContains(
    value: string | null | undefined,
    filter?: { contains?: string; mode?: string }
  ): boolean {
    if (!filter?.contains) return true;
    if (!value) return false;
    return value.toLowerCase().includes(filter.contains.toLowerCase());
  }

  function compareField(
    a: unknown,
    b: unknown,
    dir: "asc" | "desc"
  ): number {
    const mult = dir === "desc" ? -1 : 1;
    if (a instanceof Date && b instanceof Date) {
      return (a.getTime() - b.getTime()) * mult;
    }
    if (typeof a === "number" && typeof b === "number") {
      return (a - b) * mult;
    }
    const as = String(a ?? "").toLowerCase();
    const bs = String(b ?? "").toLowerCase();
    return as.localeCompare(bs) * mult;
  }

  function sortRows<T extends Record<string, unknown>>(
    rows: T[],
    orderBy?: Array<Record<string, "asc" | "desc">>
  ): T[] {
    if (!orderBy || orderBy.length === 0) return [...rows];
    return [...rows].sort((a, b) => {
      for (const spec of orderBy) {
        const [field, dir] = Object.entries(spec)[0] ?? [];
        if (!field || !dir) continue;
        const cmp = compareField(a[field], b[field], dir);
        if (cmp !== 0) return cmp;
      }
      return 0;
    });
  }

  const db = {
    _store: {
      users,
      projects,
      refreshTokens,
      passwordResetTokens,
      apiKeys,
      apiCategories,
      apiProviders,
      providerCategories,
      apiCatalogEntries,
      discoverySources,
      discoveryRuns,
      discoveredCandidates,
      discoveryEvidence,
      verificationChecks,
      apiExecutions,
      routingExecutions,
      routingAttempts,
      providerCircuitBreakers,
      discoverySearchHistories,
      providerCredentials,
      unifiedApiConfigurations,
      unifiedApiProviders,
      unifiedApiCapabilities,
      providerUpdateHistories,
      recommendationFeedbacks,
    },

    async $transaction<R>(fn: (tx: PrismaClient) => Promise<R>): Promise<R> {
      return fn(db as unknown as PrismaClient);
    },

    user: {
      async findUnique(args: {
        where: { id?: string; email?: string };
        select?: Record<string, boolean>;
      }) {
        const found = users.find((u) =>
          args.where.id ? u.id === args.where.id : u.email === args.where.email
        );
        return found ? pickSelect(found as unknown as Record<string, unknown>, args.select) : null;
      },
      async create(args: {
        data: { name: string; email: string; passwordHash: string };
        select?: Record<string, boolean>;
      }) {
        const now = new Date();
        const row: UserRow = {
          id: nextId("usr"),
          name: args.data.name,
          email: args.data.email,
          passwordHash: args.data.passwordHash,
          createdAt: now,
          updatedAt: now,
        };
        users.push(row);
        return pickSelect(row as unknown as Record<string, unknown>, args.select);
      },
      async update(args: {
        where: { id: string };
        data: Partial<UserRow>;
      }) {
        const row = users.find((u) => u.id === args.where.id);
        if (!row) throw new Error("User not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
    },

    project: {
      async findUnique(args: {
        where: { id: string };
        select?: Record<string, boolean>;
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        const row = projects.find((p) => p.id === args.where.id);
        if (!row) return null;
        const base = pickSelect(row as unknown as Record<string, unknown>, args.select);
        if (args.include?._count?.select?.apiKeys) {
          base._count = {
            apiKeys: apiKeys.filter((k) => k.projectId === row.id).length,
          };
        }
        return base;
      },
      async findMany(args: {
        where: { ownerId: string };
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        return projects
          .filter((p) => p.ownerId === args.where.ownerId)
          .map((row) => ({
            ...row,
            ...(args.include?._count?.select?.apiKeys
              ? {
                  _count: {
                    apiKeys: apiKeys.filter((k) => k.projectId === row.id).length,
                  },
                }
              : {}),
          }));
      },
      async create(args: {
        data: { name: string; description: string | null; ownerId: string };
        select?: Record<string, boolean>;
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        const now = new Date();
        const row: ProjectRow = {
          id: nextId("prj"),
          name: args.data.name,
          description: args.data.description ?? null,
          ownerId: args.data.ownerId,
          createdAt: now,
          updatedAt: now,
        };
        projects.push(row);
        const base = pickSelect(row as unknown as Record<string, unknown>, args.select);
        if (args.include?._count?.select?.apiKeys) {
          base._count = { apiKeys: 0 };
        }
        return base;
      },
      async update(args: {
        where: { id: string };
        data: { name?: string; description?: string | null };
        include?: { _count?: { select?: { apiKeys?: boolean } } };
      }) {
        const row = projects.find((p) => p.id === args.where.id);
        if (!row) throw new Error("Project not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return {
          ...row,
          ...(args.include?._count?.select?.apiKeys
            ? {
                _count: {
                  apiKeys: apiKeys.filter((k) => k.projectId === row.id).length,
                },
              }
            : {}),
        };
      },
      async delete(args: { where: { id: string } }) {
        const idx = projects.findIndex((p) => p.id === args.where.id);
        if (idx === -1) throw new Error("Project not found");
        const [removed] = projects.splice(idx, 1);
        for (let i = apiKeys.length - 1; i >= 0; i--) {
          if (apiKeys[i]!.projectId === args.where.id) apiKeys.splice(i, 1);
        }
        return removed;
      },
    },

    refreshToken: {
      async create(args: {
        data: { userId: string; tokenHash: string; expiresAt: Date };
      }) {
        const row: RefreshTokenRow = {
          id: nextId("rt"),
          userId: args.data.userId,
          tokenHash: args.data.tokenHash,
          expiresAt: args.data.expiresAt,
          revokedAt: null,
          createdAt: new Date(),
        };
        refreshTokens.push(row);
        return { ...row };
      },
      async findUnique(args: {
        where: { tokenHash: string };
        include?: { user?: { select?: Record<string, boolean> } };
      }) {
        const row = refreshTokens.find(
          (t) => t.tokenHash === args.where.tokenHash
        );
        if (!row) return null;
        const user = users.find((u) => u.id === row.userId);
        return {
          ...row,
          ...(args.include?.user && user
            ? {
                user: pickSelect(
                  user as unknown as Record<string, unknown>,
                  args.include.user.select
                ),
              }
            : {}),
        };
      },
      async update(args: {
        where: { id: string };
        data: { revokedAt: Date };
      }) {
        const row = refreshTokens.find((t) => t.id === args.where.id);
        if (!row) throw new Error("RefreshToken not found");
        row.revokedAt = args.data.revokedAt;
        return { ...row };
      },
      async updateMany(args: {
        where: { id?: string; userId?: string; tokenHash?: string; revokedAt?: null };
        data: { revokedAt: Date };
      }) {
        let count = 0;
        for (const row of refreshTokens) {
          if (args.where.id && row.id !== args.where.id) continue;
          if (args.where.userId && row.userId !== args.where.userId) continue;
          if (args.where.tokenHash && row.tokenHash !== args.where.tokenHash)
            continue;
          if (args.where.revokedAt === null && row.revokedAt !== null) continue;
          row.revokedAt = args.data.revokedAt;
          count++;
        }
        return { count };
      },
    },

    passwordResetToken: {
      async create(args: {
        data: { userId: string; tokenHash: string; expiresAt: Date };
      }) {
        const row: PasswordResetTokenRow = {
          id: nextId("prt"),
          userId: args.data.userId,
          tokenHash: args.data.tokenHash,
          expiresAt: args.data.expiresAt,
          usedAt: null,
          createdAt: new Date(),
        };
        passwordResetTokens.push(row);
        return { ...row };
      },
      async findUnique(args: {
        where: { tokenHash: string };
        select?: Record<string, boolean>;
      }) {
        const row = passwordResetTokens.find(
          (t) => t.tokenHash === args.where.tokenHash
        );
        return row
          ? pickSelect(row as unknown as Record<string, unknown>, args.select)
          : null;
      },
      async update(args: { where: { id: string }; data: { usedAt: Date } }) {
        const row = passwordResetTokens.find((t) => t.id === args.where.id);
        if (!row) throw new Error("PasswordResetToken not found");
        row.usedAt = args.data.usedAt;
        return { ...row };
      },
      async updateMany(args: {
        where: { userId: string; usedAt: null };
        data: { usedAt: Date };
      }) {
        let count = 0;
        for (const row of passwordResetTokens) {
          if (row.userId === args.where.userId && row.usedAt === null) {
            row.usedAt = args.data.usedAt;
            count++;
          }
        }
        return { count };
      },
    },

    apiKey: {
      async findMany(args: {
        where: { userId: string; projectId?: string };
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        return apiKeys
          .filter(
            (k) =>
              k.userId === args.where.userId &&
              (!args.where.projectId || k.projectId === args.where.projectId)
          )
          .map((row) => {
            const proj = projects.find((p) => p.id === row.projectId);
            return {
              ...row,
              ...(args.include?.project
                ? { project: { name: proj?.name ?? "Unknown" } }
                : {}),
            };
          });
      },
      async findUnique(args: {
        where: { id?: string; keyHash?: string };
        select?: Record<string, boolean>;
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        const row = apiKeys.find((k) =>
          args.where.id ? k.id === args.where.id : k.keyHash === args.where.keyHash
        );
        if (!row) return null;
        if (args.select) {
          return pickSelect(row as unknown as Record<string, unknown>, args.select);
        }
        const proj = projects.find((p) => p.id === row.projectId);
        return {
          ...row,
          ...(args.include?.project
            ? { project: { name: proj?.name ?? "Unknown" } }
            : {}),
        };
      },
      async create(args: {
        data: {
          name: string;
          keyPrefix: string;
          keyHash: string;
          userId: string;
          projectId: string;
          status: ApiKeyStatus;
          scopes: string[];
          expiresAt: Date | null;
        };
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        const now = new Date();
        const row: ApiKeyRow = {
          id: nextId("key"),
          name: args.data.name,
          keyPrefix: args.data.keyPrefix,
          keyHash: args.data.keyHash,
          userId: args.data.userId,
          projectId: args.data.projectId,
          status: args.data.status,
          scopes: [...args.data.scopes],
          lastUsedAt: null,
          expiresAt: args.data.expiresAt,
          createdAt: now,
          updatedAt: now,
          revokedAt: null,
        };
        apiKeys.push(row);
        const proj = projects.find((p) => p.id === row.projectId);
        return {
          ...row,
          ...(args.include?.project
            ? { project: { name: proj?.name ?? "Unknown" } }
            : {}),
        };
      },
      async update(args: {
        where: { id: string };
        data: Partial<ApiKeyRow>;
        include?: { project?: { select?: { name?: boolean } } };
      }) {
        const row = apiKeys.find((k) => k.id === args.where.id);
        if (!row) throw new Error("ApiKey not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        const proj = projects.find((p) => p.id === row.projectId);
        return {
          ...row,
          ...(args.include?.project
            ? { project: { name: proj?.name ?? "Unknown" } }
            : {}),
        };
      },
      async updateMany(args: {
        where: {
          id?: string;
          userId?: string;
          status?: ApiKeyStatus;
          revokedAt?: null;
        };
        data: Partial<ApiKeyRow>;
      }) {
        let count = 0;
        for (const row of apiKeys) {
          if (args.where.id && row.id !== args.where.id) continue;
          if (args.where.userId && row.userId !== args.where.userId) continue;
          if (args.where.status && row.status !== args.where.status) continue;
          if (args.where.revokedAt === null && row.revokedAt !== null) continue;
          Object.assign(row, args.data, { updatedAt: new Date() });
          count++;
        }
        return { count };
      },
    },

    discoverySearchHistory: {
      async create(args: {
        data: {
          userId?: string | null;
          query: string;
          normalizedTopic: string;
          resultCount?: number;
          sourcesQueried?: string[];
        };
      }) {
        const row: DiscoverySearchHistoryRow = {
          id: nextId("dsh"),
          userId: args.data.userId ?? null,
          query: args.data.query,
          normalizedTopic: args.data.normalizedTopic,
          resultCount: args.data.resultCount ?? 0,
          sourcesQueried: [...(args.data.sourcesQueried ?? [])],
          searchedAt: new Date(),
        };
        discoverySearchHistories.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: { userId?: string | null };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
      }) {
        const filtered = discoverySearchHistories.filter((r) => {
          if (args?.where?.userId !== undefined && r.userId !== args.where.userId) {
            return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoverySearchHistoryRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) =>
          args?.select
            ? pickSelect(r as unknown as Record<string, unknown>, args.select)
            : { ...r }
        );
      },
    },

    providerCredential: {
      async findMany(args?: {
        where?: { userId?: string; projectId?: string; providerSlug?: string };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
        include?: { project?: unknown; provider?: unknown };
      }) {
        const filtered = providerCredentials.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId) return false;
          if (args?.where?.providerSlug && r.providerSlug !== args.where.providerSlug)
            return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ProviderCredentialRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const prov = apiProviders.find((p) => p.id === r.providerId);
          return {
            ...r,
            ...(args?.include?.project ? { project: { name: proj?.name ?? "" } } : {}),
            ...(args?.include?.provider
              ? {
                  provider: {
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                    websiteUrl: prov?.websiteUrl ?? null,
                    documentationUrl: prov?.documentationUrl ?? null,
                    logoUrl: prov?.logoUrl ?? null,
                  },
                }
              : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_providerId?: { projectId: string; providerId: string };
        };
      }) {
        const found = providerCredentials.find((r) =>
          args.where.id
            ? r.id === args.where.id
            : args.where.projectId_providerId
              ? r.projectId === args.where.projectId_providerId.projectId &&
                r.providerId === args.where.projectId_providerId.providerId
              : false
        );
        return found ? { ...found } : null;
      },
      async upsert(args: {
        where: {
          projectId_providerId: { projectId: string; providerId: string };
        };
        update: Partial<ProviderCredentialRow>;
        create: Partial<ProviderCredentialRow> & {
          userId: string;
          projectId: string;
          providerId: string;
          providerSlug: string;
          credentialType: AuthenticationType;
          encryptedSecret: string;
          iv: string;
          authTag: string;
          maskedHint: string;
        };
      }) {
        const now = new Date();
        const existing = providerCredentials.find(
          (r) =>
            r.projectId === args.where.projectId_providerId.projectId &&
            r.providerId === args.where.projectId_providerId.providerId
        );
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ProviderCredentialRow = {
          id: nextId("pcred"),
          userId: args.create.userId,
          projectId: args.create.projectId,
          providerId: args.create.providerId,
          providerSlug: args.create.providerSlug,
          label: args.create.label ?? null,
          credentialType: args.create.credentialType,
          encryptedSecret: args.create.encryptedSecret,
          iv: args.create.iv,
          authTag: args.create.authTag,
          maskedHint: args.create.maskedHint,
          lastRotatedAt: args.create.lastRotatedAt ?? now,
          createdAt: now,
          updatedAt: now,
        };
        providerCredentials.push(row);
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = providerCredentials.findIndex((r) => r.id === args.where.id);
        if (idx === -1) throw new Error("ProviderCredential not found");
        const [removed] = providerCredentials.splice(idx, 1);
        return { ...removed! };
      },
    },

    unifiedApiConfiguration: {
      async findMany(args?: {
        where?: {
          userId?: string;
          projectId?: string;
          status?: UnifiedApiStatus;
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        select?: Record<string, boolean>;
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const filtered = unifiedApiConfigurations.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId)
            return false;
          if (args?.where?.status && r.status !== args.where.status) return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as UnifiedApiConfigurationRow[];
        return sorted.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const linkedProviders = unifiedApiProviders
            .filter((p) => p.unifiedApiId === r.id)
            .sort((a, b) => a.priorityOrder - b.priorityOrder)
            .map((up) => {
              const prov = apiProviders.find((p) => p.id === up.providerId);
              const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
              return {
                ...up,
                provider: {
                  id: prov?.id ?? "",
                  name: prov?.name ?? "",
                  slug: prov?.slug ?? "",
                  accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: prov?.authenticationType ?? "NONE",
                },
                catalogEntry: {
                  id: entry?.id ?? "",
                  name: entry?.name ?? "",
                  slug: entry?.slug ?? "",
                  accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: entry?.authenticationType ?? "NONE",
                  verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                  documentationUrl: entry?.documentationUrl ?? null,
                },
              };
            });
          const linkedCaps = unifiedApiCapabilities.filter(
            (c) => c.unifiedApiId === r.id
          );
          return {
            ...r,
            ...(args?.include?.project
              ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
              : {}),
            ...(args?.include?.providers ? { providers: linkedProviders } : {}),
            ...(args?.include?.capabilities ? { capabilities: linkedCaps } : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_slug?: { projectId: string; slug: string };
        };
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const r = unifiedApiConfigurations.find((row) =>
          args.where.id
            ? row.id === args.where.id
            : args.where.projectId_slug
              ? row.projectId === args.where.projectId_slug.projectId &&
                row.slug === args.where.projectId_slug.slug
              : false
        );
        if (!r) return null;
        const proj = projects.find((p) => p.id === r.projectId);
        const linkedProviders = unifiedApiProviders
          .filter((p) => p.unifiedApiId === r.id)
          .sort((a, b) => a.priorityOrder - b.priorityOrder)
          .map((up) => {
            const prov = apiProviders.find((p) => p.id === up.providerId);
            const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
            return {
              ...up,
              provider: {
                id: prov?.id ?? "",
                name: prov?.name ?? "",
                slug: prov?.slug ?? "",
                accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: prov?.authenticationType ?? "NONE",
              },
              catalogEntry: {
                id: entry?.id ?? "",
                name: entry?.name ?? "",
                slug: entry?.slug ?? "",
                accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: entry?.authenticationType ?? "NONE",
                verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                documentationUrl: entry?.documentationUrl ?? null,
              },
            };
          });
        const linkedCaps = unifiedApiCapabilities.filter(
          (c) => c.unifiedApiId === r.id
        );
        return {
          ...r,
          ...(args.include?.project
            ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
            : {}),
          ...(args.include?.providers ? { providers: linkedProviders } : {}),
          ...(args.include?.capabilities ? { capabilities: linkedCaps } : {}),
        };
      },
      async create(args: {
        data: Partial<UnifiedApiConfigurationRow> & {
          userId: string;
          projectId: string;
          name: string;
          slug: string;
          topic: string;
        };
      }) {
        const now = new Date();
        const row: UnifiedApiConfigurationRow = {
          id: nextId("uapi"),
          userId: args.data.userId,
          projectId: args.data.projectId,
          name: args.data.name,
          slug: args.data.slug,
          topic: args.data.topic,
          categorySlug: args.data.categorySlug ?? null,
          description: args.data.description ?? null,
          routingStrategy: args.data.routingStrategy ?? "BALANCED",
          fallbackEnabled: args.data.fallbackEnabled ?? true,
          maxFallbackAttempts: args.data.maxFallbackAttempts ?? 2,
          allowPaidProviders: args.data.allowPaidProviders ?? false,
          allowPotentialOverage: args.data.allowPotentialOverage ?? false,
          status: args.data.status ?? "ACTIVE",
          version: args.data.version ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        unifiedApiConfigurations.push(row);
        return { ...row };
      },
      async update(args: {
        where: { id: string };
        data: Partial<UnifiedApiConfigurationRow>;
      }) {
        const row = unifiedApiConfigurations.find((r) => r.id === args.where.id);
        if (!row) throw new Error("UnifiedApiConfiguration not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = unifiedApiConfigurations.findIndex(
          (r) => r.id === args.where.id
        );
        if (idx === -1) throw new Error("UnifiedApiConfiguration not found");
        const [removed] = unifiedApiConfigurations.splice(idx, 1);
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.id) {
            unifiedApiProviders.splice(i, 1);
          }
        }
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.id) {
            unifiedApiCapabilities.splice(i, 1);
          }
        }
        return { ...removed! };
      },
    },

    unifiedApiProvider: {
      async create(args: {
        data: {
          unifiedApiId: string;
          providerId: string;
          catalogEntryId: string;
          priorityOrder?: number;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiProviderRow = {
          id: nextId("uap"),
          unifiedApiId: args.data.unifiedApiId,
          providerId: args.data.providerId,
          catalogEntryId: args.data.catalogEntryId,
          priorityOrder: args.data.priorityOrder ?? 0,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiProviders.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiProviders.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    unifiedApiCapability: {
      async create(args: {
        data: {
          unifiedApiId: string;
          capability: string;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiCapabilityRow = {
          id: nextId("uac"),
          unifiedApiId: args.data.unifiedApiId,
          capability: args.data.capability,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiCapabilities.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiCapabilities.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    apiCategory: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<ApiCategoryRow>;
        create: Partial<ApiCategoryRow> & { name: string; slug: string };
      }) {
        const now = new Date();
        const existing = apiCategories.find((c) => c.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ApiCategoryRow = {
          id: nextId("cat"),
          name: args.create.name,
          slug: args.create.slug,
          description: args.create.description ?? null,
          icon: args.create.icon ?? "layers",
          displayOrder: args.create.displayOrder ?? 0,
          status: args.create.status ?? "ACTIVE",
          lastDiscoveryAt: args.create.lastDiscoveryAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiCategories.push(row);
        return { ...row };
      },
      async create(args: {
        data: Partial<ApiCategoryRow> & { name: string; slug: string };
      }) {
        const now = new Date();
        const row: ApiCategoryRow = {
          id: nextId("cat"),
          name: args.data.name,
          slug: args.data.slug,
          description: args.data.description ?? null,
          icon: args.data.icon ?? "layers",
          displayOrder: args.data.displayOrder ?? 0,
          status: args.data.status ?? "ACTIVE",
          lastDiscoveryAt: args.data.lastDiscoveryAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiCategories.push(row);
        return { ...row };
      },
      async update(args: {
        where: { id?: string; slug?: string };
        data: Partial<ApiCategoryRow>;
      }) {
        const row = apiCategories.find((c) =>
          args.where.slug ? c.slug === args.where.slug : c.id === args.where.id
        );
        if (!row) throw new Error("ApiCategory not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          status?: CategoryStatus;
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
          }>;
        };
        skip?: number;
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        include?: { _count?: { select?: { providers?: boolean; catalogEntries?: boolean } } };
      }) {
        const filtered = apiCategories.filter((row) => {
          const where = args?.where;
          if (!where) return true;
          if (where.status && row.status !== where.status) return false;
          if (where.OR && where.OR.length > 0) {
            const ok = where.OR.some(
              (cond) =>
                (cond.name && matchesContains(row.name, cond.name)) ||
                (cond.description && matchesContains(row.description, cond.description)) ||
                (cond.slug && matchesContains(row.slug, cond.slug))
            );
            if (!ok) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiCategoryRow[];
        const sliced = sorted.slice(
          args?.skip ?? 0,
          args?.take !== undefined ? (args.skip ?? 0) + args.take : undefined
        );
        return sliced.map((row) => ({
          ...row,
          ...(args?.include?._count
            ? {
                _count: {
                  providers: providerCategories.filter((pc) => pc.categoryId === row.id).length,
                  catalogEntries: apiCatalogEntries.filter((e) => e.categoryId === row.id).length,
                },
              }
            : {}),
        }));
      },
      async count(args?: {
        where?: {
          status?: CategoryStatus;
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
          }>;
        };
      }) {
        const list = await this.findMany({ where: args?.where });
        return list.length;
      },
      async findUnique(args: {
        where: { slug?: string; id?: string };
        include?: { _count?: { select?: { providers?: boolean; catalogEntries?: boolean } } };
      }) {
        const row = apiCategories.find((c) =>
          args.where.slug ? c.slug === args.where.slug : c.id === args.where.id
        );
        if (!row) return null;
        return {
          ...row,
          ...(args.include?._count
            ? {
                _count: {
                  providers: providerCategories.filter((pc) => pc.categoryId === row.id).length,
                  catalogEntries: apiCatalogEntries.filter((e) => e.categoryId === row.id).length,
                },
              }
            : {}),
        };
      },
    },

    apiProvider: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<ApiProviderRow>;
        create: Partial<ApiProviderRow> & { name: string; slug: string; baseUrl: string };
      }) {
        const now = new Date();
        const existing = apiProviders.find((p) => p.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ApiProviderRow = {
          id: nextId("prov"),
          name: args.create.name,
          slug: args.create.slug,
          description: args.create.description ?? null,
          websiteUrl: args.create.websiteUrl ?? null,
          baseUrl: args.create.baseUrl,
          documentationUrl: args.create.documentationUrl ?? null,
          logoUrl: args.create.logoUrl ?? null,
          accessType: args.create.accessType ?? "PUBLIC_NO_KEY",
          authenticationType: args.create.authenticationType ?? "NONE",
          status: args.create.status ?? "ACTIVE",
          supportedRegions: [...(args.create.supportedRegions ?? [])],
          termsUrl: args.create.termsUrl ?? null,
          privacyUrl: args.create.privacyUrl ?? null,
          verificationStatus: args.create.verificationStatus ?? "UNVERIFIED",
          sourceUrl: args.create.sourceUrl ?? null,
          lastVerifiedAt: args.create.lastVerifiedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiProviders.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          accessType?: ProviderAccessType;
          authenticationType?: AuthenticationType;
          status?: ProviderStatus;
          categories?: { some?: { category?: { slug?: string } } };
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
          }>;
        };
        skip?: number;
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        include?: {
          categories?: unknown;
          _count?: { select?: { catalogEntries?: boolean } };
        };
      }) {
        const filtered = apiProviders.filter((row) => {
          const where = args?.where;
          if (!where) return true;
          if (where.accessType && row.accessType !== where.accessType) return false;
          if (
            where.authenticationType &&
            row.authenticationType !== where.authenticationType
          ) {
            return false;
          }
          if (where.status && row.status !== where.status) return false;
          const catSlug = where.categories?.some?.category?.slug;
          if (catSlug) {
            const cat = apiCategories.find((c) => c.slug === catSlug);
            if (!cat) return false;
            const linked = providerCategories.some(
              (pc) => pc.providerId === row.id && pc.categoryId === cat.id
            );
            if (!linked) return false;
          }
          if (where.OR && where.OR.length > 0) {
            const ok = where.OR.some(
              (cond) =>
                (cond.name && matchesContains(row.name, cond.name)) ||
                (cond.description && matchesContains(row.description, cond.description)) ||
                (cond.slug && matchesContains(row.slug, cond.slug))
            );
            if (!ok) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiProviderRow[];
        const sliced = sorted.slice(
          args?.skip ?? 0,
          args?.take !== undefined ? (args.skip ?? 0) + args.take : undefined
        );
        return sliced.map((row) => ({
          ...row,
          ...(args?.include?.categories
            ? {
                categories: providerCategories
                  .filter((pc) => pc.providerId === row.id)
                  .map((pc) => {
                    const cat = apiCategories.find((c) => c.id === pc.categoryId);
                    return {
                      category: {
                        id: cat?.id ?? "",
                        name: cat?.name ?? "",
                        slug: cat?.slug ?? "",
                      },
                    };
                  }),
              }
            : {}),
          ...(args?.include?._count
            ? {
                _count: {
                  catalogEntries: apiCatalogEntries.filter((e) => e.providerId === row.id)
                    .length,
                },
              }
            : {}),
        }));
      },
      async count(args?: {
        where?: Parameters<typeof db.apiProvider.findMany>[0] extends infer T
          ? T extends { where?: infer W }
            ? W
            : never
          : never;
      }) {
        const list = await this.findMany({ where: args?.where });
        return list.length;
      },
      async findUnique(args: {
        where: { slug?: string; id?: string };
        select?: Record<string, boolean>;
        include?: {
          categories?: unknown;
          _count?: { select?: { catalogEntries?: boolean } };
        };
      }) {
        const row = apiProviders.find((p) =>
          args.where.slug ? p.slug === args.where.slug : p.id === args.where.id
        );
        if (!row) return null;
        if (args.select) {
          return pickSelect(row as unknown as Record<string, unknown>, args.select);
        }
        return {
          ...row,
          ...(args.include?.categories
            ? {
                categories: providerCategories
                  .filter((pc) => pc.providerId === row.id)
                  .map((pc) => {
                    const cat = apiCategories.find((c) => c.id === pc.categoryId);
                    return {
                      category: {
                        id: cat?.id ?? "",
                        name: cat?.name ?? "",
                        slug: cat?.slug ?? "",
                      },
                    };
                  }),
              }
            : {}),
          ...(args.include?._count
            ? {
                _count: {
                  catalogEntries: apiCatalogEntries.filter((e) => e.providerId === row.id)
                    .length,
                },
              }
            : {}),
        };
      },
    },

    providerCategory: {
      async upsert(args: {
        where: { providerId_categoryId: { providerId: string; categoryId: string } };
        update: Partial<ProviderCategoryRow>;
        create: { providerId: string; categoryId: string };
      }) {
        const key = args.where.providerId_categoryId;
        const existing = providerCategories.find(
          (pc) => pc.providerId === key.providerId && pc.categoryId === key.categoryId
        );
        if (existing) {
          Object.assign(existing, args.update);
          return { ...existing };
        }
        const row: ProviderCategoryRow = {
          providerId: args.create.providerId,
          categoryId: args.create.categoryId,
          assignedAt: new Date(),
        };
        providerCategories.push(row);
        return { ...row };
      },
    },

    apiCatalogEntry: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<ApiCatalogEntryRow>;
        create: Partial<ApiCatalogEntryRow> & {
          name: string;
          slug: string;
          providerId: string;
          categoryId: string;
          baseUrl: string;
        };
      }) {
        const now = new Date();
        const existing = apiCatalogEntries.find((e) => e.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ApiCatalogEntryRow = {
          id: nextId("cat_entry"),
          name: args.create.name,
          slug: args.create.slug,
          description: args.create.description ?? null,
          providerId: args.create.providerId,
          categoryId: args.create.categoryId,
          baseUrl: args.create.baseUrl,
          documentationUrl: args.create.documentationUrl ?? null,
          accessType: args.create.accessType ?? "PUBLIC_NO_KEY",
          authenticationType: args.create.authenticationType ?? "NONE",
          requestMethod: args.create.requestMethod ?? null,
          endpointPath: args.create.endpointPath ?? null,
          status: args.create.status ?? "ACTIVE",
          rateLimit: args.create.rateLimit ?? null,
          freeTierLimit: args.create.freeTierLimit ?? null,
          pricingDescription: args.create.pricingDescription ?? null,
          supportedRegions: [...(args.create.supportedRegions ?? [])],
          tags: [...(args.create.tags ?? [])],
          capabilities: [...(args.create.capabilities ?? [])],
          inputParameters: args.create.inputParameters ?? null,
          outputFormats: [...(args.create.outputFormats ?? [])],
          supportedOperations: [...(args.create.supportedOperations ?? [])],
          usageRestrictions: args.create.usageRestrictions ?? null,
          termsUrl: args.create.termsUrl ?? null,
          privacyUrl: args.create.privacyUrl ?? null,
          deprecationNotes: args.create.deprecationNotes ?? null,
          verificationStatus: args.create.verificationStatus ?? "UNVERIFIED",
          openApiUrl: args.create.openApiUrl ?? null,
          sourceUrl: args.create.sourceUrl ?? null,
          officialSignupUrl: args.create.officialSignupUrl ?? null,
          keyAcquisitionInstructions:
            args.create.keyAcquisitionInstructions ?? null,
          pricingUnit: args.create.pricingUnit ?? null,
          paidPlanSummary: args.create.paidPlanSummary ?? null,
          commercialUseAllowed: args.create.commercialUseAllowed ?? null,
          sdkSupport: [...(args.create.sdkSupport ?? [])],
          discoveryCandidateId: args.create.discoveryCandidateId ?? null,
          lastVerifiedAt: args.create.lastVerifiedAt ?? null,
          lastCheckedAt: args.create.lastCheckedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiCatalogEntries.push(row);
        return { ...row };
      },
      async create(args: {
        data: Partial<ApiCatalogEntryRow> & {
          name: string;
          slug: string;
          providerId: string;
          categoryId: string;
          baseUrl: string;
        };
      }) {
        const now = new Date();
        const row: ApiCatalogEntryRow = {
          id: nextId("cat_entry"),
          name: args.data.name,
          slug: args.data.slug,
          description: args.data.description ?? null,
          providerId: args.data.providerId,
          categoryId: args.data.categoryId,
          baseUrl: args.data.baseUrl,
          documentationUrl: args.data.documentationUrl ?? null,
          accessType: args.data.accessType ?? "PUBLIC_NO_KEY",
          authenticationType: args.data.authenticationType ?? "NONE",
          requestMethod: args.data.requestMethod ?? null,
          endpointPath: args.data.endpointPath ?? null,
          status: args.data.status ?? "ACTIVE",
          rateLimit: args.data.rateLimit ?? null,
          freeTierLimit: args.data.freeTierLimit ?? null,
          pricingDescription: args.data.pricingDescription ?? null,
          supportedRegions: [...(args.data.supportedRegions ?? [])],
          tags: [...(args.data.tags ?? [])],
          capabilities: [...(args.data.capabilities ?? [])],
          inputParameters: args.data.inputParameters ?? null,
          outputFormats: [...(args.data.outputFormats ?? [])],
          supportedOperations: [...(args.data.supportedOperations ?? [])],
          usageRestrictions: args.data.usageRestrictions ?? null,
          termsUrl: args.data.termsUrl ?? null,
          privacyUrl: args.data.privacyUrl ?? null,
          deprecationNotes: args.data.deprecationNotes ?? null,
          verificationStatus: args.data.verificationStatus ?? "UNVERIFIED",
          openApiUrl: args.data.openApiUrl ?? null,
          sourceUrl: args.data.sourceUrl ?? null,
          officialSignupUrl: args.data.officialSignupUrl ?? null,
          keyAcquisitionInstructions:
            args.data.keyAcquisitionInstructions ?? null,
          pricingUnit: args.data.pricingUnit ?? null,
          paidPlanSummary: args.data.paidPlanSummary ?? null,
          commercialUseAllowed: args.data.commercialUseAllowed ?? null,
          sdkSupport: [...(args.data.sdkSupport ?? [])],
          discoveryCandidateId: args.data.discoveryCandidateId ?? null,
          lastVerifiedAt: args.data.lastVerifiedAt ?? null,
          lastCheckedAt: args.data.lastCheckedAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        apiCatalogEntries.push(row);
        return { ...row };
      },
      async update(args: {
        where: { id?: string; slug?: string };
        data: Partial<ApiCatalogEntryRow>;
      }) {
        const row = apiCatalogEntries.find((e) =>
          args.where.slug ? e.slug === args.where.slug : e.id === args.where.id
        );
        if (!row) throw new Error("ApiCatalogEntry not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          categoryId?: string;
          category?: { slug?: string };
          provider?: { slug?: string };
          accessType?: ProviderAccessType;
          authenticationType?: AuthenticationType;
          verificationStatus?: CatalogVerificationStatus;
          status?: ProviderStatus;
          slug?: { in?: string[] };
          providerId?: string | { in?: string[] };
          OR?: Array<{
            name?: { contains?: string; mode?: string };
            description?: { contains?: string; mode?: string };
            slug?: { contains?: string; mode?: string };
            tags?: { has?: string };
            provider?: { name?: { contains?: string; mode?: string } };
            category?: { name?: { contains?: string; mode?: string } };
          }>;
        };
        skip?: number;
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        select?: Record<string, unknown>;
        include?: { provider?: unknown; category?: unknown };
      }) {
        const filtered = apiCatalogEntries.filter((row) => {
          const where = args?.where;
          if (!where) return true;
          const prov = apiProviders.find((p) => p.id === row.providerId);
          const cat = apiCategories.find((c) => c.id === row.categoryId);
          if (where.slug?.in && !where.slug.in.includes(row.slug)) return false;
          if (where.categoryId && row.categoryId !== where.categoryId) return false;
          if (
            where.providerId &&
            typeof where.providerId === "string" &&
            row.providerId !== where.providerId
          ) {
            return false;
          }
          if (
            where.providerId &&
            typeof where.providerId === "object" &&
            where.providerId.in &&
            !where.providerId.in.includes(row.providerId)
          ) {
            return false;
          }
          if (where.category?.slug && cat?.slug !== where.category.slug) return false;
          if (where.provider?.slug && prov?.slug !== where.provider.slug) return false;
          if (where.accessType && row.accessType !== where.accessType) return false;
          if (
            where.authenticationType &&
            row.authenticationType !== where.authenticationType
          ) {
            return false;
          }
          if (
            where.verificationStatus &&
            row.verificationStatus !== where.verificationStatus
          ) {
            return false;
          }
          if (where.status && row.status !== where.status) return false;
          if (where.OR && where.OR.length > 0) {
            const ok = where.OR.some(
              (cond) =>
                (cond.name && matchesContains(row.name, cond.name)) ||
                (cond.description && matchesContains(row.description, cond.description)) ||
                (cond.slug && matchesContains(row.slug, cond.slug)) ||
                (cond.tags?.has && row.tags.includes(cond.tags.has)) ||
                (cond.provider?.name && matchesContains(prov?.name, cond.provider.name)) ||
                (cond.category?.name && matchesContains(cat?.name, cond.category.name))
            );
            if (!ok) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiCatalogEntryRow[];
        const sliced = sorted.slice(
          args?.skip ?? 0,
          args?.take !== undefined ? (args.skip ?? 0) + args.take : undefined
        );
        return sliced.map((row) => {
          const prov = apiProviders.find((p) => p.id === row.providerId);
          const cat = apiCategories.find((c) => c.id === row.categoryId);
          return {
            ...row,
            ...(args?.include?.provider || args?.select?.provider
              ? {
                  provider: {
                    id: prov?.id ?? "",
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                    description: prov?.description ?? null,
                    baseUrl: prov?.baseUrl ?? "",
                    websiteUrl: prov?.websiteUrl ?? null,
                    documentationUrl: prov?.documentationUrl ?? null,
                    logoUrl: prov?.logoUrl ?? null,
                    accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                    authenticationType: prov?.authenticationType ?? "NONE",
                    status: prov?.status ?? "ACTIVE",
                    verificationStatus: prov?.verificationStatus ?? "VERIFIED",
                  },
                }
              : {}),
            ...(args?.include?.category
              ? {
                  category: {
                    id: cat?.id ?? "",
                    name: cat?.name ?? "",
                    slug: cat?.slug ?? "",
                    icon: cat?.icon ?? "layers",
                  },
                }
              : {}),
          };
        });
      },
      async count(args?: {
        where?: Parameters<typeof db.apiCatalogEntry.findMany>[0] extends infer T
          ? T extends { where?: infer W }
            ? W
            : never
          : never;
      }) {
        const list = await this.findMany({ where: args?.where });
        return list.length;
      },
      async findUnique(args: {
        where: { slug?: string; id?: string };
        include?: { provider?: unknown; category?: unknown };
      }) {
        const row = apiCatalogEntries.find((e) =>
          args.where.slug ? e.slug === args.where.slug : e.id === args.where.id
        );
        if (!row) return null;
        const prov = apiProviders.find((p) => p.id === row.providerId);
        const cat = apiCategories.find((c) => c.id === row.categoryId);
        return {
          ...row,
          ...(args.include?.provider
            ? {
                provider: {
                  id: prov?.id ?? "",
                  name: prov?.name ?? "",
                  slug: prov?.slug ?? "",
                  description: prov?.description ?? null,
                  baseUrl: prov?.baseUrl ?? "",
                  websiteUrl: prov?.websiteUrl ?? null,
                  documentationUrl: prov?.documentationUrl ?? null,
                  accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: prov?.authenticationType ?? "NONE",
                  status: prov?.status ?? "ACTIVE",
                  verificationStatus: prov?.verificationStatus ?? "VERIFIED",
                },
              }
            : {}),
          ...(args.include?.category
            ? {
                category: {
                  id: cat?.id ?? "",
                  name: cat?.name ?? "",
                  slug: cat?.slug ?? "",
                  icon: cat?.icon ?? "layers",
                },
              }
            : {}),
        };
      },
    },

    discoverySource: {
      async upsert(args: {
        where: { slug: string };
        update: Partial<DiscoverySourceRow>;
        create: Partial<DiscoverySourceRow> & {
          name: string;
          slug: string;
          sourceType: DiscoverySourceType;
          adapterType: string;
          baseUrl: string;
        };
      }) {
        const now = new Date();
        const existing = discoverySources.find((s) => s.slug === args.where.slug);
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: DiscoverySourceRow = {
          id: nextId("dsrc"),
          name: args.create.name,
          slug: args.create.slug,
          sourceType: args.create.sourceType,
          adapterType: args.create.adapterType,
          baseUrl: args.create.baseUrl,
          documentationUrl: args.create.documentationUrl ?? null,
          licenseName: args.create.licenseName ?? null,
          enabled: args.create.enabled ?? true,
          trustLevel: args.create.trustLevel ?? "UNTRUSTED",
          lastRunAt: args.create.lastRunAt ?? null,
          lastSuccessfulRunAt: args.create.lastSuccessfulRunAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        discoverySources.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: { enabled?: boolean };
        orderBy?: Array<Record<string, "asc" | "desc">>;
      }) {
        const filtered = discoverySources.filter((s) =>
          args?.where?.enabled !== undefined ? s.enabled === args.where.enabled : true
        );
        return sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoverySourceRow[];
      },
      async count(args?: { where?: { enabled?: boolean } }) {
        return (await this.findMany({ where: args?.where })).length;
      },
      async findUnique(args: { where: { slug?: string; id?: string } }) {
        const found = discoverySources.find((s) =>
          args.where.slug ? s.slug === args.where.slug : s.id === args.where.id
        );
        return found ? { ...found } : null;
      },
      async update(args: {
        where: { id?: string; slug?: string };
        data: Partial<DiscoverySourceRow>;
      }) {
        const found = discoverySources.find((s) =>
          args.where.id ? s.id === args.where.id : s.slug === args.where.slug
        );
        if (!found) throw new Error("DiscoverySource not found");
        Object.assign(found, args.data, { updatedAt: new Date() });
        return { ...found };
      },
      async updateMany(args: {
        where: {
          id?: string;
          publishedCatalogEntryId?: null;
          reviewStatus?: { notIn?: CandidateReviewStatus[] };
        };
        data: Partial<DiscoveredCandidateRow>;
      }) {
        let count = 0;
        for (const row of discoveredCandidates) {
          if (args.where.id && row.id !== args.where.id) continue;
          if (
            args.where.publishedCatalogEntryId === null &&
            row.publishedCatalogEntryId !== null
          ) {
            continue;
          }
          if (
            args.where.reviewStatus?.notIn &&
            args.where.reviewStatus.notIn.includes(row.reviewStatus)
          ) {
            continue;
          }
          Object.assign(row, args.data, { updatedAt: new Date() });
          count++;
        }
        return { count };
      },
    },

    discoverySearchHistory: {
      async create(args: {
        data: {
          userId?: string | null;
          query: string;
          normalizedTopic: string;
          resultCount?: number;
          sourcesQueried?: string[];
        };
      }) {
        const row: DiscoverySearchHistoryRow = {
          id: nextId("dsh"),
          userId: args.data.userId ?? null,
          query: args.data.query,
          normalizedTopic: args.data.normalizedTopic,
          resultCount: args.data.resultCount ?? 0,
          sourcesQueried: [...(args.data.sourcesQueried ?? [])],
          searchedAt: new Date(),
        };
        discoverySearchHistories.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: { userId?: string | null };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
      }) {
        const filtered = discoverySearchHistories.filter((r) => {
          if (args?.where?.userId !== undefined && r.userId !== args.where.userId) {
            return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoverySearchHistoryRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) =>
          args?.select
            ? pickSelect(r as unknown as Record<string, unknown>, args.select)
            : { ...r }
        );
      },
    },

    providerCredential: {
      async findMany(args?: {
        where?: { userId?: string; projectId?: string; providerSlug?: string };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
        include?: { project?: unknown; provider?: unknown };
      }) {
        const filtered = providerCredentials.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId) return false;
          if (args?.where?.providerSlug && r.providerSlug !== args.where.providerSlug)
            return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ProviderCredentialRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const prov = apiProviders.find((p) => p.id === r.providerId);
          return {
            ...r,
            ...(args?.include?.project ? { project: { name: proj?.name ?? "" } } : {}),
            ...(args?.include?.provider
              ? {
                  provider: {
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                    websiteUrl: prov?.websiteUrl ?? null,
                    documentationUrl: prov?.documentationUrl ?? null,
                    logoUrl: prov?.logoUrl ?? null,
                  },
                }
              : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_providerId?: { projectId: string; providerId: string };
        };
      }) {
        const found = providerCredentials.find((r) =>
          args.where.id
            ? r.id === args.where.id
            : args.where.projectId_providerId
              ? r.projectId === args.where.projectId_providerId.projectId &&
                r.providerId === args.where.projectId_providerId.providerId
              : false
        );
        return found ? { ...found } : null;
      },
      async upsert(args: {
        where: {
          projectId_providerId: { projectId: string; providerId: string };
        };
        update: Partial<ProviderCredentialRow>;
        create: Partial<ProviderCredentialRow> & {
          userId: string;
          projectId: string;
          providerId: string;
          providerSlug: string;
          credentialType: AuthenticationType;
          encryptedSecret: string;
          iv: string;
          authTag: string;
          maskedHint: string;
        };
      }) {
        const now = new Date();
        const existing = providerCredentials.find(
          (r) =>
            r.projectId === args.where.projectId_providerId.projectId &&
            r.providerId === args.where.projectId_providerId.providerId
        );
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ProviderCredentialRow = {
          id: nextId("pcred"),
          userId: args.create.userId,
          projectId: args.create.projectId,
          providerId: args.create.providerId,
          providerSlug: args.create.providerSlug,
          label: args.create.label ?? null,
          credentialType: args.create.credentialType,
          encryptedSecret: args.create.encryptedSecret,
          iv: args.create.iv,
          authTag: args.create.authTag,
          maskedHint: args.create.maskedHint,
          lastRotatedAt: args.create.lastRotatedAt ?? now,
          createdAt: now,
          updatedAt: now,
        };
        providerCredentials.push(row);
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = providerCredentials.findIndex((r) => r.id === args.where.id);
        if (idx === -1) throw new Error("ProviderCredential not found");
        const [removed] = providerCredentials.splice(idx, 1);
        return { ...removed! };
      },
    },

    unifiedApiConfiguration: {
      async findMany(args?: {
        where?: {
          userId?: string;
          projectId?: string;
          status?: UnifiedApiStatus;
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        select?: Record<string, boolean>;
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const filtered = unifiedApiConfigurations.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId)
            return false;
          if (args?.where?.status && r.status !== args.where.status) return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as UnifiedApiConfigurationRow[];
        return sorted.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const linkedProviders = unifiedApiProviders
            .filter((p) => p.unifiedApiId === r.id)
            .sort((a, b) => a.priorityOrder - b.priorityOrder)
            .map((up) => {
              const prov = apiProviders.find((p) => p.id === up.providerId);
              const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
              return {
                ...up,
                provider: {
                  id: prov?.id ?? "",
                  name: prov?.name ?? "",
                  slug: prov?.slug ?? "",
                  accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: prov?.authenticationType ?? "NONE",
                },
                catalogEntry: {
                  id: entry?.id ?? "",
                  name: entry?.name ?? "",
                  slug: entry?.slug ?? "",
                  accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: entry?.authenticationType ?? "NONE",
                  verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                  documentationUrl: entry?.documentationUrl ?? null,
                },
              };
            });
          const linkedCaps = unifiedApiCapabilities.filter(
            (c) => c.unifiedApiId === r.id
          );
          return {
            ...r,
            ...(args?.include?.project
              ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
              : {}),
            ...(args?.include?.providers ? { providers: linkedProviders } : {}),
            ...(args?.include?.capabilities ? { capabilities: linkedCaps } : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_slug?: { projectId: string; slug: string };
        };
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const r = unifiedApiConfigurations.find((row) =>
          args.where.id
            ? row.id === args.where.id
            : args.where.projectId_slug
              ? row.projectId === args.where.projectId_slug.projectId &&
                row.slug === args.where.projectId_slug.slug
              : false
        );
        if (!r) return null;
        const proj = projects.find((p) => p.id === r.projectId);
        const linkedProviders = unifiedApiProviders
          .filter((p) => p.unifiedApiId === r.id)
          .sort((a, b) => a.priorityOrder - b.priorityOrder)
          .map((up) => {
            const prov = apiProviders.find((p) => p.id === up.providerId);
            const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
            return {
              ...up,
              provider: {
                id: prov?.id ?? "",
                name: prov?.name ?? "",
                slug: prov?.slug ?? "",
                accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: prov?.authenticationType ?? "NONE",
              },
              catalogEntry: {
                id: entry?.id ?? "",
                name: entry?.name ?? "",
                slug: entry?.slug ?? "",
                accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: entry?.authenticationType ?? "NONE",
                verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                documentationUrl: entry?.documentationUrl ?? null,
              },
            };
          });
        const linkedCaps = unifiedApiCapabilities.filter(
          (c) => c.unifiedApiId === r.id
        );
        return {
          ...r,
          ...(args.include?.project
            ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
            : {}),
          ...(args.include?.providers ? { providers: linkedProviders } : {}),
          ...(args.include?.capabilities ? { capabilities: linkedCaps } : {}),
        };
      },
      async create(args: {
        data: Partial<UnifiedApiConfigurationRow> & {
          userId: string;
          projectId: string;
          name: string;
          slug: string;
          topic: string;
        };
      }) {
        const now = new Date();
        const row: UnifiedApiConfigurationRow = {
          id: nextId("uapi"),
          userId: args.data.userId,
          projectId: args.data.projectId,
          name: args.data.name,
          slug: args.data.slug,
          topic: args.data.topic,
          categorySlug: args.data.categorySlug ?? null,
          description: args.data.description ?? null,
          routingStrategy: args.data.routingStrategy ?? "BALANCED",
          fallbackEnabled: args.data.fallbackEnabled ?? true,
          maxFallbackAttempts: args.data.maxFallbackAttempts ?? 2,
          allowPaidProviders: args.data.allowPaidProviders ?? false,
          allowPotentialOverage: args.data.allowPotentialOverage ?? false,
          status: args.data.status ?? "ACTIVE",
          version: args.data.version ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        unifiedApiConfigurations.push(row);
        return { ...row };
      },
      async update(args: {
        where: { id: string };
        data: Partial<UnifiedApiConfigurationRow>;
      }) {
        const row = unifiedApiConfigurations.find((r) => r.id === args.where.id);
        if (!row) throw new Error("UnifiedApiConfiguration not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = unifiedApiConfigurations.findIndex(
          (r) => r.id === args.where.id
        );
        if (idx === -1) throw new Error("UnifiedApiConfiguration not found");
        const [removed] = unifiedApiConfigurations.splice(idx, 1);
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.id) {
            unifiedApiProviders.splice(i, 1);
          }
        }
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.id) {
            unifiedApiCapabilities.splice(i, 1);
          }
        }
        return { ...removed! };
      },
    },

    unifiedApiProvider: {
      async create(args: {
        data: {
          unifiedApiId: string;
          providerId: string;
          catalogEntryId: string;
          priorityOrder?: number;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiProviderRow = {
          id: nextId("uap"),
          unifiedApiId: args.data.unifiedApiId,
          providerId: args.data.providerId,
          catalogEntryId: args.data.catalogEntryId,
          priorityOrder: args.data.priorityOrder ?? 0,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiProviders.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiProviders.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    unifiedApiCapability: {
      async create(args: {
        data: {
          unifiedApiId: string;
          capability: string;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiCapabilityRow = {
          id: nextId("uac"),
          unifiedApiId: args.data.unifiedApiId,
          capability: args.data.capability,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiCapabilities.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiCapabilities.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    discoveryRun: {
      async findFirst(args?: {
        where?: { sourceId?: string; status?: DiscoveryRunStatus };
      }) {
        const found = discoveryRuns.find(
          (r) =>
            (!args?.where?.sourceId || r.sourceId === args.where.sourceId) &&
            (!args?.where?.status || r.status === args.where.status)
        );
        return found ? { ...found } : null;
      },
      async create(args: {
        data: {
          sourceId: string;
          status?: DiscoveryRunStatus;
          categoryFilter?: string | null;
          startedAt?: Date;
        };
      }) {
        const now = new Date();
        const row: DiscoveryRunRow = {
          id: nextId("drun"),
          sourceId: args.data.sourceId,
          status: args.data.status ?? "PENDING",
          categoryFilter: args.data.categoryFilter ?? null,
          startedAt: args.data.startedAt ?? now,
          completedAt: null,
          discoveredCount: 0,
          normalizedCount: 0,
          duplicateCount: 0,
          rejectedCount: 0,
          errorSummary: null,
          createdAt: now,
        };
        discoveryRuns.push(row);
        return { ...row };
      },
      async update(args: { where: { id: string }; data: Partial<DiscoveryRunRow> }) {
        const found = discoveryRuns.find((r) => r.id === args.where.id);
        if (!found) throw new Error("DiscoveryRun not found");
        Object.assign(found, args.data);
        return { ...found };
      },
      async findMany(args?: {
        where?: { status?: { in?: DiscoveryRunStatus[] } };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        include?: { source?: unknown };
      }) {
        const filtered = discoveryRuns.filter((r) =>
          args?.where?.status?.in ? args.where.status.in.includes(r.status) : true
        );
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoveryRunRow[];
        const sliced = sorted.slice(0, args?.take);
        return sliced.map((r) => ({
          ...r,
          ...(args?.include?.source
            ? {
                source: discoverySources.find((s) => s.id === r.sourceId) ?? null,
              }
            : {}),
        }));
      },
      async count() {
        return discoveryRuns.length;
      },
    },

    discoveredCandidate: {
      async create(args: { data: Partial<DiscoveredCandidateRow> & { discoveryRunId: string; sourceId: string; providerName: string; providerSlug: string; providerDomain: string; apiName: string; apiSlug: string; baseUrl: string; categorySuggestion: string } }) {
        const now = new Date();
        const row: DiscoveredCandidateRow = {
          id: nextId("cand"),
          discoveryRunId: args.data.discoveryRunId,
          sourceId: args.data.sourceId,
          providerName: args.data.providerName,
          providerSlug: args.data.providerSlug,
          providerDomain: args.data.providerDomain,
          apiName: args.data.apiName,
          apiSlug: args.data.apiSlug,
          description: args.data.description ?? null,
          documentationUrl: args.data.documentationUrl ?? null,
          websiteUrl: args.data.websiteUrl ?? null,
          baseUrl: args.data.baseUrl,
          openApiUrl: args.data.openApiUrl ?? null,
          categorySuggestion: args.data.categorySuggestion,
          tags: [...(args.data.tags ?? [])],
          capabilities: [...(args.data.capabilities ?? [])],
          authenticationType: args.data.authenticationType ?? "UNKNOWN",
          accessType: args.data.accessType ?? "UNKNOWN",
          rateLimit: args.data.rateLimit ?? null,
          freeTierLimit: args.data.freeTierLimit ?? null,
          pricingDescription: args.data.pricingDescription ?? null,
          supportedRegions: [...(args.data.supportedRegions ?? [])],
          termsUrl: args.data.termsUrl ?? null,
          privacyUrl: args.data.privacyUrl ?? null,
          licenseName: args.data.licenseName ?? null,
          attributionRequired: args.data.attributionRequired ?? null,
          commercialUseNotes: args.data.commercialUseNotes ?? null,
          verificationStatus: args.data.verificationStatus ?? "UNVERIFIED",
          verificationConfidence: args.data.verificationConfidence ?? 0,
          reviewStatus: args.data.reviewStatus ?? "PENDING",
          duplicateOfCandidateId: args.data.duplicateOfCandidateId ?? null,
          duplicateOfCatalogId: args.data.duplicateOfCatalogId ?? null,
          duplicateKind: args.data.duplicateKind ?? null,
          publishedCatalogEntryId: args.data.publishedCatalogEntryId ?? null,
          reviewNotes: args.data.reviewNotes ?? null,
          reviewedAt: args.data.reviewedAt ?? null,
          reviewedBy: args.data.reviewedBy ?? null,
          lastVerifiedAt: args.data.lastVerifiedAt ?? null,
          discoveredAt: now,
          updatedAt: now,
        };
        discoveredCandidates.push(row);
        return { ...row };
      },
      async findUnique(args: {
        where: { id: string };
        include?: {
          source?: boolean;
          discoveryRun?: boolean;
          evidence?: boolean;
          verificationChecks?: boolean;
        };
      }) {
        const row = discoveredCandidates.find((c) => c.id === args.where.id);
        if (!row) return null;
        return {
          ...row,
          ...(args.include?.source
            ? { source: discoverySources.find((s) => s.id === row.sourceId) }
            : {}),
          ...(args.include?.discoveryRun
            ? { discoveryRun: discoveryRuns.find((r) => r.id === row.discoveryRunId) }
            : {}),
          ...(args.include?.evidence
            ? { evidence: discoveryEvidence.filter((e) => e.candidateId === row.id) }
            : {}),
          ...(args.include?.verificationChecks
            ? {
                verificationChecks: verificationChecks.filter(
                  (v) => v.candidateId === row.id
                ),
              }
            : {}),
        };
      },
      async findMany(args?: {
        where?: {
          reviewStatus?:
            | CandidateReviewStatus
            | { in?: CandidateReviewStatus[]; notIn?: CandidateReviewStatus[] };
          verificationStatus?:
            | CandidateVerificationStatus
            | { in?: CandidateVerificationStatus[] };
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        include?: { source?: unknown };
      }) {
        const filtered = discoveredCandidates.filter((row) => {
          const rs = args?.where?.reviewStatus;
          if (typeof rs === "string" && row.reviewStatus !== rs) return false;
          if (rs && typeof rs === "object") {
            if (rs.in && !rs.in.includes(row.reviewStatus)) return false;
            if (rs.notIn && rs.notIn.includes(row.reviewStatus)) return false;
          }
          const vs = args?.where?.verificationStatus;
          if (typeof vs === "string" && row.verificationStatus !== vs) return false;
          if (vs && typeof vs === "object" && vs.in) {
            if (!vs.in.includes(row.verificationStatus)) return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoveredCandidateRow[];
        return sorted.slice(0, args?.take).map((row) => ({
          ...row,
          ...(args?.include?.source
            ? { source: discoverySources.find((s) => s.id === row.sourceId) }
            : {}),
        }));
      },
      async count(args?: {
        where?: {
          reviewStatus?:
            | CandidateReviewStatus
            | { in?: CandidateReviewStatus[]; notIn?: CandidateReviewStatus[] };
          verificationStatus?: CandidateVerificationStatus;
        };
      }) {
        return (await this.findMany({ where: args?.where })).length;
      },
      async update(args: {
        where: { id: string };
        data: Partial<DiscoveredCandidateRow>;
      }) {
        const found = discoveredCandidates.find((c) => c.id === args.where.id);
        if (!found) throw new Error("DiscoveredCandidate not found");
        Object.assign(found, args.data, { updatedAt: new Date() });
        return { ...found };
      },
      async updateMany(args: {
        where: {
          id?: string;
          publishedCatalogEntryId?: null;
          reviewStatus?: { notIn?: CandidateReviewStatus[] };
        };
        data: Partial<DiscoveredCandidateRow>;
      }) {
        let count = 0;
        for (const row of discoveredCandidates) {
          if (args.where.id && row.id !== args.where.id) continue;
          if (
            args.where.publishedCatalogEntryId === null &&
            row.publishedCatalogEntryId !== null
          ) {
            continue;
          }
          if (
            args.where.reviewStatus?.notIn &&
            args.where.reviewStatus.notIn.includes(row.reviewStatus)
          ) {
            continue;
          }
          Object.assign(row, args.data, { updatedAt: new Date() });
          count++;
        }
        return { count };
      },
    },

    discoverySearchHistory: {
      async create(args: {
        data: {
          userId?: string | null;
          query: string;
          normalizedTopic: string;
          resultCount?: number;
          sourcesQueried?: string[];
        };
      }) {
        const row: DiscoverySearchHistoryRow = {
          id: nextId("dsh"),
          userId: args.data.userId ?? null,
          query: args.data.query,
          normalizedTopic: args.data.normalizedTopic,
          resultCount: args.data.resultCount ?? 0,
          sourcesQueried: [...(args.data.sourcesQueried ?? [])],
          searchedAt: new Date(),
        };
        discoverySearchHistories.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: { userId?: string | null };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
      }) {
        const filtered = discoverySearchHistories.filter((r) => {
          if (args?.where?.userId !== undefined && r.userId !== args.where.userId) {
            return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoverySearchHistoryRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) =>
          args?.select
            ? pickSelect(r as unknown as Record<string, unknown>, args.select)
            : { ...r }
        );
      },
    },

    providerCredential: {
      async findMany(args?: {
        where?: { userId?: string; projectId?: string; providerSlug?: string };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
        include?: { project?: unknown; provider?: unknown };
      }) {
        const filtered = providerCredentials.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId) return false;
          if (args?.where?.providerSlug && r.providerSlug !== args.where.providerSlug)
            return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ProviderCredentialRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const prov = apiProviders.find((p) => p.id === r.providerId);
          return {
            ...r,
            ...(args?.include?.project ? { project: { name: proj?.name ?? "" } } : {}),
            ...(args?.include?.provider
              ? {
                  provider: {
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                    websiteUrl: prov?.websiteUrl ?? null,
                    documentationUrl: prov?.documentationUrl ?? null,
                    logoUrl: prov?.logoUrl ?? null,
                  },
                }
              : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_providerId?: { projectId: string; providerId: string };
        };
      }) {
        const found = providerCredentials.find((r) =>
          args.where.id
            ? r.id === args.where.id
            : args.where.projectId_providerId
              ? r.projectId === args.where.projectId_providerId.projectId &&
                r.providerId === args.where.projectId_providerId.providerId
              : false
        );
        return found ? { ...found } : null;
      },
      async upsert(args: {
        where: {
          projectId_providerId: { projectId: string; providerId: string };
        };
        update: Partial<ProviderCredentialRow>;
        create: Partial<ProviderCredentialRow> & {
          userId: string;
          projectId: string;
          providerId: string;
          providerSlug: string;
          credentialType: AuthenticationType;
          encryptedSecret: string;
          iv: string;
          authTag: string;
          maskedHint: string;
        };
      }) {
        const now = new Date();
        const existing = providerCredentials.find(
          (r) =>
            r.projectId === args.where.projectId_providerId.projectId &&
            r.providerId === args.where.projectId_providerId.providerId
        );
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ProviderCredentialRow = {
          id: nextId("pcred"),
          userId: args.create.userId,
          projectId: args.create.projectId,
          providerId: args.create.providerId,
          providerSlug: args.create.providerSlug,
          label: args.create.label ?? null,
          credentialType: args.create.credentialType,
          encryptedSecret: args.create.encryptedSecret,
          iv: args.create.iv,
          authTag: args.create.authTag,
          maskedHint: args.create.maskedHint,
          lastRotatedAt: args.create.lastRotatedAt ?? now,
          createdAt: now,
          updatedAt: now,
        };
        providerCredentials.push(row);
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = providerCredentials.findIndex((r) => r.id === args.where.id);
        if (idx === -1) throw new Error("ProviderCredential not found");
        const [removed] = providerCredentials.splice(idx, 1);
        return { ...removed! };
      },
    },

    unifiedApiConfiguration: {
      async findMany(args?: {
        where?: {
          userId?: string;
          projectId?: string;
          status?: UnifiedApiStatus;
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        select?: Record<string, boolean>;
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const filtered = unifiedApiConfigurations.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId)
            return false;
          if (args?.where?.status && r.status !== args.where.status) return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as UnifiedApiConfigurationRow[];
        return sorted.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const linkedProviders = unifiedApiProviders
            .filter((p) => p.unifiedApiId === r.id)
            .sort((a, b) => a.priorityOrder - b.priorityOrder)
            .map((up) => {
              const prov = apiProviders.find((p) => p.id === up.providerId);
              const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
              return {
                ...up,
                provider: {
                  id: prov?.id ?? "",
                  name: prov?.name ?? "",
                  slug: prov?.slug ?? "",
                  accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: prov?.authenticationType ?? "NONE",
                },
                catalogEntry: {
                  id: entry?.id ?? "",
                  name: entry?.name ?? "",
                  slug: entry?.slug ?? "",
                  accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: entry?.authenticationType ?? "NONE",
                  verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                  documentationUrl: entry?.documentationUrl ?? null,
                },
              };
            });
          const linkedCaps = unifiedApiCapabilities.filter(
            (c) => c.unifiedApiId === r.id
          );
          return {
            ...r,
            ...(args?.include?.project
              ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
              : {}),
            ...(args?.include?.providers ? { providers: linkedProviders } : {}),
            ...(args?.include?.capabilities ? { capabilities: linkedCaps } : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_slug?: { projectId: string; slug: string };
        };
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const r = unifiedApiConfigurations.find((row) =>
          args.where.id
            ? row.id === args.where.id
            : args.where.projectId_slug
              ? row.projectId === args.where.projectId_slug.projectId &&
                row.slug === args.where.projectId_slug.slug
              : false
        );
        if (!r) return null;
        const proj = projects.find((p) => p.id === r.projectId);
        const linkedProviders = unifiedApiProviders
          .filter((p) => p.unifiedApiId === r.id)
          .sort((a, b) => a.priorityOrder - b.priorityOrder)
          .map((up) => {
            const prov = apiProviders.find((p) => p.id === up.providerId);
            const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
            return {
              ...up,
              provider: {
                id: prov?.id ?? "",
                name: prov?.name ?? "",
                slug: prov?.slug ?? "",
                accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: prov?.authenticationType ?? "NONE",
              },
              catalogEntry: {
                id: entry?.id ?? "",
                name: entry?.name ?? "",
                slug: entry?.slug ?? "",
                accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: entry?.authenticationType ?? "NONE",
                verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                documentationUrl: entry?.documentationUrl ?? null,
              },
            };
          });
        const linkedCaps = unifiedApiCapabilities.filter(
          (c) => c.unifiedApiId === r.id
        );
        return {
          ...r,
          ...(args.include?.project
            ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
            : {}),
          ...(args.include?.providers ? { providers: linkedProviders } : {}),
          ...(args.include?.capabilities ? { capabilities: linkedCaps } : {}),
        };
      },
      async create(args: {
        data: Partial<UnifiedApiConfigurationRow> & {
          userId: string;
          projectId: string;
          name: string;
          slug: string;
          topic: string;
        };
      }) {
        const now = new Date();
        const row: UnifiedApiConfigurationRow = {
          id: nextId("uapi"),
          userId: args.data.userId,
          projectId: args.data.projectId,
          name: args.data.name,
          slug: args.data.slug,
          topic: args.data.topic,
          categorySlug: args.data.categorySlug ?? null,
          description: args.data.description ?? null,
          routingStrategy: args.data.routingStrategy ?? "BALANCED",
          fallbackEnabled: args.data.fallbackEnabled ?? true,
          maxFallbackAttempts: args.data.maxFallbackAttempts ?? 2,
          allowPaidProviders: args.data.allowPaidProviders ?? false,
          allowPotentialOverage: args.data.allowPotentialOverage ?? false,
          status: args.data.status ?? "ACTIVE",
          version: args.data.version ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        unifiedApiConfigurations.push(row);
        return { ...row };
      },
      async update(args: {
        where: { id: string };
        data: Partial<UnifiedApiConfigurationRow>;
      }) {
        const row = unifiedApiConfigurations.find((r) => r.id === args.where.id);
        if (!row) throw new Error("UnifiedApiConfiguration not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = unifiedApiConfigurations.findIndex(
          (r) => r.id === args.where.id
        );
        if (idx === -1) throw new Error("UnifiedApiConfiguration not found");
        const [removed] = unifiedApiConfigurations.splice(idx, 1);
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.id) {
            unifiedApiProviders.splice(i, 1);
          }
        }
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.id) {
            unifiedApiCapabilities.splice(i, 1);
          }
        }
        return { ...removed! };
      },
    },

    unifiedApiProvider: {
      async create(args: {
        data: {
          unifiedApiId: string;
          providerId: string;
          catalogEntryId: string;
          priorityOrder?: number;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiProviderRow = {
          id: nextId("uap"),
          unifiedApiId: args.data.unifiedApiId,
          providerId: args.data.providerId,
          catalogEntryId: args.data.catalogEntryId,
          priorityOrder: args.data.priorityOrder ?? 0,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiProviders.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiProviders.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    unifiedApiCapability: {
      async create(args: {
        data: {
          unifiedApiId: string;
          capability: string;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiCapabilityRow = {
          id: nextId("uac"),
          unifiedApiId: args.data.unifiedApiId,
          capability: args.data.capability,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiCapabilities.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiCapabilities.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    discoveryEvidence: {
      async create(args: {
        data: Omit<DiscoveryEvidenceRow, "id" | "retrievedAt">;
      }) {
        const row: DiscoveryEvidenceRow = {
          id: nextId("devid"),
          ...args.data,
          retrievedAt: new Date(),
        };
        discoveryEvidence.push(row);
        return { ...row };
      },
    },

    verificationCheck: {
      async create(args: {
        data: Omit<VerificationCheckRow, "id"> & { checkedAt?: Date };
      }) {
        const row: VerificationCheckRow = {
          id: nextId("vchk"),
          candidateId: args.data.candidateId,
          checkType: args.data.checkType,
          status: args.data.status,
          result: args.data.result,
          sourceUrl: args.data.sourceUrl ?? null,
          confidence: args.data.confidence,
          details: args.data.details ?? null,
          checkedAt: args.data.checkedAt ?? new Date(),
        };
        verificationChecks.push(row);
        return { ...row };
      },
    },

    apiExecution: {
      async create(args: {
        data: Omit<ApiExecutionRow, "id" | "executedAt"> & {
          executedAt?: Date;
        };
      }) {
        const row: ApiExecutionRow = {
          id: nextId("exec"),
          ...args.data,
          executedAt: args.data.executedAt ?? new Date(),
        };
        apiExecutions.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          userId?: string;
          projectId?: string;
          apiKeyId?: string;
          providerId?: string;
          catalogEntryId?: string;
          status?: ExecutionStatus;
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        include?: {
          catalogEntry?: unknown;
          provider?: unknown;
          project?: unknown;
          apiKey?: unknown;
        };
      }) {
        const filtered = apiExecutions.filter((row) => {
          const w = args?.where;
          if (!w) return true;
          if (w.userId && row.userId !== w.userId) return false;
          if (w.projectId && row.projectId !== w.projectId) return false;
          if (w.apiKeyId && row.apiKeyId !== w.apiKeyId) return false;
          if (w.providerId && row.providerId !== w.providerId) return false;
          if (w.catalogEntryId && row.catalogEntryId !== w.catalogEntryId) return false;
          if (w.status && row.status !== w.status) return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ApiExecutionRow[];
        return sorted.slice(0, args?.take).map((row) => {
          const entry = apiCatalogEntries.find((e) => e.id === row.catalogEntryId);
          const prov = apiProviders.find((p) => p.id === row.providerId);
          const proj = projects.find((p) => p.id === row.projectId);
          const key = apiKeys.find((k) => k.id === row.apiKeyId);
          return {
            ...row,
            ...(args?.include?.catalogEntry
              ? {
                  catalogEntry: {
                    id: entry?.id ?? "",
                    name: entry?.name ?? "",
                    slug: entry?.slug ?? "",
                  },
                }
              : {}),
            ...(args?.include?.provider
              ? {
                  provider: {
                    id: prov?.id ?? "",
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                  },
                }
              : {}),
            ...(args?.include?.project
              ? {
                  project: {
                    id: proj?.id ?? "",
                    name: proj?.name ?? "Unknown Project",
                  },
                }
              : {}),
            ...(args?.include?.apiKey
              ? {
                  apiKey: {
                    id: key?.id ?? "",
                    name: key?.name ?? "",
                    keyPrefix: key?.keyPrefix ?? "",
                  },
                }
              : {}),
          };
        });
      },
      async count(args?: {
        where?: Parameters<typeof db.apiExecution.findMany>[0] extends infer T
          ? T extends { where?: infer W }
            ? W
            : never
          : never;
      }) {
        return (await this.findMany({ where: args?.where })).length;
      },
    },

    routingExecution: {
      async create(args: {
        data: Omit<RoutingExecutionRow, "id" | "executedAt"> & {
          executedAt?: Date;
        };
      }) {
        const row: RoutingExecutionRow = {
          id: nextId("rte"),
          ...args.data,
          executedAt: args.data.executedAt ?? new Date(),
        };
        routingExecutions.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          userId?: string;
          projectId?: string;
          status?: RoutingStatus;
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        include?: {
          selectedProvider?: unknown;
          selectedCatalogEntry?: unknown;
          project?: unknown;
          attempts?: unknown;
        };
      }) {
        const filtered = routingExecutions.filter((row) => {
          const w = args?.where;
          if (!w) return true;
          if (w.userId && row.userId !== w.userId) return false;
          if (w.projectId && row.projectId !== w.projectId) return false;
          if (w.status && row.status !== w.status) return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as RoutingExecutionRow[];
        return sorted.slice(0, args?.take).map((row) => {
          const prov = row.selectedProviderId
            ? apiProviders.find((p) => p.id === row.selectedProviderId)
            : null;
          const entry = row.selectedCatalogEntryId
            ? apiCatalogEntries.find((e) => e.id === row.selectedCatalogEntryId)
            : null;
          const proj = projects.find((p) => p.id === row.projectId);
          const attRows = routingAttempts
            .filter((a) => a.routingExecutionId === row.id)
            .sort((a, b) => a.attemptNumber - b.attemptNumber)
            .map((a) => {
              const ap = apiProviders.find((p) => p.id === a.providerId);
              return {
                ...a,
                provider: ap
                  ? { id: ap.id, name: ap.name, slug: ap.slug }
                  : null,
              };
            });

          return {
            ...row,
            ...(args?.include?.selectedProvider
              ? {
                  selectedProvider: prov
                    ? { id: prov.id, name: prov.name, slug: prov.slug }
                    : null,
                }
              : {}),
            ...(args?.include?.selectedCatalogEntry
              ? {
                  selectedCatalogEntry: entry
                    ? { id: entry.id, name: entry.name, slug: entry.slug }
                    : null,
                }
              : {}),
            ...(args?.include?.project
              ? {
                  project: {
                    id: proj?.id ?? "",
                    name: proj?.name ?? "Unknown Project",
                  },
                }
              : {}),
            ...(args?.include?.attempts ? { attempts: attRows } : {}),
          };
        });
      },
    },

    routingAttempt: {
      async create(args: {
        data: Omit<RoutingAttemptRow, "id" | "attemptedAt"> & {
          attemptedAt?: Date;
        };
      }) {
        const row: RoutingAttemptRow = {
          id: nextId("ratt"),
          ...args.data,
          attemptedAt: args.data.attemptedAt ?? new Date(),
        };
        routingAttempts.push(row);
        return { ...row };
      },
      async createMany(args: {
        data: Array<
          Omit<RoutingAttemptRow, "id" | "attemptedAt"> & {
            attemptedAt?: Date;
          }
        >;
      }) {
        for (const item of args.data) {
          routingAttempts.push({
            id: nextId("ratt"),
            ...item,
            attemptedAt: item.attemptedAt ?? new Date(),
          });
        }
        return { count: args.data.length };
      },
    },

    providerCircuitBreaker: {
      async findUnique(args: { where: { providerId: string } }) {
        const row = providerCircuitBreakers.find(
          (b) => b.providerId === args.where.providerId
        );
        return row ? { ...row } : null;
      },
      async findMany() {
        return providerCircuitBreakers.map((b) => ({ ...b }));
      },
      async create(args: {
        data: {
          providerId: string;
          state?: CircuitBreakerState;
          consecutiveFailures?: number;
          openedAt?: Date | null;
          halfOpenProbeInFlight?: boolean;
          halfOpenProbeStartedAt?: Date | null;
          lastSuccessAt?: Date | null;
          lastFailureAt?: Date | null;
        };
      }) {
        const existing = providerCircuitBreakers.find(
          (b) => b.providerId === args.data.providerId
        );
        if (existing) throw new Error("Unique constraint failed on providerId");
        const now = new Date();
        const row: ProviderCircuitBreakerRow = {
          id: nextId("cb"),
          providerId: args.data.providerId,
          state: args.data.state ?? "CLOSED",
          consecutiveFailures: args.data.consecutiveFailures ?? 0,
          openedAt: args.data.openedAt ?? null,
          halfOpenProbeInFlight: args.data.halfOpenProbeInFlight ?? false,
          halfOpenProbeStartedAt: args.data.halfOpenProbeStartedAt ?? null,
          lastSuccessAt: args.data.lastSuccessAt ?? null,
          lastFailureAt: args.data.lastFailureAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        providerCircuitBreakers.push(row);
        return { ...row };
      },
      async update(args: {
        where: { providerId: string };
        data: Partial<ProviderCircuitBreakerRow>;
      }) {
        const row = providerCircuitBreakers.find(
          (b) => b.providerId === args.where.providerId
        );
        if (!row) throw new Error("ProviderCircuitBreaker not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async updateMany(args: {
        where: {
          providerId?: string;
          state?: CircuitBreakerState;
          halfOpenProbeInFlight?: boolean;
        };
        data: Partial<ProviderCircuitBreakerRow>;
      }) {
        let count = 0;
        for (const row of providerCircuitBreakers) {
          if (args.where.providerId && row.providerId !== args.where.providerId)
            continue;
          if (args.where.state && row.state !== args.where.state) continue;
          if (
            args.where.halfOpenProbeInFlight !== undefined &&
            row.halfOpenProbeInFlight !== args.where.halfOpenProbeInFlight
          ) {
            continue;
          }
          Object.assign(row, args.data, { updatedAt: new Date() });
          count++;
        }
        return { count };
      },
    },

    discoverySearchHistory: {
      async create(args: {
        data: {
          userId?: string | null;
          query: string;
          normalizedTopic: string;
          resultCount?: number;
          sourcesQueried?: string[];
        };
      }) {
        const row: DiscoverySearchHistoryRow = {
          id: nextId("dsh"),
          userId: args.data.userId ?? null,
          query: args.data.query,
          normalizedTopic: args.data.normalizedTopic,
          resultCount: args.data.resultCount ?? 0,
          sourcesQueried: [...(args.data.sourcesQueried ?? [])],
          searchedAt: new Date(),
        };
        discoverySearchHistories.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: { userId?: string | null };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
      }) {
        const filtered = discoverySearchHistories.filter((r) => {
          if (args?.where?.userId !== undefined && r.userId !== args.where.userId) {
            return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as DiscoverySearchHistoryRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) =>
          args?.select
            ? pickSelect(r as unknown as Record<string, unknown>, args.select)
            : { ...r }
        );
      },
    },

    providerCredential: {
      async findMany(args?: {
        where?: { userId?: string; projectId?: string; providerSlug?: string };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        take?: number;
        select?: Record<string, boolean>;
        include?: { project?: unknown; provider?: unknown };
      }) {
        const filtered = providerCredentials.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId) return false;
          if (args?.where?.providerSlug && r.providerSlug !== args.where.providerSlug)
            return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as ProviderCredentialRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const prov = apiProviders.find((p) => p.id === r.providerId);
          return {
            ...r,
            ...(args?.include?.project ? { project: { name: proj?.name ?? "" } } : {}),
            ...(args?.include?.provider
              ? {
                  provider: {
                    name: prov?.name ?? "",
                    slug: prov?.slug ?? "",
                    websiteUrl: prov?.websiteUrl ?? null,
                    documentationUrl: prov?.documentationUrl ?? null,
                    logoUrl: prov?.logoUrl ?? null,
                  },
                }
              : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_providerId?: { projectId: string; providerId: string };
        };
      }) {
        const found = providerCredentials.find((r) =>
          args.where.id
            ? r.id === args.where.id
            : args.where.projectId_providerId
              ? r.projectId === args.where.projectId_providerId.projectId &&
                r.providerId === args.where.projectId_providerId.providerId
              : false
        );
        return found ? { ...found } : null;
      },
      async upsert(args: {
        where: {
          projectId_providerId: { projectId: string; providerId: string };
        };
        update: Partial<ProviderCredentialRow>;
        create: Partial<ProviderCredentialRow> & {
          userId: string;
          projectId: string;
          providerId: string;
          providerSlug: string;
          credentialType: AuthenticationType;
          encryptedSecret: string;
          iv: string;
          authTag: string;
          maskedHint: string;
        };
      }) {
        const now = new Date();
        const existing = providerCredentials.find(
          (r) =>
            r.projectId === args.where.projectId_providerId.projectId &&
            r.providerId === args.where.projectId_providerId.providerId
        );
        if (existing) {
          Object.assign(existing, args.update, { updatedAt: now });
          return { ...existing };
        }
        const row: ProviderCredentialRow = {
          id: nextId("pcred"),
          userId: args.create.userId,
          projectId: args.create.projectId,
          providerId: args.create.providerId,
          providerSlug: args.create.providerSlug,
          label: args.create.label ?? null,
          credentialType: args.create.credentialType,
          encryptedSecret: args.create.encryptedSecret,
          iv: args.create.iv,
          authTag: args.create.authTag,
          maskedHint: args.create.maskedHint,
          lastRotatedAt: args.create.lastRotatedAt ?? now,
          createdAt: now,
          updatedAt: now,
        };
        providerCredentials.push(row);
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = providerCredentials.findIndex((r) => r.id === args.where.id);
        if (idx === -1) throw new Error("ProviderCredential not found");
        const [removed] = providerCredentials.splice(idx, 1);
        return { ...removed! };
      },
    },

    unifiedApiConfiguration: {
      async findMany(args?: {
        where?: {
          userId?: string;
          projectId?: string;
          status?: UnifiedApiStatus;
        };
        orderBy?: Array<Record<string, "asc" | "desc">>;
        select?: Record<string, boolean>;
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const filtered = unifiedApiConfigurations.filter((r) => {
          if (args?.where?.userId && r.userId !== args.where.userId) return false;
          if (args?.where?.projectId && r.projectId !== args.where.projectId)
            return false;
          if (args?.where?.status && r.status !== args.where.status) return false;
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy
        ) as unknown as UnifiedApiConfigurationRow[];
        return sorted.map((r) => {
          if (args?.select) {
            return pickSelect(r as unknown as Record<string, unknown>, args.select);
          }
          const proj = projects.find((p) => p.id === r.projectId);
          const linkedProviders = unifiedApiProviders
            .filter((p) => p.unifiedApiId === r.id)
            .sort((a, b) => a.priorityOrder - b.priorityOrder)
            .map((up) => {
              const prov = apiProviders.find((p) => p.id === up.providerId);
              const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
              return {
                ...up,
                provider: {
                  id: prov?.id ?? "",
                  name: prov?.name ?? "",
                  slug: prov?.slug ?? "",
                  accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: prov?.authenticationType ?? "NONE",
                },
                catalogEntry: {
                  id: entry?.id ?? "",
                  name: entry?.name ?? "",
                  slug: entry?.slug ?? "",
                  accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                  authenticationType: entry?.authenticationType ?? "NONE",
                  verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                  documentationUrl: entry?.documentationUrl ?? null,
                },
              };
            });
          const linkedCaps = unifiedApiCapabilities.filter(
            (c) => c.unifiedApiId === r.id
          );
          return {
            ...r,
            ...(args?.include?.project
              ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
              : {}),
            ...(args?.include?.providers ? { providers: linkedProviders } : {}),
            ...(args?.include?.capabilities ? { capabilities: linkedCaps } : {}),
          };
        });
      },
      async findUnique(args: {
        where: {
          id?: string;
          projectId_slug?: { projectId: string; slug: string };
        };
        include?: {
          project?: unknown;
          providers?: unknown;
          capabilities?: unknown;
        };
      }) {
        const r = unifiedApiConfigurations.find((row) =>
          args.where.id
            ? row.id === args.where.id
            : args.where.projectId_slug
              ? row.projectId === args.where.projectId_slug.projectId &&
                row.slug === args.where.projectId_slug.slug
              : false
        );
        if (!r) return null;
        const proj = projects.find((p) => p.id === r.projectId);
        const linkedProviders = unifiedApiProviders
          .filter((p) => p.unifiedApiId === r.id)
          .sort((a, b) => a.priorityOrder - b.priorityOrder)
          .map((up) => {
            const prov = apiProviders.find((p) => p.id === up.providerId);
            const entry = apiCatalogEntries.find((e) => e.id === up.catalogEntryId);
            return {
              ...up,
              provider: {
                id: prov?.id ?? "",
                name: prov?.name ?? "",
                slug: prov?.slug ?? "",
                accessType: prov?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: prov?.authenticationType ?? "NONE",
              },
              catalogEntry: {
                id: entry?.id ?? "",
                name: entry?.name ?? "",
                slug: entry?.slug ?? "",
                accessType: entry?.accessType ?? "PUBLIC_NO_KEY",
                authenticationType: entry?.authenticationType ?? "NONE",
                verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
                documentationUrl: entry?.documentationUrl ?? null,
              },
            };
          });
        const linkedCaps = unifiedApiCapabilities.filter(
          (c) => c.unifiedApiId === r.id
        );
        return {
          ...r,
          ...(args.include?.project
            ? { project: { id: proj?.id ?? "", name: proj?.name ?? "" } }
            : {}),
          ...(args.include?.providers ? { providers: linkedProviders } : {}),
          ...(args.include?.capabilities ? { capabilities: linkedCaps } : {}),
        };
      },
      async create(args: {
        data: Partial<UnifiedApiConfigurationRow> & {
          userId: string;
          projectId: string;
          name: string;
          slug: string;
          topic: string;
        };
      }) {
        const now = new Date();
        const row: UnifiedApiConfigurationRow = {
          id: nextId("uapi"),
          userId: args.data.userId,
          projectId: args.data.projectId,
          name: args.data.name,
          slug: args.data.slug,
          topic: args.data.topic,
          categorySlug: args.data.categorySlug ?? null,
          description: args.data.description ?? null,
          routingStrategy: args.data.routingStrategy ?? "BALANCED",
          fallbackEnabled: args.data.fallbackEnabled ?? true,
          maxFallbackAttempts: args.data.maxFallbackAttempts ?? 2,
          allowPaidProviders: args.data.allowPaidProviders ?? false,
          allowPotentialOverage: args.data.allowPotentialOverage ?? false,
          status: args.data.status ?? "ACTIVE",
          version: args.data.version ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        unifiedApiConfigurations.push(row);
        return { ...row };
      },
      async update(args: {
        where: { id: string };
        data: Partial<UnifiedApiConfigurationRow>;
      }) {
        const row = unifiedApiConfigurations.find((r) => r.id === args.where.id);
        if (!row) throw new Error("UnifiedApiConfiguration not found");
        Object.assign(row, args.data, { updatedAt: new Date() });
        return { ...row };
      },
      async delete(args: { where: { id: string } }) {
        const idx = unifiedApiConfigurations.findIndex(
          (r) => r.id === args.where.id
        );
        if (idx === -1) throw new Error("UnifiedApiConfiguration not found");
        const [removed] = unifiedApiConfigurations.splice(idx, 1);
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.id) {
            unifiedApiProviders.splice(i, 1);
          }
        }
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.id) {
            unifiedApiCapabilities.splice(i, 1);
          }
        }
        return { ...removed! };
      },
    },

    unifiedApiProvider: {
      async create(args: {
        data: {
          unifiedApiId: string;
          providerId: string;
          catalogEntryId: string;
          priorityOrder?: number;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiProviderRow = {
          id: nextId("uap"),
          unifiedApiId: args.data.unifiedApiId,
          providerId: args.data.providerId,
          catalogEntryId: args.data.catalogEntryId,
          priorityOrder: args.data.priorityOrder ?? 0,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiProviders.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiProviders.length - 1; i >= 0; i -= 1) {
          if (unifiedApiProviders[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiProviders.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    unifiedApiCapability: {
      async create(args: {
        data: {
          unifiedApiId: string;
          capability: string;
          enabled?: boolean;
        };
      }) {
        const row: UnifiedApiCapabilityRow = {
          id: nextId("uac"),
          unifiedApiId: args.data.unifiedApiId,
          capability: args.data.capability,
          enabled: args.data.enabled ?? true,
          createdAt: new Date(),
        };
        unifiedApiCapabilities.push(row);
        return { ...row };
      },
      async deleteMany(args: { where: { unifiedApiId: string } }) {
        let count = 0;
        for (let i = unifiedApiCapabilities.length - 1; i >= 0; i -= 1) {
          if (unifiedApiCapabilities[i]!.unifiedApiId === args.where.unifiedApiId) {
            unifiedApiCapabilities.splice(i, 1);
            count += 1;
          }
        }
        return { count };
      },
    },

    providerUpdateHistory: {
      async create(args: {
        data: {
          providerId: string;
          catalogEntryId?: string | null;
          categorySlug?: string | null;
          eventType: ProviderUpdateEventType;
          sourceName: string;
          sourceUrl?: string | null;
          summary: string;
          changes?: Prisma.InputJsonValue | null;
          checkedAt?: Date;
        };
      }) {
        const row: ProviderUpdateHistoryRow = {
          id: nextId("puh"),
          providerId: args.data.providerId,
          catalogEntryId: args.data.catalogEntryId ?? null,
          categorySlug: args.data.categorySlug ?? null,
          eventType: args.data.eventType,
          sourceName: args.data.sourceName,
          sourceUrl: args.data.sourceUrl ?? null,
          summary: args.data.summary,
          changes: (args.data.changes as Prisma.JsonValue) ?? null,
          checkedAt: args.data.checkedAt ?? new Date(),
        };
        providerUpdateHistories.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: { providerId?: string; catalogEntryId?: string; categorySlug?: string };
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
        include?: { provider?: unknown; catalogEntry?: unknown };
      }) {
        const filtered = providerUpdateHistories.filter((r) => {
          if (args?.where?.providerId && r.providerId !== args.where.providerId) return false;
          if (args?.where?.catalogEntryId && r.catalogEntryId !== args.where.catalogEntryId) {
            return false;
          }
          if (args?.where?.categorySlug && r.categorySlug !== args.where.categorySlug) {
            return false;
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy ?? [{ checkedAt: "desc" }]
        ) as unknown as ProviderUpdateHistoryRow[];
        const sliced = args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
        return sliced.map((r) => {
          const prov = apiProviders.find((p) => p.id === r.providerId);
          const entry = r.catalogEntryId
            ? apiCatalogEntries.find((e) => e.id === r.catalogEntryId)
            : null;
          return {
            ...r,
            ...(args?.include?.provider
              ? { provider: prov ? { name: prov.name, slug: prov.slug } : { name: "", slug: "" } }
              : {}),
            ...(args?.include?.catalogEntry
              ? {
                  catalogEntry: entry
                    ? {
                        name: entry.name,
                        slug: entry.slug,
                        accessType: entry.accessType,
                        verificationStatus: entry.verificationStatus,
                      }
                    : null,
                }
              : {}),
          };
        });
      },
    },

    recommendationFeedback: {
      async create(args: {
        data: {
          userId?: string | null;
          projectId?: string | null;
          query: string;
          normalizedTopic: string;
          categorySlug?: string | null;
          catalogEntryId: string;
          providerId: string;
          signalType: RecommendationSignalType;
          satisfactionScore?: number | null;
          notes?: string | null;
        };
      }) {
        const row: RecommendationFeedbackRow = {
          id: nextId("recfb"),
          userId: args.data.userId ?? null,
          projectId: args.data.projectId ?? null,
          query: args.data.query,
          normalizedTopic: args.data.normalizedTopic,
          categorySlug: args.data.categorySlug ?? null,
          catalogEntryId: args.data.catalogEntryId,
          providerId: args.data.providerId,
          signalType: args.data.signalType,
          satisfactionScore: args.data.satisfactionScore ?? null,
          notes: args.data.notes ?? null,
          createdAt: new Date(),
        };
        recommendationFeedbacks.push(row);
        return { ...row };
      },
      async findMany(args?: {
        where?: {
          normalizedTopic?: string;
          categorySlug?: string;
          catalogEntryId?: string | { in?: string[] };
        };
        take?: number;
        orderBy?: Array<Record<string, "asc" | "desc">>;
      }) {
        const filtered = recommendationFeedbacks.filter((r) => {
          const w = args?.where;
          if (!w) return true;
          if (w.normalizedTopic && r.normalizedTopic !== w.normalizedTopic) return false;
          if (w.categorySlug && r.categorySlug !== w.categorySlug) return false;
          if (w.catalogEntryId) {
            if (typeof w.catalogEntryId === "string" && r.catalogEntryId !== w.catalogEntryId) {
              return false;
            }
            if (
              typeof w.catalogEntryId === "object" &&
              w.catalogEntryId.in &&
              !w.catalogEntryId.in.includes(r.catalogEntryId)
            ) {
              return false;
            }
          }
          return true;
        });
        const sorted = sortRows(
          filtered as unknown as Array<Record<string, unknown>>,
          args?.orderBy ?? [{ createdAt: "desc" }]
        ) as unknown as RecommendationFeedbackRow[];
        return args?.take !== undefined ? sorted.slice(0, args.take) : sorted;
      },
    },
  };

  return db as unknown as PrismaClient & { _store: typeof db._store };
}
