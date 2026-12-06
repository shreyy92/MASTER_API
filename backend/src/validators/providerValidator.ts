import { z } from "zod";

export const listProvidersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  categorySlug: z.string().trim().max(80).optional(),
  accessType: z.enum(["PUBLIC_NO_KEY", "FREE_TIER", "PAID"]).optional(),
  status: z.enum(["ACTIVE", "DEGRADED", "INACTIVE"]).optional(),
});

export type ListProvidersQuery = z.infer<typeof listProvidersQuerySchema>;
