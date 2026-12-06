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

export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
export type CategorySlugParam = z.infer<typeof slugParamSchema>;
