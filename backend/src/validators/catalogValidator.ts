import { z } from "zod";

export const catalogSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Catalogue entry slug is required")
    .max(100)
    .regex(/^[a-z0-9-]+$/, "Invalid catalogue slug format"),
});

export const listCatalogQuerySchema = z.object({
  category: z.string().trim().max(80).optional(),
  provider: z.string().trim().max(80).optional(),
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
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  sortBy: z
    .enum(["accessType", "name", "lastVerifiedAt", "createdAt"])
    .default("accessType"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
});

export type ListCatalogQuery = z.infer<typeof listCatalogQuerySchema>;
export type CatalogSlugParam = z.infer<typeof catalogSlugParamSchema>;
