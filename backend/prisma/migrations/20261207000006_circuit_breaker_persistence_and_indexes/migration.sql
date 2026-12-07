-- Step 9: Persistent Database Circuit Breakers & Execution Composite Indexes

CREATE TABLE "ProviderCircuitBreaker" (
  "id" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "state" "CircuitBreakerState" NOT NULL DEFAULT 'CLOSED',
  "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
  "openedAt" TIMESTAMP(3),
  "halfOpenProbeInFlight" BOOLEAN NOT NULL DEFAULT false,
  "halfOpenProbeStartedAt" TIMESTAMP(3),
  "lastSuccessAt" TIMESTAMP(3),
  "lastFailureAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProviderCircuitBreaker_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProviderCircuitBreaker_providerId_key"
  ON "ProviderCircuitBreaker"("providerId");

CREATE INDEX "ProviderCircuitBreaker_state_openedAt_idx"
  ON "ProviderCircuitBreaker"("state", "openedAt");

CREATE INDEX "ApiExecution_providerId_executedAt_idx"
  ON "ApiExecution"("providerId", "executedAt");

ALTER TABLE "ProviderCircuitBreaker"
  ADD CONSTRAINT "ProviderCircuitBreaker_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "ApiProvider"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
