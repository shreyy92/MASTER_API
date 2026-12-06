import type {
  AuthenticationType,
  CandidateReviewStatus,
  CandidateVerificationStatus,
  DiscoveryEvidenceType,
  DiscoverySourceType,
  DiscoveryTrustLevel,
  ProviderAccessType,
  VerificationCheckStatus,
  VerificationCheckType,
} from "../../../models";

export interface DiscoveryEvidenceInput {
  fieldName: string;
  extractedValue: string;
  sourceUrl: string;
  sourceType: DiscoverySourceType;
  evidenceType: DiscoveryEvidenceType;
  confidence: number;
}

export interface RawDiscoveredApi {
  providerName: string;
  apiName: string;
  description?: string | null;
  websiteUrl?: string | null;
  documentationUrl?: string | null;
  baseUrl?: string | null;
  openApiUrl?: string | null;
  categoryHint?: string | null;
  tags?: string[];
  capabilities?: string[];
  authHint?: string | null;
  accessHint?: string | null;
  httpsSupported?: boolean | null;
  rateLimitHint?: string | null;
  freeTierHint?: string | null;
  pricingHint?: string | null;
  supportedRegions?: string[];
  termsUrl?: string | null;
  privacyUrl?: string | null;
  licenseName?: string | null;
  sourceItemUrl: string;
  rawMetadata?: Record<string, unknown>;
}

export interface NormalizedCandidateData {
  providerName: string;
  providerSlug: string;
  providerDomain: string;
  apiName: string;
  apiSlug: string;
  description: string | null;
  websiteUrl: string | null;
  documentationUrl: string | null;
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
  evidence: DiscoveryEvidenceInput[];
}

export type DuplicateMatchKind =
  | "EXACT_DUPLICATE"
  | "LIKELY_DUPLICATE"
  | "VERSION_VARIANT"
  | "SAME_PROVIDER_RELATED";

export interface DuplicateMatchResult {
  isDuplicate: boolean;
  matchKind: DuplicateMatchKind | null;
  duplicateOfCatalogId: string | null;
  duplicateOfCandidateId: string | null;
  reason: string | null;
  score: number;
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  maxRetries?: number;
  allowedContentTypes?: string[];
  providerHeaders?: Record<string, string>;
  dnsLookup?: (hostname: string) => Promise<Array<{ address: string; family?: number }>>;
  fetchImpl?: typeof fetch;
}

export interface SafeFetchResult {
  finalUrl: string;
  status: number;
  contentType: string;
  body: string;
  byteLength: number;
  redirectChain: string[];
  usedHttps: boolean;
}

export interface VerificationCheckOutput {
  checkType: VerificationCheckType;
  status: VerificationCheckStatus;
  result: string;
  sourceUrl: string | null;
  confidence: number;
  details?: Record<string, unknown>;
}

export interface ClassificationEvidenceSignal {
  sourceType: DiscoverySourceType;
  sourceUrl: string;
  authenticationType: AuthenticationType;
  requiresKey?: boolean;
  requiresRegistration?: boolean;
  hasFreeAllowance?: boolean;
  freeTierLimit?: string | null;
  hasPaidTier?: boolean;
  paidRequired?: boolean;
  pricingDescription?: string | null;
}

export interface ClassificationResult {
  accessType: ProviderAccessType;
  confidence: number;
  evidenceSource: string | null;
  sourceType: DiscoverySourceType | null;
  rationale: string;
}

export interface ComparisonEntry {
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
  verificationStatus: string;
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

export interface DiscoverySourceAdapterContext {
  source: {
    id: string;
    slug: string;
    name: string;
    sourceType: DiscoverySourceType;
    adapterType: string;
    baseUrl: string;
    documentationUrl: string | null;
    trustLevel: DiscoveryTrustLevel;
  };
  limit?: number;
  categoryFilter?: string;
  rawPayloadOverride?: string;
  safeFetchOptions?: SafeFetchOptions;
}

export interface DiscoverySourceAdapter {
  readonly adapterType: string;
  discover(context: DiscoverySourceAdapterContext): Promise<RawDiscoveredApi[]>;
}

export interface CandidateReviewDecisionResult {
  candidateId: string;
  reviewStatus: CandidateReviewStatus;
  verificationStatus: CandidateVerificationStatus;
  publishedCatalogEntryId?: string | null;
}
