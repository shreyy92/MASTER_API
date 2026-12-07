-- Step 6 Enum Prerequisites (committed prior to table defaults using new enum values)

ALTER TYPE "ProviderAccessType" ADD VALUE IF NOT EXISTS 'UNKNOWN';
ALTER TYPE "AuthenticationType" ADD VALUE IF NOT EXISTS 'UNKNOWN';
ALTER TYPE "CatalogVerificationStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_VERIFIED';
ALTER TYPE "CatalogVerificationStatus" ADD VALUE IF NOT EXISTS 'STALE';
