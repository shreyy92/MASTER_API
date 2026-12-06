-- Step 7: API Execution Engine Usage Tracking & Logging

CREATE TYPE "ExecutionStatus" AS ENUM (
  'SUCCESS',
  'FAILED',
  'BLOCKED_POLICY',
  'RATE_LIMITED',
  'TIMEOUT'
);

CREATE TABLE "ApiExecution" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "apiKeyId" TEXT NOT NULL,
  "catalogEntryId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "accessType" "ProviderAccessType" NOT NULL,
  "status" "ExecutionStatus" NOT NULL,
  "httpStatus" INTEGER NOT NULL,
  "durationMs" INTEGER NOT NULL,
  "retryCount" INTEGER NOT NULL DEFAULT 0,
  "errorCode" TEXT,
  "cached" BOOLEAN NOT NULL DEFAULT false,
  "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApiExecution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ApiExecution_requestId_key" ON "ApiExecution"("requestId");
CREATE INDEX "ApiExecution_userId_executedAt_idx" ON "ApiExecution"("userId", "executedAt");
CREATE INDEX "ApiExecution_projectId_executedAt_idx" ON "ApiExecution"("projectId", "executedAt");
CREATE INDEX "ApiExecution_apiKeyId_executedAt_idx" ON "ApiExecution"("apiKeyId", "executedAt");
CREATE INDEX "ApiExecution_catalogEntryId_idx" ON "ApiExecution"("catalogEntryId");
CREATE INDEX "ApiExecution_providerId_idx" ON "ApiExecution"("providerId");
CREATE INDEX "ApiExecution_status_idx" ON "ApiExecution"("status");

ALTER TABLE "ApiExecution"
  ADD CONSTRAINT "ApiExecution_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ApiExecution_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ApiExecution_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ApiExecution_catalogEntryId_fkey" FOREIGN KEY ("catalogEntryId") REFERENCES "ApiCatalogEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ApiExecution_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE;
