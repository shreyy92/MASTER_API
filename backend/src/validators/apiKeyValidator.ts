import { z } from "zod";

export const ALLOWED_API_KEY_SCOPES = [
  "api:read",
  "api:execute",
  "api:route",
  "usage:read",
] as const;

export type ApiKeyScope = (typeof ALLOWED_API_KEY_SCOPES)[number];

export const keyIdParamSchema = z.object({
  id: z.string().trim().min(1, "API key ID is required").max(64),
});

export const listKeysQuerySchema = z.object({
  projectId: z.string().trim().min(1).max(64).optional(),
  status: z.enum(["ACTIVE", "REVOKED", "EXPIRED"]).optional(),
});

export const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Key name must be at least 2 characters")
    .max(80, "Key name must not exceed 80 characters"),
  projectId: z.string().trim().min(1, "Project ID is required").max(64),
  scopes: z
    .array(z.enum(ALLOWED_API_KEY_SCOPES))
    .min(1, "At least one scope is required")
    .max(ALLOWED_API_KEY_SCOPES.length)
    .transform((items) => Array.from(new Set(items))),
  expiresAt: z
    .string()
    .datetime({ message: "expiresAt must be a valid ISO-8601 datetime" })
    .refine(
      (value) => new Date(value).getTime() > Date.now(),
      "Expiration date must be in the future"
    )
    .nullable()
    .optional(),
});

export const updateApiKeySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Key name must be at least 2 characters")
      .max(80, "Key name must not exceed 80 characters")
      .optional(),
    scopes: z
      .array(z.enum(ALLOWED_API_KEY_SCOPES))
      .min(1, "At least one scope is required")
      .max(ALLOWED_API_KEY_SCOPES.length)
      .transform((items) => Array.from(new Set(items)))
      .optional(),
  })
  .refine((data) => data.name !== undefined || data.scopes !== undefined, {
    message: "At least one field (name or scopes) must be provided",
  });

export const rotateApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  expiresAt: z
    .string()
    .datetime({ message: "expiresAt must be a valid ISO-8601 datetime" })
    .refine(
      (value) => new Date(value).getTime() > Date.now(),
      "Expiration date must be in the future"
    )
    .nullable()
    .optional(),
});

export type ListKeysQuery = z.infer<typeof listKeysQuerySchema>;
export type CreateApiKeyInput = z.infer<typeof createApiKeySchema>;
export type UpdateApiKeyInput = z.infer<typeof updateApiKeySchema>;
export type RotateApiKeyInput = z.infer<typeof rotateApiKeySchema>;
export type KeyIdParam = z.infer<typeof keyIdParamSchema>;
