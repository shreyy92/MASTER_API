-- AlterEnum
ALTER TYPE "ProviderAccessType" ADD VALUE 'FREEMIUM';

-- CreateEnum
CREATE TYPE "CategoryStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "AuthenticationType" AS ENUM ('NONE', 'API_KEY', 'BEARER_TOKEN', 'OAUTH2', 'BASIC', 'CUSTOM_HEADER');

-- CreateEnum
CREATE TYPE "CatalogVerificationStatus" AS ENUM ('VERIFIED', 'UNVERIFIED', 'DEPRECATED');

-- AlterTable
ALTER TABLE "ApiCategory"
ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "icon" TEXT NOT NULL DEFAULT 'layers',
ADD COLUMN     "status" "CategoryStatus" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "ApiProvider"
ADD COLUMN     "authenticationType" "AuthenticationType" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "lastVerifiedAt" TIMESTAMP(3),
ADD COLUMN     "logoUrl" TEXT,
ADD COLUMN     "privacyUrl" TEXT,
ADD COLUMN     "sourceUrl" TEXT,
ADD COLUMN     "supportedRegions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "termsUrl" TEXT,
ADD COLUMN     "verificationStatus" "CatalogVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
ADD COLUMN     "websiteUrl" TEXT;

-- CreateTable
CREATE TABLE "ApiCatalogEntry" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "providerId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "baseUrl" TEXT NOT NULL,
    "documentationUrl" TEXT,
    "accessType" "ProviderAccessType" NOT NULL DEFAULT 'PUBLIC_NO_KEY',
    "authenticationType" "AuthenticationType" NOT NULL DEFAULT 'NONE',
    "requestMethod" TEXT,
    "endpointPath" TEXT,
    "status" "ProviderStatus" NOT NULL DEFAULT 'ACTIVE',
    "rateLimit" TEXT,
    "freeTierLimit" TEXT,
    "pricingDescription" TEXT,
    "supportedRegions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "inputParameters" JSONB,
    "outputFormats" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "supportedOperations" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "usageRestrictions" TEXT,
    "termsUrl" TEXT,
    "privacyUrl" TEXT,
    "deprecationNotes" TEXT,
    "verificationStatus" "CatalogVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "sourceUrl" TEXT,
    "lastVerifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApiCatalogEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ApiCategory_status_displayOrder_idx" ON "ApiCategory"("status", "displayOrder");

-- CreateIndex
CREATE INDEX "ApiProvider_verificationStatus_idx" ON "ApiProvider"("verificationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ApiCatalogEntry_slug_key" ON "ApiCatalogEntry"("slug");

-- CreateIndex
CREATE INDEX "ApiCatalogEntry_providerId_idx" ON "ApiCatalogEntry"("providerId");

-- CreateIndex
CREATE INDEX "ApiCatalogEntry_categoryId_idx" ON "ApiCatalogEntry"("categoryId");

-- CreateIndex
CREATE INDEX "ApiCatalogEntry_accessType_status_idx" ON "ApiCatalogEntry"("accessType", "status");

-- CreateIndex
CREATE INDEX "ApiCatalogEntry_authenticationType_idx" ON "ApiCatalogEntry"("authenticationType");

-- CreateIndex
CREATE INDEX "ApiCatalogEntry_verificationStatus_idx" ON "ApiCatalogEntry"("verificationStatus");

-- AddForeignKey
ALTER TABLE "ApiCatalogEntry" ADD CONSTRAINT "ApiCatalogEntry_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApiCatalogEntry" ADD CONSTRAINT "ApiCatalogEntry_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ApiCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
