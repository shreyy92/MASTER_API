-- Additive migration: Category coverage refresh tracking,
-- ProviderUpdateHistory audit trail, and RecommendationFeedback knowledge base

CREATE TYPE "ProviderUpdateEventType" AS ENUM (
  'DISCOVERED',
  'URL_VALIDATED',
  'METADATA_REFRESHED',
  'VALIDATION_FAILED'
);

CREATE TYPE "RecommendationSignalType" AS ENUM (
  'SELECTED',
  'HELPFUL',
  'NOT_HELPFUL'
);

ALTER TABLE "ApiCategory"
  ADD COLUMN IF NOT EXISTS "lastDiscoveryAt" TIMESTAMP(3);

ALTER TABLE "ApiCatalogEntry"
  ADD COLUMN IF NOT EXISTS "lastCheckedAt" TIMESTAMP(3);

CREATE TABLE "ProviderUpdateHistory" (
  "id" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "catalogEntryId" TEXT,
  "categorySlug" TEXT,
  "eventType" "ProviderUpdateEventType" NOT NULL,
  "sourceName" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "summary" TEXT NOT NULL,
  "changes" JSONB,
  "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProviderUpdateHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProviderUpdateHistory_providerId_checkedAt_idx"
  ON "ProviderUpdateHistory"("providerId", "checkedAt");
CREATE INDEX "ProviderUpdateHistory_catalogEntryId_checkedAt_idx"
  ON "ProviderUpdateHistory"("catalogEntryId", "checkedAt");
CREATE INDEX "ProviderUpdateHistory_categorySlug_checkedAt_idx"
  ON "ProviderUpdateHistory"("categorySlug", "checkedAt");

ALTER TABLE "ProviderUpdateHistory"
  ADD CONSTRAINT "ProviderUpdateHistory_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ProviderUpdateHistory_catalogEntryId_fkey"
  FOREIGN KEY ("catalogEntryId") REFERENCES "ApiCatalogEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "RecommendationFeedback" (
  "id" TEXT NOT NULL,
  "userId" TEXT,
  "projectId" TEXT,
  "query" TEXT NOT NULL,
  "normalizedTopic" TEXT NOT NULL,
  "categorySlug" TEXT,
  "catalogEntryId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "signalType" "RecommendationSignalType" NOT NULL,
  "satisfactionScore" INTEGER,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RecommendationFeedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RecommendationFeedback_normalizedTopic_createdAt_idx"
  ON "RecommendationFeedback"("normalizedTopic", "createdAt");
CREATE INDEX "RecommendationFeedback_catalogEntryId_signalType_idx"
  ON "RecommendationFeedback"("catalogEntryId", "signalType");
CREATE INDEX "RecommendationFeedback_providerId_signalType_idx"
  ON "RecommendationFeedback"("providerId", "signalType");
CREATE INDEX "RecommendationFeedback_categorySlug_idx"
  ON "RecommendationFeedback"("categorySlug");
CREATE INDEX "RecommendationFeedback_userId_createdAt_idx"
  ON "RecommendationFeedback"("userId", "createdAt");

ALTER TABLE "RecommendationFeedback"
  ADD CONSTRAINT "RecommendationFeedback_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RecommendationFeedback_projectId_fkey"
  FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RecommendationFeedback_catalogEntryId_fkey"
  FOREIGN KEY ("catalogEntryId") REFERENCES "ApiCatalogEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RecommendationFeedback_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
