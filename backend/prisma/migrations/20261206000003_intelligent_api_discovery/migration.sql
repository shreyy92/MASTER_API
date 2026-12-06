-- Step 6: Intelligent API Discovery, Verification, Provenance, and Candidate Workflow

ALTER TYPE "ProviderAccessType" ADD VALUE IF NOT EXISTS 'UNKNOWN';
ALTER TYPE "AuthenticationType" ADD VALUE IF NOT EXISTS 'UNKNOWN';
ALTER TYPE "CatalogVerificationStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_VERIFIED';
ALTER TYPE "CatalogVerificationStatus" ADD VALUE IF NOT EXISTS 'STALE';

CREATE TYPE "DiscoverySourceType" AS ENUM (
  'API_REGISTRY',
  'OPENAPI_DIRECTORY',
  'OFFICIAL_DOCUMENTATION',
  'GITHUB_REPOSITORY',
  'CURATED_DATASET',
  'MANUAL_SUBMISSION'
);

CREATE TYPE "DiscoveryTrustLevel" AS ENUM ('HIGH', 'MEDIUM', 'LOW', 'UNTRUSTED');

CREATE TYPE "DiscoveryRunStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'PARTIAL', 'FAILED');

CREATE TYPE "CandidateReviewStatus" AS ENUM ('PENDING', 'NEEDS_REVIEW', 'APPROVED', 'REJECTED', 'DUPLICATE');

CREATE TYPE "CandidateVerificationStatus" AS ENUM ('UNVERIFIED', 'PARTIALLY_VERIFIED', 'VERIFIED', 'STALE', 'FAILED');

CREATE TYPE "DiscoveryEvidenceType" AS ENUM (
  'DIRECTORY_LISTING',
  'OPENAPI_SPEC',
  'DOCUMENTATION_PAGE',
  'HOMEPAGE',
  'TERMS_PAGE',
  'PRICING_PAGE',
  'MANUAL'
);

CREATE TYPE "VerificationCheckType" AS ENUM (
  'PROVIDER_WEBSITE',
  'DOCUMENTATION_REACHABILITY',
  'OPENAPI_SPECIFICATION',
  'AUTHENTICATION_ANALYSIS',
  'ACCESS_PRICING',
  'COVERAGE_ANALYSIS',
  'TERMS_ANALYSIS'
);

CREATE TYPE "VerificationCheckStatus" AS ENUM ('PASS', 'WARN', 'FAIL', 'UNKNOWN', 'SKIPPED');

ALTER TABLE "ApiCatalogEntry"
  ADD COLUMN IF NOT EXISTS "openApiUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "discoveryCandidateId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "ApiCatalogEntry_discoveryCandidateId_key"
  ON "ApiCatalogEntry"("discoveryCandidateId");

CREATE TABLE "DiscoverySource" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "sourceType" "DiscoverySourceType" NOT NULL,
  "adapterType" TEXT NOT NULL,
  "baseUrl" TEXT NOT NULL,
  "documentationUrl" TEXT,
  "licenseName" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "trustLevel" "DiscoveryTrustLevel" NOT NULL DEFAULT 'UNTRUSTED',
  "lastRunAt" TIMESTAMP(3),
  "lastSuccessfulRunAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DiscoverySource_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DiscoverySource_slug_key" ON "DiscoverySource"("slug");
CREATE INDEX "DiscoverySource_enabled_sourceType_idx" ON "DiscoverySource"("enabled", "sourceType");

CREATE TABLE "DiscoveryRun" (
  "id" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "status" "DiscoveryRunStatus" NOT NULL DEFAULT 'PENDING',
  "categoryFilter" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "discoveredCount" INTEGER NOT NULL DEFAULT 0,
  "normalizedCount" INTEGER NOT NULL DEFAULT 0,
  "duplicateCount" INTEGER NOT NULL DEFAULT 0,
  "rejectedCount" INTEGER NOT NULL DEFAULT 0,
  "errorSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DiscoveryRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DiscoveryRun_sourceId_status_idx" ON "DiscoveryRun"("sourceId", "status");
CREATE INDEX "DiscoveryRun_startedAt_idx" ON "DiscoveryRun"("startedAt");

CREATE TABLE "DiscoveredCandidate" (
  "id" TEXT NOT NULL,
  "discoveryRunId" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "providerName" TEXT NOT NULL,
  "providerSlug" TEXT NOT NULL,
  "providerDomain" TEXT NOT NULL,
  "apiName" TEXT NOT NULL,
  "apiSlug" TEXT NOT NULL,
  "description" TEXT,
  "documentationUrl" TEXT,
  "websiteUrl" TEXT,
  "baseUrl" TEXT NOT NULL,
  "openApiUrl" TEXT,
  "categorySuggestion" TEXT NOT NULL,
  "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "capabilities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "authenticationType" "AuthenticationType" NOT NULL DEFAULT 'UNKNOWN',
  "accessType" "ProviderAccessType" NOT NULL DEFAULT 'UNKNOWN',
  "rateLimit" TEXT,
  "freeTierLimit" TEXT,
  "pricingDescription" TEXT,
  "supportedRegions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "termsUrl" TEXT,
  "privacyUrl" TEXT,
  "licenseName" TEXT,
  "attributionRequired" BOOLEAN,
  "commercialUseNotes" TEXT,
  "verificationStatus" "CandidateVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  "verificationConfidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "reviewStatus" "CandidateReviewStatus" NOT NULL DEFAULT 'PENDING',
  "duplicateOfCandidateId" TEXT,
  "duplicateOfCatalogId" TEXT,
  "duplicateKind" TEXT,
  "publishedCatalogEntryId" TEXT,
  "reviewNotes" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewedBy" TEXT,
  "lastVerifiedAt" TIMESTAMP(3),
  "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DiscoveredCandidate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DiscoveredCandidate_reviewStatus_verificationStatus_idx" ON "DiscoveredCandidate"("reviewStatus", "verificationStatus");
CREATE INDEX "DiscoveredCandidate_providerDomain_idx" ON "DiscoveredCandidate"("providerDomain");
CREATE INDEX "DiscoveredCandidate_documentationUrl_idx" ON "DiscoveredCandidate"("documentationUrl");
CREATE INDEX "DiscoveredCandidate_openApiUrl_idx" ON "DiscoveredCandidate"("openApiUrl");
CREATE INDEX "DiscoveredCandidate_discoveryRunId_idx" ON "DiscoveredCandidate"("discoveryRunId");

CREATE TABLE "DiscoveryEvidence" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "fieldName" TEXT NOT NULL,
  "extractedValue" TEXT NOT NULL,
  "sourceUrl" TEXT NOT NULL,
  "sourceType" "DiscoverySourceType" NOT NULL,
  "evidenceType" "DiscoveryEvidenceType" NOT NULL,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DiscoveryEvidence_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DiscoveryEvidence_candidateId_fieldName_idx" ON "DiscoveryEvidence"("candidateId", "fieldName");

CREATE TABLE "VerificationCheck" (
  "id" TEXT NOT NULL,
  "candidateId" TEXT NOT NULL,
  "checkType" "VerificationCheckType" NOT NULL,
  "status" "VerificationCheckStatus" NOT NULL,
  "result" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "confidence" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "details" JSONB,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "VerificationCheck_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "VerificationCheck_candidateId_checkType_idx" ON "VerificationCheck"("candidateId", "checkType");

ALTER TABLE "DiscoveryRun"
  ADD CONSTRAINT "DiscoveryRun_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DiscoverySource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DiscoveredCandidate"
  ADD CONSTRAINT "DiscoveredCandidate_discoveryRunId_fkey" FOREIGN KEY ("discoveryRunId") REFERENCES "DiscoveryRun"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "DiscoveredCandidate_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "DiscoverySource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "DiscoveryEvidence"
  ADD CONSTRAINT "DiscoveryEvidence_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "DiscoveredCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "VerificationCheck"
  ADD CONSTRAINT "VerificationCheck_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "DiscoveredCandidate"("id") ON DELETE CASCADE ON UPDATE CASCADE;
