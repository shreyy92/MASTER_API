import { z } from "zod";

export const listCredentialsQuerySchema = z.object({
  projectId: z.string().trim().min(1).max(80).optional(),
});

export const setupOverviewQuerySchema = z.object({
  projectId: z.string().trim().min(1, "projectId is required").max(80),
});

export const upsertCredentialSchema = z
  .object({
    projectId: z.string().trim().min(1, "projectId is required").max(80),
    providerSlug: z
      .string()
      .trim()
      .min(1, "providerSlug is required")
      .max(80)
      .regex(/^[a-z0-9-]+$/, "Invalid providerSlug"),
    label: z.string().trim().min(1).max(80).optional(),
    secret: z
      .string()
      .min(4, "Provider credential must be at least 4 characters")
      .max(2048, "Provider credential exceeds maximum length"),
  })
  .strict();

export const credentialIdParamSchema = z.object({
  id: z.string().trim().min(1).max(80),
});

export type ListCredentialsQuery = z.infer<typeof listCredentialsQuerySchema>;
export type SetupOverviewQuery = z.infer<typeof setupOverviewQuerySchema>;
export type UpsertCredentialInput = z.infer<typeof upsertCredentialSchema>;
export type CredentialIdParam = z.infer<typeof credentialIdParamSchema>;
