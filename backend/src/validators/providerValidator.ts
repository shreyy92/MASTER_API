import { z } from "zod";

export const providerSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Provider slug is required")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Invalid provider slug format"),
});

export const listProvidersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  categorySlug: z.string().trim().max(80).optional(),
  accessType: z
    .enum(["PUBLIC_NO_KEY", "FREE_TIER", "FREEMIUM", "PAID", "UNKNOWN"])
    .optional(),
  authenticationType: z
    .enum([
      "NONE",
      "API_KEY",
      "BEARER_TOKEN",
      "OAUTH2",
      "BASIC",
      "CUSTOM_HEADER",
      "UNKNOWN",
    ])
    .optional(),
  status: z.enum(["ACTIVE", "DEGRADED", "INACTIVE"]).optional(),
  sortBy: z.enum(["accessType", "name", "createdAt"]).default("accessType"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type ListProvidersQuery = z.infer<typeof listProvidersQuerySchema>;
export type ProviderSlugParam = z.infer<typeof providerSlugParamSchema>;
