import crypto from "node:crypto";
import type { PrismaClient, RoutingStatus } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { env } from "../../../config/env";
import { ApiError } from "../../../utils/ApiError";
import { logger } from "../../../utils/logger";
import type { SafeFetchOptions } from "../../discovery/types/discoveryTypes";
import { createProviderCredentialService } from "../../credentials/providerCredentialService";
import { executionError } from "../../execution/errors/executionErrors";
import {
  ProviderConfigurationService,
  type SecretResolver,
} from "../../execution/providers/providerConfigService";
import { ProviderRegistry } from "../../execution/providers/providerRegistry";
import { createExecutionService } from "../../execution/services/executionService";
import { FallbackService } from "../fallback/fallbackService";
import {
  type CircuitBreakerConfig,
  ProviderHealthService,
} from "../health/providerHealthService";
import { RoutingNormalizer } from "../normalizers/routingNormalizer";
import { ProviderQuotaService } from "../quotas/providerQuotaService";
import { ProviderSelectionService } from "../selectors/providerSelectionService";
import type {
  RouteRequestInput,
  RoutingAttemptSummary,
} from "../types/routingTypes";
import { RoutingHistoryService } from "../usage/routingHistoryService";
import { CapabilityMatchingService } from "./capabilityMatchingService";
import { RoutingExplanationService } from "./routingExplanationService";

export interface RoutingServiceDeps {
  db?: PrismaClient;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
  circuitBreakerConfig?: Partial<CircuitBreakerConfig>;
  executionService?: ReturnType<typeof createExecutionService>;
  healthService?: ProviderHealthService;
}

export function createRoutingService(deps: RoutingServiceDeps = {}) {
  const db = deps.db ?? defaultPrisma;
  const configService = new ProviderConfigurationService(deps.secretResolver);
  const registry = new ProviderRegistry();
  const executionService =
    deps.executionService ??
    createExecutionService({
      db,
      providerRegistry: registry,
      configService,
      secretResolver: deps.secretResolver,
      safeFetchOptions: deps.safeFetchOptions,
    });

  const capabilityService = new CapabilityMatchingService();
  const credentialService = createProviderCredentialService(db);
  const healthService =
    deps.healthService ??
    new ProviderHealthService(db, deps.circuitBreakerConfig);
  const quotaService = new ProviderQuotaService(db);
  const selectionService = new ProviderSelectionService({
    db,
    configService,
    registry,
    healthService,
    quotaService,
  });
  const fallbackService = new FallbackService({
    executionService,
    healthService,
  });
  const explanationService = new RoutingExplanationService();
  const normalizer = new RoutingNormalizer();
  const historyService = new RoutingHistoryService(db);

  return {
    async listCapabilitiesWithEligibility() {
      const base = capabilityService.listCapabilities();
      const entries = await db.apiCatalogEntry.findMany({
        include: {
          provider: true,
        },
      });
      const bySlug = new Map(entries.map((e) => [e.slug, e]));

      return base.map((cap) => ({
        ...cap,
        compatibleProviders: cap.compatibleProviders.map((cp) => {
          const entry = bySlug.get(cp.catalogSlug);
          let credentialsConfigured = false;
          try {
            credentialsConfigured = configService.isCredentialConfigured(
              configService.getConfigOrThrow(cp.catalogSlug)
            );
          } catch {
            credentialsConfigured = false;
          }
          return {
            ...cp,
            providerName: entry?.provider.name ?? cp.providerSlug,
            accessType: entry?.accessType ?? "UNKNOWN",
            verificationStatus: entry?.verificationStatus ?? "UNVERIFIED",
            credentialsConfigured,
          };
        }),
      }));
    },

    async getAllProviderHealthOverview() {
      const providers = await db.apiProvider.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ accessType: "asc" }, { name: "asc" }],
      });

      const providerIds = providers.map((p) => p.id);
      const catalogEntries =
        providerIds.length > 0
          ? await db.apiCatalogEntry.findMany({
              where: { providerId: { in: providerIds } },
              select: { providerId: true, slug: true },
            })
          : [];
      const primarySlugByProviderId = new Map<string, string>();
      for (const entry of catalogEntries) {
        if (!primarySlugByProviderId.has(entry.providerId)) {
          primarySlugByProviderId.set(entry.providerId, entry.slug);
        }
      }

      return Promise.all(
        providers.map(async (p) => {
          const primarySlug = primarySlugByProviderId.get(p.id) ?? p.slug;
          const [health, quota] = await Promise.all([
            healthService.getProviderHealthSnapshot({
              id: p.id,
              slug: p.slug,
              name: p.name,
            }),
            quotaService.getQuotaSnapshot(
              { id: p.id, slug: p.slug, lastVerifiedAt: p.lastVerifiedAt },
              primarySlug
            ),
          ]);
          return {
            ...health,
            accessType: p.accessType,
            verificationStatus: p.verificationStatus,
            quota,
          };
        })
      );
    },

    async routeRequest(request: RouteRequestInput) {
      const requestId = `rte_${crypto.randomBytes(8).toString("hex")}`;
      const startedAtMs = Date.now();
      const attempts: RoutingAttemptSummary[] = [];

      // Verify project ownership for API key first
      const project = await db.project.findUnique({
        where: { id: request.apiKeyContext.projectId },
        select: { id: true, ownerId: true },
      });
      if (!project || project.ownerId !== request.apiKeyContext.userId) {
        throw executionError(
          403,
          "INSUFFICIENT_SCOPE",
          "API key project ownership verification failed"
        );
      }

      try {
        // 1. Identify capability & validate parameters strictly before candidate selection
        const capabilityDef = capabilityService.getCapabilityOrThrow(
          request.capability
        );
        const validatedParams = capabilityDef.validateCapabilityParams(
          request.parameters
        );

        // 2. Discover, evaluate eligibility, quota, cost, health, and score
        const projectCredentialSlugs =
          await credentialService.resolveProjectCredentialSlugs(
            request.apiKeyContext.projectId
          );
        const { eligibleCandidates, allEvaluations } =
          await selectionService.evaluateAndRankCandidates(
            capabilityDef,
            request,
            { projectCredentialSlugs }
          );

        if (eligibleCandidates.length === 0) {
          selectionService.throwNoEligibleProviderError(
            capabilityDef.capability,
            allEvaluations
          );
        }

        // 3. Execute top-ranked provider with policy-aware fallback
        const { winner, executionResponse, fallbackUsed } =
          await fallbackService.executeWithFallback(
            {
              capabilityDef,
              validatedCapabilityParams: validatedParams,
              candidates: eligibleCandidates,
              request,
            },
            attempts
          );

        const initialAttemptSlug = attempts[0]?.providerSlug;
        const selectionReason = explanationService.buildSelectionReason(
          winner,
          capabilityDef.capability,
          request.preferences.accessPriority,
          fallbackUsed,
          initialAttemptSlug
        );
        const alternatives = explanationService.summarizeAlternatives(
          allEvaluations,
          winner.catalogSlug
        );
        const totalDurationMs = Date.now() - startedAtMs;

        // 4. Record routing execution + attempts safely
        await historyService.recordRoutingExecution({
          requestId,
          userId: request.apiKeyContext.userId,
          projectId: request.apiKeyContext.projectId,
          apiKeyId: request.apiKeyContext.keyId,
          capability: capabilityDef.capability,
          strategy: request.preferences.accessPriority,
          selectedProviderId: winner.providerId,
          selectedCatalogEntryId: winner.catalogEntryId,
          status: "SUCCESS",
          fallbackUsed,
          attemptCount: attempts.length,
          totalDurationMs,
          errorCode: null,
          selectionReason,
          attempts,
        });

        if (!env.isTest) {
          logger.info("api.routing", {
            routingRequestId: requestId,
            capability: capabilityDef.capability,
            strategy: request.preferences.accessPriority,
            selectedProvider: winner.providerSlug,
            attemptCount: attempts.length,
            fallbackUsed,
            durationMs: totalDurationMs,
            status: "SUCCESS",
            userId: request.apiKeyContext.userId,
            projectId: request.apiKeyContext.projectId,
          });
        }

        return normalizer.normalizeRoutedResponse({
          requestId,
          capability: capabilityDef.capability,
          strategy: request.preferences.accessPriority,
          winner,
          executionResponse,
          attempts,
          alternatives,
          selectionReason,
          fallbackUsed,
          totalDurationMs,
        });
      } catch (err) {
        const apiErr =
          err instanceof ApiError
            ? err
            : new ApiError(
                500,
                "EXECUTION_INTERNAL_ERROR",
                "Unexpected routing engine error"
              );

        const status: RoutingStatus =
          apiErr.code === "NO_ELIGIBLE_PROVIDER"
            ? "NO_ELIGIBLE_PROVIDER"
            : apiErr.code === "PAID_CONSENT_REQUIRED" ||
                apiErr.code === "OVERAGE_CONSENT_REQUIRED" ||
                apiErr.code === "INSUFFICIENT_SCOPE"
              ? "BLOCKED_POLICY"
              : "FAILED";

        await historyService.recordRoutingExecution({
          requestId,
          userId: request.apiKeyContext.userId,
          projectId: request.apiKeyContext.projectId,
          apiKeyId: request.apiKeyContext.keyId,
          capability: request.capability,
          strategy: request.preferences.accessPriority,
          selectedProviderId: attempts[attempts.length - 1]?.providerId ?? null,
          selectedCatalogEntryId:
            attempts[attempts.length - 1]?.catalogEntryId ?? null,
          status,
          fallbackUsed: attempts.length > 1,
          attemptCount: attempts.length,
          totalDurationMs: Date.now() - startedAtMs,
          errorCode: apiErr.code,
          selectionReason: apiErr.message,
          attempts,
        });

        if (!env.isTest) {
          logger.warn("api.routing", {
            routingRequestId: requestId,
            capability: request.capability,
            strategy: request.preferences.accessPriority,
            selectedProvider:
              attempts[attempts.length - 1]?.providerSlug ?? null,
            attemptCount: attempts.length,
            fallbackUsed: attempts.length > 1,
            durationMs: Date.now() - startedAtMs,
            status,
            errorCode: apiErr.code,
            userId: request.apiKeyContext.userId,
            projectId: request.apiKeyContext.projectId,
          });
        }

        throw apiErr;
      }
    },

    getHistoryService() {
      return historyService;
    },

    getHealthService() {
      return healthService;
    },
  };
}
