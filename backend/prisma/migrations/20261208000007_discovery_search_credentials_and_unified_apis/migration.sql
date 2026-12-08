-- Additive migration: Enhanced comparison metadata, DiscoverySearchHistory,
-- Project-scoped encrypted ProviderCredential, and UnifiedApi builder models

CREATE TYPE "UnifiedApiStatus" AS ENUM ('ACTIVE', 'DISABLED', 'ARCHIVED');

ALTER TABLE "ApiCatalogEntry"
  ADD COLUMN IF NOT EXISTS "officialSignupUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "keyAcquisitionInstructions" TEXT,
  ADD COLUMN IF NOT EXISTS "pricingUnit" TEXT,
  ADD COLUMN IF NOT EXISTS "paidPlanSummary" TEXT,
  ADD COLUMN IF NOT EXISTS "commercialUseAllowed" BOOLEAN,
  ADD COLUMN IF NOT EXISTS "sdkSupport" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

CREATE TABLE "DiscoverySearchHistory" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "query" TEXT NOT NULL,
  "normalizedTopic" TEXT NOT NULL,
  "resultCount" INTEGER NOT NULL DEFAULT 0,
  "sourcesQueried" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "searchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DiscoverySearchHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DiscoverySearchHistory_userId_searchedAt_idx"
  ON "DiscoverySearchHistory"("userId", "searchedAt");
CREATE INDEX "DiscoverySearchHistory_normalizedTopic_idx"
  ON "DiscoverySearchHistory"("normalizedTopic");

ALTER TABLE "DiscoverySearchHistory"
  ADD CONSTRAINT "DiscoverySearchHistory_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ProviderCredential" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "providerSlug" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "credentialType" TEXT NOT NULL,
  "encryptedSecret" TEXT NOT NULL,
  "iv" TEXT NOT NULL,
  "authTag" TEXT NOT NULL,
  "maskedHint" TEXT NOT NULL,
  "lastRotatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProviderCredential_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProviderCredential_projectId_providerId_key"
  ON "ProviderCredential"("projectId", "providerId");
CREATE INDEX "ProviderCredential_userId_projectId_idx"
  ON "ProviderCredential"("userId", "projectId");
CREATE INDEX "ProviderCredential_providerId_idx"
  ON "ProviderCredential"("providerId");

ALTER TABLE "ProviderCredential"
  ADD CONSTRAINT "ProviderCredential_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ProviderCredential_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ProviderCredential_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UnifiedApiConfiguration" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "topic" TEXT NOT NULL,
  "categorySlug" TEXT,
  "description" TEXT,
  "routingStrategy" "RoutingStrategy" NOT NULL DEFAULT 'BALANCED',
  "fallbackEnabled" BOOLEAN NOT NULL DEFAULT true,
  "maxFallbackAttempts" INTEGER NOT NULL DEFAULT 3,
  "allowPaidProviders" BOOLEAN NOT NULL DEFAULT false,
  "allowPotentialOverage" BOOLEAN NOT NULL DEFAULT false,
  "status" "UnifiedApiStatus" NOT NULL DEFAULT 'ACTIVE',
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UnifiedApiConfiguration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UnifiedApiConfiguration_projectId_slug_key"
  ON "UnifiedApiConfiguration"("projectId", "slug");
CREATE INDEX "UnifiedApiConfiguration_userId_projectId_idx"
  ON "UnifiedApiConfiguration"("userId", "projectId");
CREATE INDEX "UnifiedApiConfiguration_projectId_status_idx"
  ON "UnifiedApiConfiguration"("projectId", "status");

ALTER TABLE "UnifiedApiConfiguration"
  ADD CONSTRAINT "UnifiedApiConfiguration_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "UnifiedApiConfiguration_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UnifiedApiProvider" (
  "id" TEXT NOT NULL,
  "unifiedApiId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "catalogEntryId" TEXT NOT NULL,
  "priorityOrder" INTEGER NOT NULL DEFAULT 0,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UnifiedApiProvider_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UnifiedApiProvider_unifiedApiId_catalogEntryId_key"
  ON "UnifiedApiProvider"("unifiedApiId", "catalogEntryId");
CREATE INDEX "UnifiedApiProvider_unifiedApiId_priorityOrder_idx"
  ON "UnifiedApiProvider"("unifiedApiId", "priorityOrder");

ALTER TABLE "UnifiedApiProvider"
  ADD CONSTRAINT "UnifiedApiProvider_unifiedApiId_fkey"
  FOREIGN KEY ("unifiedApiId") REFERENCES "UnifiedApiConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "UnifiedApiProvider_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "UnifiedApiProvider_catalogEntryId_fkey"
  FOREIGN KEY ("catalogEntryId") REFERENCES "ApiCatalogEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "UnifiedApiCapability" (
  "id" TEXT NOT NULL,
  "unifiedApiId" TEXT NOT NULL,
  "capability" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UnifiedApiCapability_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "UnifiedApiCapability_unifiedApiId_capability_key"
  ON "UnifiedApiCapability"("unifiedApiId", "capability");
CREATE INDEX "UnifiedApiCapability_unifiedApiId_idx"
  ON "UnifiedApiCapability"("unifiedApiId");

ALTER TABLE "UnifiedApiCapability"
  ADD CONSTRAINT "UnifiedApiCapability_unifiedApiId_fkey"
  FOREIGN KEY ("unifiedApiId") REFERENCES "UnifiedApiConfiguration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
