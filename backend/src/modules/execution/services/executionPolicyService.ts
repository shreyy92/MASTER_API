import type { PrismaClient } from "@prisma/client";

import { executionError } from "../errors/executionErrors";

export class ExecutionPolicyService {
  private readonly db: PrismaClient;

  constructor(db: PrismaClient) {
    this.db = db;
  }

  public async validateExecutionRequest(input: {
    catalogSlug: string;
    userId: string;
    projectId: string;
    allowPaidProvider: boolean;
  }) {
    const project = await this.db.project.findUnique({
      where: { id: input.projectId },
      select: { id: true, ownerId: true },
    });
    if (!project || project.ownerId !== input.userId) {
      throw executionError(
        403,
        "INSUFFICIENT_SCOPE",
        "API key project ownership verification failed"
      );
    }

    const entry = await this.db.apiCatalogEntry.findUnique({
      where: { slug: input.catalogSlug },
      include: {
        provider: true,
        category: true,
      },
    });

    if (!entry) {
      throw executionError(
        404,
        "CATALOG_ENTRY_NOT_FOUND",
        `Catalogue entry "${input.catalogSlug}" was not found`
      );
    }

    if (entry.status !== "ACTIVE" || entry.provider.status !== "ACTIVE") {
      throw executionError(
        403,
        "CATALOG_ENTRY_NOT_APPROVED",
        `Catalogue entry "${entry.slug}" is not active/approved for execution`
      );
    }

    if (
      entry.verificationStatus !== "VERIFIED" ||
      entry.provider.verificationStatus !== "VERIFIED"
    ) {
      throw executionError(
        403,
        "PROVIDER_NOT_VERIFIED",
        `Provider "${entry.provider.name}" verification status is "${entry.verificationStatus}" and cannot be executed`
      );
    }

    if (entry.accessType === "UNKNOWN") {
      throw executionError(
        403,
        "PROVIDER_NOT_VERIFIED",
        `Access classification for "${entry.name}" is UNKNOWN and cannot be executed without verification`
      );
    }

    if (entry.accessType === "PAID" && !input.allowPaidProvider) {
      throw executionError(
        403,
        "PAID_CONSENT_REQUIRED",
        `Executing paid catalogue entry "${entry.name}" requires explicit consent (consent.allowPaidProvider: true)`
      );
    }

    return entry;
  }
}
