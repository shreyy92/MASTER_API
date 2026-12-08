import crypto from "node:crypto";
import type { ExecutionStatus, PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { env } from "../../../config/env";
import { ApiError } from "../../../utils/ApiError";
import { logger } from "../../../utils/logger";
import type { SafeFetchOptions } from "../../discovery/types/discoveryTypes";
import { executionError } from "../errors/executionErrors";
import { ResponseNormalizer } from "../normalizers/responseNormalizer";
import {
  ProviderConfigurationService,
  type SecretResolver,
} from "../providers/providerConfigService";
import { ProviderRegistry } from "../providers/providerRegistry";
import {
  ExecutionRateLimiter,
  sanitizeDeveloperHeaders,
} from "../security/executionSecurity";
import type { ExecutableCatalogSummary } from "../types/executionTypes";
import { ExecutionUsageService } from "../usage/executionUsageService";
import { createProviderCredentialService } from "../../credentials/providerCredentialService";
import { ExecutionPolicyService } from "./executionPolicyService";

export interface ExecuteGatewayInput {
  catalogSlug: string;
  operation: string;
  parameters: Record<string, unknown>;
  headers?: Record<string, string>;
  consent: {
    allowPaidProvider: boolean;
  };
  includeRaw?: boolean;
  skipKeyRateLimit?: boolean;
  correlationRequestId?: string;
  apiKeyContext: {
    keyId: string;
    keyPrefix: string;
    userId: string;
    projectId: string;
    scopes: string[];
  };
}

export interface ExecutionServiceDeps {
  db?: PrismaClient;
  providerRegistry?: ProviderRegistry;
  configService?: ProviderConfigurationService;
  rateLimiter?: ExecutionRateLimiter;
  secretResolver?: SecretResolver;
  safeFetchOptions?: SafeFetchOptions;
}

function mapErrorCodeToExecutionStatus(code: string): ExecutionStatus {
  if (
    code === "TOO_MANY_REQUESTS" ||
    code === "EXECUTION_LIMIT_EXCEEDED" ||
    code === "PROVIDER_RATE_LIMITED"
  ) {
    return "RATE_LIMITED";
  }
  if (code === "PROVIDER_TIMEOUT") {
    return "TIMEOUT";
  }
  if (
    code === "PAID_CONSENT_REQUIRED" ||
    code === "CATALOG_ENTRY_NOT_APPROVED" ||
    code === "PROVIDER_NOT_VERIFIED" ||
    code === "INSUFFICIENT_SCOPE"
  ) {
    return "BLOCKED_POLICY";
  }
  return "FAILED";
}

export function createExecutionService(deps: ExecutionServiceDeps = {}) {
  const db = deps.db ?? defaultPrisma;
  const registry = deps.providerRegistry ?? new ProviderRegistry();
  const configService =
    deps.configService ?? new ProviderConfigurationService(deps.secretResolver);
  const policyService = new ExecutionPolicyService(db);
  const usageService = new ExecutionUsageService(db);
  const credentialService = createProviderCredentialService(db);
  const normalizer = new ResponseNormalizer();
  const rateLimiter = deps.rateLimiter ?? new ExecutionRateLimiter();

  return {
    async listExecutableCatalog(): Promise<ExecutableCatalogSummary[]> {
      const configuredSlugs = configService.listConfiguredCatalogSlugs();
      const entries = await db.apiCatalogEntry.findMany({
        where: {
          slug: { in: configuredSlugs },
          status: "ACTIVE",
          verificationStatus: "VERIFIED",
        },
        include: {
          provider: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
              verificationStatus: true,
            },
          },
          category: {
            select: { id: true, name: true, slug: true },
          },
        },
        orderBy: [{ accessType: "asc" }, { name: "asc" }],
      });

      const items: ExecutableCatalogSummary[] = [];
      for (const entry of entries) {
        if (
          entry.provider.status !== "ACTIVE" ||
          entry.provider.verificationStatus !== "VERIFIED"
        ) {
          continue;
        }
        try {
          const config = configService.getConfigOrThrow(entry.slug);
          const supportedOps = Object.values(config.operations).filter((op) => {
            try {
              registry.resolveAdapterOrThrow(config.providerSlug, op.operation);
              return true;
            } catch {
              return false;
            }
          });
          if (supportedOps.length === 0) continue;

          items.push({
            catalogSlug: entry.slug,
            name: entry.name,
            description: entry.description,
            providerSlug: entry.provider.slug,
            providerName: entry.provider.name,
            categorySlug: entry.category.slug,
            categoryName: entry.category.name,
            accessType: entry.accessType,
            authenticationType: entry.authenticationType,
            verificationStatus: entry.verificationStatus,
            documentationUrl: entry.documentationUrl,
            requiresPaidConsent: entry.accessType === "PAID",
            credentialsConfigured: configService.isCredentialConfigured(config),
            cachingEnabled: false,
            operations: supportedOps.map((op) => ({
              operation: op.operation,
              label: op.label,
              description: op.description,
              method: op.method,
              endpointPath: op.endpointPath,
              idempotent: op.idempotent,
              parameters: op.parameters,
            })),
          });
        } catch {
          // Skip unconfigured entries cleanly
        }
      }
      return items;
    },

    async executeCatalogEntry(input: ExecuteGatewayInput) {
      const requestId = `req_${crypto.randomBytes(8).toString("hex")}`;
      const startedMs = Date.now();
      let resolvedEntry: Awaited<
        ReturnType<ExecutionPolicyService["validateExecutionRequest"]>
      > | null = null;
      let retryCount = 0;

      try {
        // 1. Validate policy, verification status, access tier, and paid consent
        resolvedEntry = await policyService.validateExecutionRequest({
          catalogSlug: input.catalogSlug,
          userId: input.apiKeyContext.userId,
          projectId: input.apiKeyContext.projectId,
          allowPaidProvider: input.consent.allowPaidProvider,
        });

        // 2. Resolve trusted provider configuration, operation, and adapter (no dynamic code!)
        const config = configService.getConfigOrThrow(resolvedEntry.slug);
        if (config.providerSlug !== resolvedEntry.provider.slug) {
          throw executionError(
            500,
            "EXECUTION_INTERNAL_ERROR",
            "Provider configuration mismatch"
          );
        }

        const operationConfig = configService.getOperationOrThrow(
          config,
          input.operation
        );
        const adapter = registry.resolveAdapterOrThrow(
          config.providerSlug,
          operationConfig.operation
        );

        // 3. Enforce per-key (once per logical user request) and per-provider rate limits
        rateLimiter.checkAndConsume({
          apiKeyId: input.apiKeyContext.keyId,
          providerSlug: config.providerSlug,
          perKeyLimitPerMinute: config.perKeyLimitPerMinute,
          perProviderLimitPerMinute: config.perProviderLimitPerMinute,
          skipKeyRateLimit: input.skipKeyRateLimit,
        });

        // 4. Validate parameters & sanitize caller headers
        const validatedParams = operationConfig.validateParams(input.parameters);
        const sanitizedHeaders = sanitizeDeveloperHeaders(input.headers);

        // 5. Resolve project-scoped encrypted credential first, then fallback to server env
        let resolvedSecret: string | null = null;
        if (config.credential.type !== "NONE") {
          const projectSecret =
            await credentialService.resolveDecryptedSecretForProject(
              input.apiKeyContext.projectId,
              config.providerSlug
            );
          resolvedSecret =
            projectSecret ?? configService.resolveCredentialOrThrow(config);
        }

        // 6. Execute via vetted adapter & SSRF-protected safe fetcher
        const execResult = await adapter.execute(
          {
            requestId,
            catalogSlug: resolvedEntry.slug,
            operation: operationConfig.operation,
            parameters: validatedParams,
            sanitizedHeaders,
            consent: input.consent,
            includeRaw: input.includeRaw,
          },
          {
            requestId,
            config,
            operationConfig,
            resolvedSecret,
            safeFetchOptions: deps.safeFetchOptions,
          }
        );

        retryCount = execResult.retryCount;
        const durationMs = Date.now() - startedMs;
        const executedAt = new Date();

        await usageService.recordExecution({
          requestId,
          userId: input.apiKeyContext.userId,
          projectId: input.apiKeyContext.projectId,
          apiKeyId: input.apiKeyContext.keyId,
          catalogEntryId: resolvedEntry.id,
          providerId: resolvedEntry.provider.id,
          operation: operationConfig.operation,
          accessType: resolvedEntry.accessType,
          status: "SUCCESS",
          httpStatus: 200,
          durationMs,
          retryCount,
          errorCode: null,
          cached: false,
          executedAt,
        });

        if (!env.isTest) {
          logger.info("api.execution", {
            requestId: input.correlationRequestId ?? requestId,
            executionRequestId: requestId,
            catalogSlug: resolvedEntry.slug,
            providerSlug: resolvedEntry.provider.slug,
            operation: operationConfig.operation,
            status: "SUCCESS",
            durationMs,
            retryCount,
            userId: input.apiKeyContext.userId,
            projectId: input.apiKeyContext.projectId,
          });
        }

        return normalizer.normalizeSuccess({
          requestId,
          providerSlug: resolvedEntry.provider.slug,
          catalogSlug: resolvedEntry.slug,
          operation: operationConfig.operation,
          accessType: resolvedEntry.accessType,
          authenticationType: resolvedEntry.authenticationType,
          executedAt,
          durationMs,
          result: execResult,
        });
      } catch (err) {
        const durationMs = Date.now() - startedMs;
        const apiErr =
          err instanceof ApiError
            ? err
            : executionError(
                500,
                "EXECUTION_INTERNAL_ERROR",
                "Unexpected gateway failure during API execution"
              );

        if (resolvedEntry) {
          const status = mapErrorCodeToExecutionStatus(apiErr.code);
          await usageService.recordExecution({
            requestId,
            userId: input.apiKeyContext.userId,
            projectId: input.apiKeyContext.projectId,
            apiKeyId: input.apiKeyContext.keyId,
            catalogEntryId: resolvedEntry.id,
            providerId: resolvedEntry.provider.id,
            operation: input.operation,
            accessType: resolvedEntry.accessType,
            status,
            httpStatus: apiErr.statusCode,
            durationMs,
            retryCount,
            errorCode: apiErr.code,
            cached: false,
          });

          if (!env.isTest) {
            logger.warn("api.execution", {
              requestId: input.correlationRequestId ?? requestId,
              executionRequestId: requestId,
              catalogSlug: resolvedEntry.slug,
              providerSlug: resolvedEntry.provider.slug,
              operation: input.operation,
              status,
              errorCode: apiErr.code,
              durationMs,
              retryCount,
              userId: input.apiKeyContext.userId,
              projectId: input.apiKeyContext.projectId,
            });
          }
        }

        throw apiErr;
      }
    },

    getUsageService() {
      return usageService;
    },
  };
}
