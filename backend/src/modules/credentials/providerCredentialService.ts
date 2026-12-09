import type { PrismaClient } from "@prisma/client";

import { prisma as defaultPrisma } from "../../config/database";
import { ApiError } from "../../utils/ApiError";
import { getProviderCredentialGuide } from "../discovery/services/providerCredentialGuides";
import {
  decryptProviderSecret,
  encryptProviderSecret,
} from "./credentialCrypto";

export interface ProviderCredentialDto {
  id: string;
  projectId: string;
  projectName: string;
  providerId: string;
  providerSlug: string;
  providerName: string;
  label: string;
  credentialType: string;
  maskedHint: string;
  lastRotatedAt: string;
  updatedAt: string;
  officialSignupUrl: string | null;
  keyAcquisitionInstructions: string | null;
}

export function createProviderCredentialService(
  db: PrismaClient = defaultPrisma
) {
  async function assertOwnedProject(userId: string, projectId: string) {
    const project = await db.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, ownerId: true },
    });
    if (!project) {
      throw new ApiError(404, "PROJECT_NOT_FOUND", "Project was not found");
    }
    if (project.ownerId !== userId) {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "You do not have access to this project"
      );
    }
    return project;
  }

  return {
    async listProjectCredentials(
      userId: string,
      projectId?: string
    ): Promise<ProviderCredentialDto[]> {
      if (projectId) {
        await assertOwnedProject(userId, projectId);
      }

      const rows = await db.providerCredential.findMany({
        where: {
          userId,
          ...(projectId ? { projectId } : {}),
        },
        orderBy: [{ updatedAt: "desc" }],
        include: {
          project: { select: { name: true } },
          provider: { select: { name: true, slug: true, websiteUrl: true, documentationUrl: true } },
        },
      });

      return rows.map((row) => {
        const guide = getProviderCredentialGuide(row.providerSlug);
        return {
          id: row.id,
          projectId: row.projectId,
          projectName: row.project.name,
          providerId: row.providerId,
          providerSlug: row.providerSlug,
          providerName: row.provider.name,
          label: row.label,
          credentialType: row.credentialType,
          maskedHint: row.maskedHint,
          lastRotatedAt: row.lastRotatedAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
          officialSignupUrl:
            guide?.officialSignupUrl ?? row.provider.documentationUrl ?? null,
          keyAcquisitionInstructions: guide?.keyAcquisitionInstructions ?? null,
        };
      });
    },

    async listProviderSetupOverview(userId: string, projectId: string) {
      await assertOwnedProject(userId, projectId);
      const [providers, projectCreds] = await Promise.all([
        db.apiProvider.findMany({
          where: { status: "ACTIVE" },
          orderBy: [{ accessType: "asc" }, { name: "asc" }],
        }),
        db.providerCredential.findMany({
          where: { userId, projectId },
        }),
      ]);

      const credByProviderId = new Map(projectCreds.map((c) => [c.providerId, c]));

      return providers.map((p) => {
        const guide = getProviderCredentialGuide(p.slug);
        const existing = credByProviderId.get(p.id);
        return {
          providerId: p.id,
          providerSlug: p.slug,
          providerName: p.name,
          accessType: p.accessType,
          authenticationType: p.authenticationType,
          credentialRequired:
            p.authenticationType !== "NONE" &&
            p.authenticationType !== "UNKNOWN",
          configuredInProject: Boolean(existing),
          credentialId: existing?.id ?? null,
          maskedHint: existing?.maskedHint ?? null,
          label: existing?.label ?? null,
          lastRotatedAt: existing?.lastRotatedAt.toISOString() ?? null,
          officialSignupUrl:
            guide?.officialSignupUrl ?? p.documentationUrl ?? p.websiteUrl ?? null,
          documentationUrl: p.documentationUrl ?? null,
          keyAcquisitionInstructions:
            guide?.keyAcquisitionInstructions ??
            (p.authenticationType === "NONE"
              ? "No API key required."
              : "Register on the provider's official portal to obtain credentials."),
        };
      });
    },

    async upsertProjectCredential(
      userId: string,
      input: {
        projectId: string;
        providerSlug: string;
        label?: string;
        secret: string;
      }
    ): Promise<ProviderCredentialDto> {
      const project = await assertOwnedProject(userId, input.projectId);
      const provider = await db.apiProvider.findUnique({
        where: { slug: input.providerSlug },
      });
      if (!provider || provider.status !== "ACTIVE") {
        throw new ApiError(
          404,
          "PROVIDER_NOT_FOUND",
          `Active provider "${input.providerSlug}" was not found`
        );
      }

      if (provider.authenticationType === "NONE") {
        throw new ApiError(
          400,
          "CREDENTIAL_NOT_REQUIRED",
          `Provider "${provider.name}" does not use API credentials.`
        );
      }

      const encrypted = encryptProviderSecret(input.secret);
      const now = new Date();
      const label = input.label?.trim() || `${provider.name} Key`;
      const credentialType = provider.authenticationType;

      const saved = await db.providerCredential.upsert({
        where: {
          projectId_providerId: {
            projectId: project.id,
            providerId: provider.id,
          },
        },
        update: {
          label,
          credentialType,
          encryptedSecret: encrypted.encryptedSecret,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          maskedHint: encrypted.maskedHint,
          lastRotatedAt: now,
        },
        create: {
          userId,
          projectId: project.id,
          providerId: provider.id,
          providerSlug: provider.slug,
          label,
          credentialType,
          encryptedSecret: encrypted.encryptedSecret,
          iv: encrypted.iv,
          authTag: encrypted.authTag,
          maskedHint: encrypted.maskedHint,
          lastRotatedAt: now,
        },
      });

      const guide = getProviderCredentialGuide(provider.slug);
      return {
        id: saved.id,
        projectId: project.id,
        projectName: project.name,
        providerId: provider.id,
        providerSlug: provider.slug,
        providerName: provider.name,
        label: saved.label,
        credentialType: saved.credentialType,
        maskedHint: saved.maskedHint,
        lastRotatedAt: saved.lastRotatedAt.toISOString(),
        updatedAt: saved.updatedAt.toISOString(),
        officialSignupUrl:
          guide?.officialSignupUrl ?? provider.documentationUrl ?? null,
        keyAcquisitionInstructions: guide?.keyAcquisitionInstructions ?? null,
      };
    },

    async deleteProjectCredential(
      userId: string,
      credentialId: string
    ): Promise<{ deleted: true; id: string }> {
      const existing = await db.providerCredential.findUnique({
        where: { id: credentialId },
      });
      if (!existing) {
        throw new ApiError(
          404,
          "CREDENTIAL_NOT_FOUND",
          "Provider credential was not found"
        );
      }
      if (existing.userId !== userId) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "You do not have permission to delete this provider credential"
        );
      }

      await db.providerCredential.delete({ where: { id: credentialId } });
      return { deleted: true, id: credentialId };
    },

    async revealProjectCredential(
      userId: string,
      credentialId: string
    ): Promise<{ id: string; projectId: string; providerSlug: string; secret: string }> {
      const existing = await db.providerCredential.findUnique({
        where: { id: credentialId },
      });
      if (!existing) {
        throw new ApiError(
          404,
          "CREDENTIAL_NOT_FOUND",
          "Provider credential was not found"
        );
      }
      if (existing.userId !== userId) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "You do not have permission to access this provider credential"
        );
      }

      const secret = decryptProviderSecret({
        encryptedSecret: existing.encryptedSecret,
        iv: existing.iv,
        authTag: existing.authTag,
      });

      return {
        id: existing.id,
        projectId: existing.projectId,
        providerSlug: existing.providerSlug,
        secret,
      };
    },

    async resolveProjectCredentialSlugs(projectId: string): Promise<Set<string>> {
      if (typeof db.providerCredential?.findMany !== "function") {
        return new Set();
      }
      const rows = await db.providerCredential.findMany({
        where: { projectId },
        select: { providerSlug: true },
      });
      return new Set(rows.map((r) => r.providerSlug));
    },

    async resolveDecryptedSecretForProject(
      projectId: string,
      providerSlug: string
    ): Promise<string | null> {
      if (typeof db.providerCredential?.findMany !== "function") {
        return null;
      }
      const rows = await db.providerCredential.findMany({
        where: { projectId, providerSlug },
        take: 1,
      });
      const row = rows[0];
      if (!row) return null;

      return decryptProviderSecret({
        encryptedSecret: row.encryptedSecret,
        iv: row.iv,
        authTag: row.authTag,
      });
    },
  };
}
