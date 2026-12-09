import { z } from "zod";

const optionalBooleanFlag = z
  .union([z.boolean(), z.enum(["true", "false", "1", "0"])])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (typeof val === "boolean") return val;
    return val === "true" || val === "1";
  });

export const recommendApisQuerySchema = z.object({
  q: z.string().trim().max(200).optional().default(""),
  category: z.string().trim().max(80).optional(),
  projectId: z.string().trim().max(64).optional(),
  allowPaid: optionalBooleanFlag.default(false),
  autoDiscover: optionalBooleanFlag.default(true),
  includeExternal: optionalBooleanFlag.default(true),
  limit: z.coerce.number().int().min(1).max(12).optional().default(5),
});

export const refreshDiscoveryBodySchema = z
  .object({
    maxCategories: z.coerce.number().int().min(1).max(10).optional().default(4),
    minApisPerCategory: z.coerce
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .default(3),
    verifyUrls: z.boolean().optional().default(true),
    ensureExpansionCategories: z.boolean().optional().default(true),
  })
  .default({});

export const recommendationFeedbackSchema = z
  .object({
    query: z.string().trim().min(1).max(200),
    categorySlug: z.string().trim().max(80).optional(),
    projectId: z.string().trim().max(64).optional(),
    catalogEntryId: z.string().trim().min(1).max(80).optional(),
    catalogSlug: z.string().trim().min(1).max(100).optional(),
    signalType: z.enum(["SELECTED", "HELPFUL", "NOT_HELPFUL"]),
    satisfactionScore: z.coerce.number().int().min(1).max(5).optional(),
    notes: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) => Boolean(data.catalogEntryId || data.catalogSlug),
    "Either catalogEntryId or catalogSlug is required"
  );

export const discoveryUpdatesQuerySchema = z.object({
  categorySlug: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

export type RecommendApisQuery = z.infer<typeof recommendApisQuerySchema>;
export type RefreshDiscoveryBody = z.infer<typeof refreshDiscoveryBodySchema>;
export type RecommendationFeedbackInput = z.infer<
  typeof recommendationFeedbackSchema
>;
export type DiscoveryUpdatesQuery = z.infer<typeof discoveryUpdatesQuerySchema>;
