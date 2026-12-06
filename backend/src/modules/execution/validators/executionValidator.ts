import { z } from "zod";

export const executeCatalogSlugParamSchema = z.object({
  catalogSlug: z
    .string()
    .trim()
    .min(1, "Catalogue slug is required")
    .max(100)
    .regex(/^[a-z0-9-]+$/, "Invalid catalogue slug format"),
});

export const executeRequestBodySchema = z
  .object({
    operation: z.string().trim().min(1, "Operation is required").max(80),
    parameters: z.record(z.unknown()).default({}),
    headers: z.record(z.string()).default({}),
    consent: z
      .object({
        allowPaidProvider: z.boolean().default(false),
      })
      .default({ allowPaidProvider: false }),
    includeRaw: z.boolean().optional(),
  })
  .strict();

export const usageQuerySchema = z.object({
  projectId: z.string().trim().max(80).optional(),
  apiKeyId: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type ExecuteCatalogSlugParam = z.infer<
  typeof executeCatalogSlugParamSchema
>;
export type ExecuteRequestBody = z.infer<typeof executeRequestBodySchema>;
export type UsageQueryInput = z.infer<typeof usageQuerySchema>;
