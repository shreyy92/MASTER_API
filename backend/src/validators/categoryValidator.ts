import { z } from "zod";

export const slugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1, "Category slug is required")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Invalid category slug format"),
});

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
});

export const getCategoryDetailQuerySchema = z.object({
  autoPopulate: z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((v) => v === "true" || v === "1"),
});

export const discoverCategoryBodySchema = z.object({
  topic: z.string().trim().min(2, "Topic must be at least 2 characters").max(120),
  limit: z.coerce.number().int().min(1).max(15).optional().default(8),
  verifyUrls: z.boolean().optional().default(true),
});

export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CategorySlugParam = z.infer<typeof slugParamSchema>;
export type GetCategoryDetailQuery = z.infer<typeof getCategoryDetailQuerySchema>;
export type DiscoverCategoryBody = z.infer<typeof discoverCategoryBodySchema>;
