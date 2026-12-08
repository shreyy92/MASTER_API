import type {
  PrismaClient,
  RoutingStrategy,
  UnifiedApiStatus,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../config/database";
import { ApiError } from "../../utils/ApiError";
import { createProviderCredentialService } from "../credentials/providerCredentialService";
import { ProviderConfigurationService } from "../execution/providers/providerConfigService";
import { CapabilityMatchingService } from "../routing/services/capabilityMatchingService";
import type { createRoutingService } from "../routing/services/routingService";
import type {
  CreateUnifiedApiInput,
  ListUnifiedApisQuery,
  UpdateUnifiedApiInput,
} from "./unifiedValidator";

function slugifyTopic(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/\bapis?\b/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "unified-api";
}

export function createUnifiedApiService(
  db: PrismaClient = defaultPrisma,
  deps: {
    routingService?: ReturnType<typeof createRoutingService>;
  } = {}
) {
  const capabilityService = new CapabilityMatchingService();
  const configService = new ProviderConfigurationService();
  const credentialService = createProviderCredentialService(db);

  async function assertOwnedProject(userId: string, projectId: string) {
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, ownerId: true },
    });
    if (!project) {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project was not found");
    }
    if (project.ownerId !== userId) {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You do not have access to this project"
      );
    }
    return project;
  }

  function findCapabilitiesForCatalogSlug(catalogSlug: string): string[] {
    return capabilityService
      .listCapabilities()
      .filter((c) => c.compatibleProviders.some((b) => b.catalogSlug === catalogSlug))
      .map((c) => c.capability);
  }

  function evaluateProviderReadiness(
    catalogSlug: string,
    providerSlug: string,
    projectCredentialSlugs: Set<string>
  ): {
    executableInGateway: boolean;
    credentialsConfigured: boolean;
    missingCredentialReason: string | null;
    supportedCapabilities: string[];
  } {
    const supportedCapabilities = findCapabilitiesForCatalogSlug(catalogSlug);
    try {
      const cfg = configService.getConfigOrThrow(catalogSlug);
      const credentialsConfigured =
        cfg.credential.type === "NONE" ||
        projectCredentialSlugs.has(providerSlug) ||
        configService.isCredentialConfigured(cfg);
      return {
        executableInGateway: true,
        credentialsConfigured,
        missingCredentialReason: credentialsConfigured
          ? null
          : `Requires project or server credential for "${providerSlug}" before live execution.`,
        supportedCapabilities,
      };
    } catch {
      return {
        executableInGateway: false,
        credentialsConfigured:
          projectCredentialSlugs.has(providerSlug),
        missingCredentialReason:
          "Catalogued for comparison/discovery only; runtime adapter not registered yet.",
        supportedCapabilities,
      };
    }
  }

  async function validateSelectedEntriesAndCapabilities(
    catalogSlugs: string[],
    requestedCapabilities: string[]
  ) {
    const entries = await db.apiCatalogEntry.findMany({
      where: { slug: { in: catalogSlugs } },
      include: { provider: true },
    });
    const entryBySlug = new Map(entries.map((e) => [e.slug, e]));

    for (const slug of catalogSlugs) {
      const entry = entryBySlug.get(slug);
      if (!entry) {
        throw new ApiError(
          404,
          "CATALOG_ENTRY_NOT_FOUND",
          `Selected catalogue entry "${slug}" was not found`
        );
      }
      if (
        entry.status !== "ACTIVE" ||
        entry.provider.status !== "ACTIVE" ||
        entry.verificationStatus !== "VERIFIED" ||
        entry.provider.verificationStatus !== "VERIFIED"
      ) {
        throw new ApiError(
          403,
          "PROVIDER_NOT_VERIFIED",
          `Catalogue entry "${slug}" must be ACTIVE and VERIFIED to include in a Unified API.`
        );
      }
    }

    const registeredCaps = new Set(
      capabilityService.listCapabilities().map((c) => c.capability)
    );
    for (const cap of requestedCapabilities) {
      if (!registeredCaps.has(cap)) {
        throw new ApiError(
          400,
          "UNKNOWN_CAPABILITY",
          `Capability "${cap}" is not a verified executable capability.`
        );
      }
    }

    return entryBySlug;
  }

  function buildGeneratedDocs(
    slug: string,
    enabledCapabilities: string[],
    strategy: RoutingStrategy
  ) {
    return enabledCapabilities.map((cap) => {
      const capDef = capabilityService
        .listCapabilities()
        .find((c) => c.capability === cap);
      const shortPath = cap.startsWith(`${slug}.`)
        ? cap.slice(slug.length + 1)
        : cap;
      const endpointPath = `/api/v1/unified/${slug}/${shortPath}`;
      const sampleParams: Record<string, unknown> = {};
      for (const p of capDef?.parameters ?? []) {
        if (p.example !== undefined) sampleParams[p.name] = p.example;
      }
      const sampleBody = {
        parameters: sampleParams,
      };
      return {
        capability: cap,
        description: capDef?.description ?? cap,
        method: "POST",
        endpointPath,
        strategy,
        parameters: capDef?.parameters ?? [],
        outputContract: capDef?.outputContract ?? [],
        sampleBody,
        curlExample: `curl -X POST "<API_ORIGIN>${endpointPath}" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ma_live_YOUR_MASTER_API_KEY" \\\n  -d '${JSON.stringify(sampleBody, null, 2)}'`,
      };
    });
  }

  async function toConfigurationDto(
    config: {
      id: string;
      userId: string;
      projectId: string;
      name: string;
      slug: string;
      topic: string;
      categorySlug: string | null;
      description: string | null;
      routingStrategy: RoutingStrategy;
      fallbackEnabled: boolean;
      maxFallbackAttempts: number;
      allowPaidProviders: boolean;
      allowPotentialOverage: boolean;
      status: UnifiedApiStatus;
      version: number;
      createdAt: Date;
      updatedAt: Date;
      project?: { id: string; name: string };
      providers: Array<{
        id: string;
        priorityOrder: number;
        enabled: boolean;
        provider: {
          id: string;
          name: string;
          slug: string;
          accessType: string;
          authenticationType: string;
        };
        catalogEntry: {
          id: string;
          name: string;
          slug: string;
          accessType: string;
          authenticationType: string;
          verificationStatus: string;
          documentationUrl: string | null;
        };
      }>;
      capabilities: Array<{
        id: string;
        capability: string;
        enabled: boolean;
      }>;
    },
    projectCredSlugs?: Set<string>
  ) {
    const credSlugs =
      projectCredSlugs ??
      (await credentialService.resolveProjectCredentialSlugs(config.projectId));

    const providers = [...config.providers]
      .sort((a, b) => a.priorityOrder - b.priorityOrder)
      .map((link) => {
        const readiness = evaluateProviderReadiness(
          link.catalogEntry.slug,
          link.provider.slug,
          credSlugs
        );
        return {
          id: link.id,
          priorityOrder: link.priorityOrder,
          enabled: link.enabled,
          providerId: link.provider.id,
          providerName: link.provider.name,
          providerSlug: link.provider.slug,
          catalogEntryId: link.catalogEntry.id,
          catalogSlug: link.catalogEntry.slug,
          catalogName: link.catalogEntry.name,
          accessType: link.catalogEntry.accessType,
          authenticationType: link.catalogEntry.authenticationType,
          verificationStatus: link.catalogEntry.verificationStatus,
          documentationUrl: link.catalogEntry.documentationUrl,
          ...readiness,
        };
      });

    // Compute common vs provider-specific capabilities honestly
    const capProviderCounts = new Map<string, string[]>();
    for (const p of providers) {
      for (const cap of p.supportedCapabilities) {
        const arr = capProviderCounts.get(cap) ?? [];
        arr.push(p.providerSlug);
        capProviderCounts.set(cap, arr);
      }
    }

    const commonCapabilities: string[] = [];
    const providerSpecificCapabilities: Array<{
      capability: string;
      providers: string[];
    }> = [];

    for (const [cap, provList] of capProviderCounts.entries()) {
      if (providers.length > 1 && provList.length === providers.length) {
        commonCapabilities.push(cap);
      } else {
        providerSpecificCapabilities.push({ capability: cap, providers: provList });
      }
    }

    const enabledCapabilities = config.capabilities
      .filter((c) => c.enabled)
      .map((c) => c.capability);

    return {
      id: config.id,
      projectId: config.projectId,
      projectName: config.project?.name ?? "",
      name: config.name,
      slug: config.slug,
      topic: config.topic,
      categorySlug: config.categorySlug,
      description: config.description,
      routingStrategy: config.routingStrategy,
      fallbackEnabled: config.fallbackEnabled,
      maxFallbackAttempts: config.maxFallbackAttempts,
      allowPaidProviders: config.allowPaidProviders,
      allowPotentialOverage: config.allowPotentialOverage,
      status: config.status,
      version: config.version,
      createdAt: config.createdAt.toISOString(),
      updatedAt: config.updatedAt.toISOString(),
      providers,
      capabilities: config.capabilities.map((c) => ({
        capability: c.capability,
        enabled: c.enabled,
        supportedByProviders: capProviderCounts.get(c.capability) ?? [],
      })),
      commonCapabilities,
      providerSpecificCapabilities,
      endpoints: buildGeneratedDocs(
        config.slug,
        enabledCapabilities,
        config.routingStrategy
      ),
    };
  }

  return {
    async previewBuilderSelection(
      userId: string,
      projectId: string,
      catalogSlugs: string[]
    ) {
      await assertOwnedProject(userId, projectId);
      const uniqueSlugs = [...new Set(catalogSlugs)];
      const entries = await db.apiCatalogEntry.findMany({
        where: { slug: { in: uniqueSlugs } },
        include: { provider: true, category: true },
      });

      const credSlugs =
        await credentialService.resolveProjectCredentialSlugs(projectId);
      const allCaps = capabilityService.listCapabilities();

      const providerSummaries = entries.map((entry) => {
        const readiness = evaluateProviderReadiness(
          entry.slug,
          entry.provider.slug,
          credSlugs
        );
        return {
          catalogSlug: entry.slug,
          catalogName: entry.name,
          providerSlug: entry.provider.slug,
          providerName: entry.provider.name,
          accessType: entry.accessType,
          authenticationType: entry.authenticationType,
          verificationStatus: entry.verificationStatus,
          requiresPaidConsent: entry.accessType === "PAID",
          ...readiness,
        };
      });

      const capSupportMap = new Map<string, string[]>();
      for (const ps of providerSummaries) {
        for (const cap of ps.supportedCapabilities) {
          const list = capSupportMap.get(cap) ?? [];
          list.push(ps.providerSlug);
          capSupportMap.set(cap, list);
        }
      }

      const availableCapabilities = [...capSupportMap.entries()].map(
        ([cap, provSlugs]) => {
          const def = allCaps.find((c) => c.capability === cap);
          return {
            capability: cap,
            description: def?.description ?? cap,
            isCommonAcrossSelected:
              providerSummaries.length > 1 &&
              provSlugs.length === providerSummaries.length,
            supportedByProviders: provSlugs,
            parameters: def?.parameters ?? [],
            outputContract: def?.outputContract ?? [],
          };
        }
      );

      return {
        providers: providerSummaries,
        availableCapabilities,
      };
    },

    async createConfiguration(userId: string, input: CreateUnifiedApiInput) {
      const project = await assertOwnedProject(userId, input.projectId);
      const catalogSlugs = [...new Set(input.providers.map((p) => p.catalogSlug))];
      const uniqueCaps = [...new Set(input.capabilities)];

      const entryBySlug = await validateSelectedEntriesAndCapabilities(
        catalogSlugs,
        uniqueCaps
      );

      const baseSlug = input.slug ? input.slug : slugifyTopic(input.topic);
      let finalSlug = baseSlug;
      const existingWithSlug = await db.unifiedApiConfiguration.findMany({
        where: { projectId: project.id },
        select: { slug: true },
      });
      const taken = new Set(existingWithSlug.map((r) => r.slug));
      if (taken.has(finalSlug)) {
        if (input.slug) {
          throw new ApiError(
            409,
            "UNIFIED_API_SLUG_EXISTS",
            `Unified API slug "${finalSlug}" already exists in this project`
          );
        }
        let suffix = 2;
        while (taken.has(`${baseSlug}-${suffix}`)) suffix += 1;
        finalSlug = `${baseSlug}-${suffix}`;
      }

      const created = await db.$transaction(async (tx) => {
        const cfg = await tx.unifiedApiConfiguration.create({
          data: {
            userId,
            projectId: project.id,
            name: input.name,
            slug: finalSlug,
            topic: input.topic,
            categorySlug: input.categorySlug ?? null,
            description: input.description ?? null,
            routingStrategy: input.routingStrategy,
            fallbackEnabled: input.fallbackEnabled,
            maxFallbackAttempts: input.maxFallbackAttempts,
            allowPaidProviders: input.allowPaidProviders,
            allowPotentialOverage: input.allowPotentialOverage,
            status: "ACTIVE",
            version: 1,
          },
        });

        for (let idx = 0; idx < input.providers.length; idx += 1) {
          const item = input.providers[idx]!;
          const entry = entryBySlug.get(item.catalogSlug)!;
          await tx.unifiedApiProvider.create({
            data: {
              unifiedApiId: cfg.id,
              providerId: entry.provider.id,
              catalogEntryId: entry.id,
              priorityOrder: item.priorityOrder ?? idx,
              enabled: item.enabled,
            },
          });
        }

        for (const cap of uniqueCaps) {
          await tx.unifiedApiCapability.create({
            data: {
              unifiedApiId: cfg.id,
              capability: cap,
              enabled: true,
            },
          });
        }

        return cfg.id;
      });

      return this.getConfigurationById(userId, created);
    },

    async listConfigurations(userId: string, query: ListUnifiedApisQuery) {
      if (query.projectId) {
        await assertOwnedProject(userId, query.projectId);
      }
      const page = query.page ?? 1;
      const limit = query.limit ?? 20;

      const where = {
        userId,
        ...(query.projectId ? { projectId: query.projectId } : {}),
        ...(query.status ? { status: query.status } : {}),
      };

      const rows = await db.unifiedApiConfiguration.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }],
        include: {
          project: { select: { id: true, name: true } },
          providers: {
            orderBy: [{ priorityOrder: "asc" }],
            include: {
              provider: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  accessType: true,
                  authenticationType: true,
                },
              },
              catalogEntry: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  accessType: true,
                  authenticationType: true,
                  verificationStatus: true,
                  documentationUrl: true,
                },
              },
            },
          },
          capabilities: true,
        },
      });

      const total = rows.length;
      const paged = rows.slice((page - 1) * limit, page * limit);
      const items = await Promise.all(
        paged.map((row) => toConfigurationDto(row))
      );

      return {
        items,
        pagination: {
          page,
          limit,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit),
        },
      };
    },

    async getConfigurationById(userId: string, id: string) {
      const row = await db.unifiedApiConfiguration.findUnique({
        where: { id },
        include: {
          project: { select: { id: true, name: true } },
          providers: {
            orderBy: [{ priorityOrder: "asc" }],
            include: {
              provider: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  accessType: true,
                  authenticationType: true,
                },
              },
              catalogEntry: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  accessType: true,
                  authenticationType: true,
                  verificationStatus: true,
                  documentationUrl: true,
                },
              },
            },
          },
          capabilities: true,
        },
      });

      if (!row) {
        throw new ApiError(
          404,
          "UNIFIED_API_NOT_FOUND",
          "Unified API configuration was not found"
        );
      }
      if (row.userId !== userId) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "You do not have access to this Unified API configuration"
        );
      }

      return toConfigurationDto(row);
    },

    async updateConfiguration(
      userId: string,
      id: string,
      input: UpdateUnifiedApiInput
    ) {
      const existing = await this.getConfigurationById(userId, id);

      const nextSlugs = input.providers
        ? [...new Set(input.providers.map((p) => p.catalogSlug))]
        : existing.providers.map((p) => p.catalogSlug);
      const nextCaps = input.capabilities
        ? [...new Set(input.capabilities)]
        : existing.capabilities.map((c) => c.capability);

      const entryBySlug = await validateSelectedEntriesAndCapabilities(
        nextSlugs,
        nextCaps
      );

      await db.$transaction(async (tx) => {
        await tx.unifiedApiConfiguration.update({
          where: { id },
          data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined
              ? { description: input.description }
              : {}),
            ...(input.routingStrategy !== undefined
              ? { routingStrategy: input.routingStrategy }
              : {}),
            ...(input.fallbackEnabled !== undefined
              ? { fallbackEnabled: input.fallbackEnabled }
              : {}),
            ...(input.maxFallbackAttempts !== undefined
              ? { maxFallbackAttempts: input.maxFallbackAttempts }
              : {}),
            ...(input.allowPaidProviders !== undefined
              ? { allowPaidProviders: input.allowPaidProviders }
              : {}),
            ...(input.allowPotentialOverage !== undefined
              ? { allowPotentialOverage: input.allowPotentialOverage }
              : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            version: existing.version + 1,
          },
        });

        if (input.providers) {
          await tx.unifiedApiProvider.deleteMany({
            where: { unifiedApiId: id },
          });
          for (let idx = 0; idx < input.providers.length; idx += 1) {
            const p = input.providers[idx]!;
            const entry = entryBySlug.get(p.catalogSlug)!;
            await tx.unifiedApiProvider.create({
              data: {
                unifiedApiId: id,
                providerId: entry.provider.id,
                catalogEntryId: entry.id,
                priorityOrder: p.priorityOrder ?? idx,
                enabled: p.enabled,
              },
            });
          }
        }

        if (input.capabilities) {
          await tx.unifiedApiCapability.deleteMany({
            where: { unifiedApiId: id },
          });
          for (const cap of nextCaps) {
            await tx.unifiedApiCapability.create({
              data: {
                unifiedApiId: id,
                capability: cap,
                enabled: true,
              },
            });
          }
        }
      });

      return this.getConfigurationById(userId, id);
    },

    async deleteConfiguration(userId: string, id: string) {
      await this.getConfigurationById(userId, id);
      await db.unifiedApiConfiguration.delete({ where: { id } });
      return { deleted: true, id };
    },

    async executeUnifiedCapability(input: {
      topicSlug: string;
      rawCapabilitySegment: string;
      parameters: Record<string, unknown>;
      headers: Record<string, string>;
      consent?: {
        allowPaidProvider?: boolean;
        allowPotentialOverage?: boolean;
      };
      includeRaw?: boolean;
      apiKeyContext: {
        keyId: string;
        keyPrefix: string;
        userId: string;
        projectId: string;
        scopes: string[];
      };
    }) {
      if (!deps.routingService) {
        throw new ApiError(
          500,
          "ROUTING_UNAVAILABLE",
          "Unified routing engine dependency is not initialized"
        );
      }

      const config = await db.unifiedApiConfiguration.findUnique({
        where: {
          projectId_slug: {
            projectId: input.apiKeyContext.projectId,
            slug: input.topicSlug,
          },
        },
        include: {
          providers: {
            orderBy: [{ priorityOrder: "asc" }],
            include: {
              provider: { select: { id: true, slug: true, name: true } },
            },
          },
          capabilities: true,
        },
      });

      if (!config) {
        throw new ApiError(
          404,
          "UNIFIED_API_NOT_FOUND",
          `No Unified API named "${input.topicSlug}" is configured for this project`
        );
      }

      if (config.status !== "ACTIVE") {
        throw new ApiError(
          403,
          "UNIFIED_API_DISABLED",
          `Unified API "${config.name}" is currently ${config.status}`
        );
      }

      const enabledCapSet = new Set(
        config.capabilities.filter((c) => c.enabled).map((c) => c.capability)
      );

      // Resolve `/unified/weather/current` -> `weather.current` or direct `weather.current`
      const normalizedSegment = input.rawCapabilitySegment.replace(/\//g, ".");
      const candidatesToMatch = [
        normalizedSegment,
        `${input.topicSlug}.${normalizedSegment}`,
        `${config.topic.toLowerCase().split(/\s+/)[0]}.${normalizedSegment}`,
      ];
      const matchedCapability = candidatesToMatch.find((c) =>
        enabledCapSet.has(c)
      );

      if (!matchedCapability) {
        throw new ApiError(
          400,
          "CAPABILITY_NOT_ENABLED",
          `Capability "${normalizedSegment}" is not enabled on Unified API "${config.name}". Enabled capabilities: ${[...enabledCapSet].join(", ")}`
        );
      }

      const enabledProviders = config.providers.filter((p) => p.enabled);
      if (enabledProviders.length === 0) {
        throw new ApiError(
          422,
          "NO_ELIGIBLE_PROVIDER",
          `Unified API "${config.name}" has no enabled providers.`
        );
      }

      const providerAllowlist = enabledProviders.map((p) => p.provider.slug);
      const preferredProviderSlug =
        config.routingStrategy === "USER_PREFERRED"
          ? providerAllowlist[0] ?? null
          : null;

      // Paid providers NEVER run unless configuration allows AND caller did not deny consent
      const allowPaidProvider =
        config.allowPaidProviders &&
        input.consent?.allowPaidProvider !== false;
      const allowPotentialOverage =
        config.allowPotentialOverage &&
        input.consent?.allowPotentialOverage !== false;

      const routedResult = await deps.routingService.routeRequest({
        capability: matchedCapability,
        parameters: input.parameters,
        headers: input.headers,
        preferences: {
          accessPriority: config.routingStrategy,
          preferredProviderSlug,
          providerAllowlist,
          providerDenylist: [],
        },
        consent: {
          allowPaidProvider,
          allowPotentialOverage,
        },
        fallback: {
          enabled: config.fallbackEnabled,
          maxAttempts: config.maxFallbackAttempts,
        },
        includeRaw: input.includeRaw,
        apiKeyContext: input.apiKeyContext,
      });

      return {
        ...routedResult,
        unifiedApi: {
          id: config.id,
          name: config.name,
          slug: config.slug,
          topic: config.topic,
          version: config.version,
          configuredStrategy: config.routingStrategy,
        },
      };
    },
  };
}
