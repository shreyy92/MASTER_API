-- Step 8: Intelligent API Routing & Automatic Fallback History Tables

CREATE TYPE "RoutingStrategy" AS ENUM (
  'LOWEST_COST',
  'HIGHEST_RELIABILITY',
  'LOWEST_LATENCY',
  'BALANCED',
  'USER_PREFERRED'
);

CREATE TYPE "RoutingStatus" AS ENUM (
  'SUCCESS',
  'FAILED',
  'NO_ELIGIBLE_PROVIDER',
  'BLOCKED_POLICY'
);

CREATE TYPE "ProviderHealthState" AS ENUM (
  'HEALTHY',
  'DEGRADED',
  'UNAVAILABLE',
  'UNKNOWN'
);

CREATE TYPE "CircuitBreakerState" AS ENUM (
  'CLOSED',
  'OPEN',
  'HALF_OPEN'
);

CREATE TYPE "CostClassification" AS ENUM (
  'NO_COST',
  'WITHIN_FREE_QUOTA',
  'APPROACHING_QUOTA',
  'POTENTIAL_OVERAGE',
  'PAID_REQUIRED',
  'UNKNOWN'
);

CREATE TABLE "RoutingExecution" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "apiKeyId" TEXT NOT NULL,
  "capability" TEXT NOT NULL,
  "strategy" "RoutingStrategy" NOT NULL,
  "selectedProviderId" TEXT,
  "selectedCatalogEntryId" TEXT,
  "status" "RoutingStatus" NOT NULL,
  "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
  "attemptCount" INTEGER NOT NULL DEFAULT 0,
  "totalDurationMs" INTEGER NOT NULL,
  "errorCode" TEXT,
  "selectionReason" TEXT,
  "executedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoutingExecution_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RoutingExecution_requestId_key" ON "RoutingExecution"("requestId");
CREATE INDEX "RoutingExecution_userId_executedAt_idx" ON "RoutingExecution"("userId", "executedAt");
CREATE INDEX "RoutingExecution_projectId_executedAt_idx" ON "RoutingExecution"("projectId", "executedAt");
CREATE INDEX "RoutingExecution_capability_idx" ON "RoutingExecution"("capability");
CREATE INDEX "RoutingExecution_status_idx" ON "RoutingExecution"("status");

CREATE TABLE "RoutingAttempt" (
  "id" TEXT NOT NULL,
  "routingExecutionId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "catalogEntryId" TEXT NOT NULL,
  "attemptNumber" INTEGER NOT NULL,
  "status" "ExecutionStatus" NOT NULL,
  "httpStatus" INTEGER NOT NULL,
  "durationMs" INTEGER NOT NULL,
  "errorCode" TEXT,
  "circuitBreakerState" "CircuitBreakerState" NOT NULL,
  "accessType" "ProviderAccessType" NOT NULL,
  "costClassification" "CostClassification" NOT NULL,
  "attemptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoutingAttempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RoutingAttempt_routingExecutionId_attemptNumber_idx" ON "RoutingAttempt"("routingExecutionId", "attemptNumber");
CREATE INDEX "RoutingAttempt_providerId_attemptedAt_idx" ON "RoutingAttempt"("providerId", "attemptedAt");

ALTER TABLE "RoutingExecution"
  ADD CONSTRAINT "RoutingExecution_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RoutingExecution_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RoutingExecution_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "ApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RoutingExecution_selectedProviderId_fkey" FOREIGN KEY ("selectedProviderId") REFERENCES "ApiProvider"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "RoutingExecution_selectedCatalogEntryId_fkey" FOREIGN KEY ("selectedCatalogEntryId") REFERENCES "ApiCatalogEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RoutingAttempt"
  ADD CONSTRAINT "RoutingAttempt_routingExecutionId_fkey" FOREIGN KEY ("routingExecutionId") REFERENCES "RoutingExecution"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RoutingAttempt_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "RoutingAttempt_catalogEntryId_fkey" FOREIGN KEY ("catalogEntryId") REFERENCES "ApiCatalogEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
