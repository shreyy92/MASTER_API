import { z } from "zod";

export const compareQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  slugs: z.string().trim().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});

const optionalBoolString = z
  .enum(["true", "false"])
  .optional()
  .transform((v) => (v === "true" ? true : v === "false" ? false : undefined));

export const discoverySearchQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  projectId: z.string().trim().min(1).max(80).optional(),
  category: z.string().trim().max(80).optional(),
  accessType: z
    .enum(["PUBLIC_NO_KEY", "FREE_TIER", "FREEMIUM", "PAID", "UNKNOWN"])
    .optional(),
  noKeyOnly: optionalBoolString,
  freeOnly: optionalBoolString,
  freeTierOnly: optionalBoolString,
  paidOnly: optionalBoolString,
  authRequired: z.enum(["true", "false"]).optional(),
  authType: z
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
  verifiedOnly: optionalBoolString,
  format: z.string().trim().max(40).optional(),
  feature: z.string().trim().max(80).optional(),
  region: z.string().trim().max(60).optional(),
  includeExternal: optionalBoolString,
  sortBy: z
    .enum(["accessPriority", "relevance", "name", "verifiedDate"])
    .default("accessPriority"),
  sortOrder: z.enum(["asc", "desc"]).default("asc"),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type CompareQueryInput = z.infer<typeof compareQuerySchema>;
export type DiscoverySearchQuery = z.infer<typeof discoverySearchQuerySchema>;
