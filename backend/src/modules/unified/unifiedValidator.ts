import { z } from "zod";

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const routingStrategySchema = z.enum([
  "LOWEST_COST",
  "HIGHEST_RELIABILITY",
  "LOWEST_LATENCY",
  "BALANCED",
  "USER_PREFERRED",
]);

export const unifiedProviderInputSchema = z
  .object({
    catalogSlug: z.string().trim().min(1).max(100),
    priorityOrder: z.coerce.number().int().min(0).max(50).optional(),
    enabled: z.boolean().default(true),
  })
  .strict();

export const createUnifiedApiSchema = z
  .object({
    projectId: z.string().trim().min(1, "projectId is required").max(80),
    name: z.string().trim().min(2, "Name is required").max(80),
    slug: z
      .string()
      .trim()
      .min(2)
      .max(60)
      .regex(SLUG_RE, "Slug must contain lowercase letters, numbers, and hyphens")
      .optional(),
    topic: z.string().trim().min(2, "Topic is required").max(80),
    categorySlug: z.string().trim().max(80).optional().nullable(),
    description: z.string().trim().max(400).optional().nullable(),
    providers: z
      .array(unifiedProviderInputSchema)
      .min(1, "Select at least one verified provider")
      .max(15),
    capabilities: z
      .array(z.string().trim().min(1).max(80))
      .min(1, "Enable at least one capability"),
    routingStrategy: routingStrategySchema.default("BALANCED"),
    fallbackEnabled: z.boolean().default(true),
    maxFallbackAttempts: z.coerce.number().int().min(1).max(5).default(3),
    allowPaidProviders: z.boolean().default(false),
    allowPotentialOverage: z.boolean().default(false),
  })
  .strict();

export const updateUnifiedApiSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(400).optional().nullable(),
    providers: z.array(unifiedProviderInputSchema).min(1).max(15).optional(),
    capabilities: z.array(z.string().trim().min(1).max(80)).min(1).optional(),
    routingStrategy: routingStrategySchema.optional(),
    fallbackEnabled: z.boolean().optional(),
    maxFallbackAttempts: z.coerce.number().int().min(1).max(5).optional(),
    allowPaidProviders: z.boolean().optional(),
    allowPotentialOverage: z.boolean().optional(),
    status: z.enum(["ACTIVE", "DISABLED", "ARCHIVED"]).optional(),
  })
  .strict();

export const listUnifiedApisQuerySchema = z.object({
  projectId: z.string().trim().max(80).optional(),
  status: z.enum(["ACTIVE", "DISABLED", "ARCHIVED"]).optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const unifiedApiIdParamSchema = z.object({
  id: z.string().trim().min(1).max(80),
});

export const unifiedPreviewQuerySchema = z.object({
  projectId: z.string().trim().min(1).max(80),
  catalogSlugs: z.string().trim().min(1).max(600),
});

export const unifiedRuntimeBodySchema = z
  .object({
    parameters: z.record(z.unknown()).default({}),
    headers: z.record(z.string()).default({}),
    consent: z
      .object({
        allowPaidProvider: z.boolean().optional(),
        allowPotentialOverage: z.boolean().optional(),
      })
      .strict()
      .optional(),
    includeRaw: z.boolean().optional(),
  })
  .strict();

export type CreateUnifiedApiInput = z.infer<typeof createUnifiedApiSchema>;
export type UpdateUnifiedApiInput = z.infer<typeof updateUnifiedApiSchema>;
export type ListUnifiedApisQuery = z.infer<typeof listUnifiedApisQuerySchema>;
export type UnifiedApiIdParam = z.infer<typeof unifiedApiIdParamSchema>;
export type UnifiedPreviewQuery = z.infer<typeof unifiedPreviewQuerySchema>;
export type UnifiedRuntimeBody = z.infer<typeof unifiedRuntimeBodySchema>;
