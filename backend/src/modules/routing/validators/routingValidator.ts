import { z } from "zod";

export const routeRequestBodySchema = z
  .object({
    capability: z.string().trim().min(1, "Capability is required").max(80),
    parameters: z.record(z.unknown()).default({}),
    headers: z.record(z.string()).default({}),
    preferences: z
      .object({
        accessPriority: z
          .enum([
            "LOWEST_COST",
            "HIGHEST_RELIABILITY",
            "LOWEST_LATENCY",
            "BALANCED",
            "USER_PREFERRED",
          ])
          .default("LOWEST_COST"),
        maxResponseTimeMs: z.coerce
          .number()
          .int()
          .min(100)
          .max(30000)
          .nullable()
          .optional(),
        preferredRegion: z.string().trim().max(40).nullable().optional(),
        preferredProviderSlug: z.string().trim().max(80).nullable().optional(),
        providerAllowlist: z
          .array(z.string().trim().min(1).max(80))
          .max(20)
          .default([]),
        providerDenylist: z
          .array(z.string().trim().min(1).max(80))
          .max(20)
          .default([]),
      })
      .strict()
      .default({
        accessPriority: "LOWEST_COST",
        providerAllowlist: [],
        providerDenylist: [],
      }),
    consent: z
      .object({
        allowPaidProvider: z.boolean().default(false),
        allowPotentialOverage: z.boolean().default(false),
      })
      .strict()
      .default({
        allowPaidProvider: false,
        allowPotentialOverage: false,
      }),
    fallback: z
      .object({
        enabled: z.boolean().default(true),
        maxAttempts: z.coerce.number().int().min(1).max(5).default(3),
      })
      .strict()
      .default({
        enabled: true,
        maxAttempts: 3,
      }),
    includeRaw: z.boolean().optional(),
  })
  .strict();

export const routingUsageQuerySchema = z.object({
  projectId: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type RouteRequestBody = z.infer<typeof routeRequestBodySchema>;
export type RoutingUsageQuery = z.infer<typeof routingUsageQuerySchema>;
