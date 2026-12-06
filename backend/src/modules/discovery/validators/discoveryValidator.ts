import { z } from "zod";

export const compareQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
  slugs: z.string().trim().max(300).optional(),
  limit: z.coerce.number().int().min(1).max(30).default(12),
});

export type CompareQueryInput = z.infer<typeof compareQuerySchema>;
