import type {
  CatalogVerificationStatus,
  PrismaClient,
} from "@prisma/client";

import { prisma as defaultPrisma } from "../../../config/database";
import { ApiError } from "../../../utils/ApiError";
import type {
  CandidateReviewDecisionResult,
  SafeFetchOptions,
} from "../types/discoveryTypes";
import { createVerificationEngine } from "../verifiers/verificationEngine";

export function createCandidateReviewService(db: PrismaClient = defaultPrisma) {
  const verificationEngine = createVerificationEngine(db);

  return {
    async listCandidates(options: {
      reviewStatus?: "PENDING" | "NEEDS_REVIEW" | "APPROVED" | "REJECTED" | "DUPLICATE";
      limit?: number;
    } = {}) {
      return db.discoveredCandidate.findMany({
        where: options.reviewStatus ? { reviewStatus: options.reviewStatus } : {},
        orderBy: [{ discoveredAt: "desc" }],
        take: options.limit ?? 50,
        include: {
          source: { select: { name: true, slug: true, sourceType: true } },
        },
      });
    },

    async inspectCandidate(candidateId: string) {
      const candidate = await db.discoveredCandidate.findUnique({
        where: { id: candidateId },
        include: {
          source: true,
          discoveryRun: true,
          evidence: true,
          verificationChecks: true,
        },
      });
      if (!candidate) {
        throw new ApiError(
          404,
          "CANDIDATE_NOT_FOUND",
          `Discovered candidate "${candidateId}" was not found`
        );
      }
      return candidate;
    },

    async reverifyCandidate(
      candidateId: string,
      safeFetchOptions?: SafeFetchOptions
    ) {
      await this.inspectCandidate(candidateId);
      return verificationEngine.verifyCandidate(candidateId, { safeFetchOptions });
    },

    async rejectCandidate(
      candidateId: string,
      reviewer: string,
      reason?: string
    ): Promise<CandidateReviewDecisionResult> {
      const candidate = await this.inspectCandidate(candidateId);
      const updated = await db.discoveredCandidate.update({
        where: { id: candidate.id },
        data: {
          reviewStatus: "REJECTED",
          reviewNotes: reason ?? candidate.reviewNotes ?? "Rejected during internal review",
          reviewedBy: reviewer,
          reviewedAt: new Date(),
        },
      });

      return {
        candidateId: updated.id,
        reviewStatus: updated.reviewStatus,
        verificationStatus: updated.verificationStatus,
      };
    },

    async markCandidateDuplicate(
      candidateId: string,
      reviewer: string,
      target: {
        duplicateOfCandidateId?: string;
        duplicateOfCatalogId?: string;
        reason?: string;
      }
    ): Promise<CandidateReviewDecisionResult> {
      const candidate = await this.inspectCandidate(candidateId);
      const updated = await db.discoveredCandidate.update({
        where: { id: candidate.id },
        data: {
          reviewStatus: "DUPLICATE",
          duplicateOfCandidateId: target.duplicateOfCandidateId ?? null,
          duplicateOfCatalogId: target.duplicateOfCatalogId ?? null,
          duplicateKind: "REVIEW_MARKED_DUPLICATE",
          reviewNotes: target.reason ?? "Confirmed duplicate during internal review",
          reviewedBy: reviewer,
          reviewedAt: new Date(),
        },
      });

      return {
        candidateId: updated.id,
        reviewStatus: updated.reviewStatus,
        verificationStatus: updated.verificationStatus,
      };
    },

    async approveAndPublishCandidate(
      candidateId: string,
      reviewer: string,
      notes?: string
    ): Promise<CandidateReviewDecisionResult> {
      const candidate = await this.inspectCandidate(candidateId);

      if (candidate.reviewStatus === "REJECTED") {
        throw new ApiError(
          409,
          "CANDIDATE_REJECTED",
          "Cannot approve and publish a rejected candidate"
        );
      }
      if (candidate.reviewStatus === "DUPLICATE") {
        throw new ApiError(
          409,
          "CANDIDATE_DUPLICATE",
          "Cannot publish a candidate marked as DUPLICATE"
        );
      }
      if (
        candidate.verificationStatus !== "VERIFIED" &&
        candidate.verificationStatus !== "PARTIALLY_VERIFIED"
      ) {
        throw new ApiError(
          409,
          "CANDIDATE_NOT_VERIFIED",
          `Candidate verification status is "${candidate.verificationStatus}". Only VERIFIED or PARTIALLY_VERIFIED candidates may be published.`
        );
      }
      if (candidate.publishedCatalogEntryId) {
        throw new ApiError(
          409,
          "CANDIDATE_ALREADY_PUBLISHED",
          `Candidate "${candidate.id}" has already been published as "${candidate.publishedCatalogEntryId}"`
        );
      }

      // Prevent silently overwriting or duplicating an existing catalogue entry
      const existingEntry = await db.apiCatalogEntry.findUnique({
        where: { slug: candidate.apiSlug },
      });
      if (existingEntry) {
        throw new ApiError(
          409,
          "CATALOG_ENTRY_ALREADY_EXISTS",
          `Catalogue entry with slug "${candidate.apiSlug}" already exists`
        );
      }

      const now = new Date();
      const catalogVerificationStatus: CatalogVerificationStatus =
        candidate.verificationStatus === "VERIFIED"
          ? "VERIFIED"
          : "PARTIALLY_VERIFIED";

      return db.$transaction(async (tx) => {
        // Atomically claim candidate row inside transaction so concurrent approvals cannot race
        const claimed = await tx.discoveredCandidate.updateMany({
          where: {
            id: candidate.id,
            publishedCatalogEntryId: null,
            reviewStatus: {
              notIn: ["APPROVED", "REJECTED", "DUPLICATE"],
            },
          },
          data: {
            reviewStatus: "APPROVED",
            reviewNotes: notes ?? "Verified and approved for catalogue publication",
            reviewedBy: reviewer,
            reviewedAt: now,
          },
        });

        if (claimed.count !== 1) {
          throw new ApiError(
            409,
            "CANDIDATE_ALREADY_PUBLISHED",
            `Candidate "${candidate.id}" is already approved or closed for publication`
          );
        }

        // Resolve or create category safely (fallback to developer-tools if suggested slug missing)
        let category = await tx.apiCategory.findUnique({
          where: { slug: candidate.categorySuggestion },
        });
        if (!category) {
          category = await tx.apiCategory.upsert({
            where: { slug: "developer-tools" },
            update: {},
            create: {
              name: "Developer Tools",
              slug: "developer-tools",
              description: "Developer utilities, specifications, and platform tools.",
              icon: "wrench",
              displayOrder: 8,
              status: "ACTIVE",
            },
          });
        }

        // Link existing provider by slug or create a new provider record safely
        const provider = await tx.apiProvider.upsert({
          where: { slug: candidate.providerSlug },
          update: {},
          create: {
            name: candidate.providerName,
            slug: candidate.providerSlug,
            description: candidate.description,
            websiteUrl: candidate.websiteUrl,
            baseUrl: candidate.baseUrl,
            documentationUrl: candidate.documentationUrl,
            accessType: candidate.accessType,
            authenticationType: candidate.authenticationType,
            status: "ACTIVE",
            supportedRegions: candidate.supportedRegions,
            termsUrl: candidate.termsUrl,
            privacyUrl: candidate.privacyUrl,
            verificationStatus: catalogVerificationStatus,
            sourceUrl: candidate.source.baseUrl,
            lastVerifiedAt: candidate.lastVerifiedAt ?? now,
          },
        });

        await tx.providerCategory.upsert({
          where: {
            providerId_categoryId: {
              providerId: provider.id,
              categoryId: category.id,
            },
          },
          update: {},
          create: {
            providerId: provider.id,
            categoryId: category.id,
          },
        });

        const published = await tx.apiCatalogEntry.create({
          data: {
            name: candidate.apiName,
            slug: candidate.apiSlug,
            description: candidate.description,
            providerId: provider.id,
            categoryId: category.id,
            baseUrl: candidate.baseUrl,
            documentationUrl: candidate.documentationUrl,
            accessType: candidate.accessType,
            authenticationType: candidate.authenticationType,
            status: "ACTIVE",
            rateLimit: candidate.rateLimit,
            freeTierLimit: candidate.freeTierLimit,
            pricingDescription: candidate.pricingDescription,
            supportedRegions: candidate.supportedRegions,
            tags: candidate.tags,
            capabilities: candidate.capabilities,
            outputFormats: ["JSON"],
            supportedOperations: [],
            usageRestrictions: candidate.commercialUseNotes,
            termsUrl: candidate.termsUrl,
            privacyUrl: candidate.privacyUrl,
            verificationStatus: catalogVerificationStatus,
            openApiUrl: candidate.openApiUrl,
            sourceUrl: candidate.documentationUrl ?? candidate.source.baseUrl,
            discoveryCandidateId: candidate.id,
            lastVerifiedAt: candidate.lastVerifiedAt ?? now,
          },
        });

        const approved = await tx.discoveredCandidate.update({
          where: { id: candidate.id },
          data: {
            reviewStatus: "APPROVED",
            publishedCatalogEntryId: published.id,
            reviewNotes: notes ?? "Verified and approved for catalogue publication",
            reviewedBy: reviewer,
            reviewedAt: now,
          },
        });

        return {
          candidateId: approved.id,
          reviewStatus: approved.reviewStatus,
          verificationStatus: approved.verificationStatus,
          publishedCatalogEntryId: published.id,
        };
      });
    },
  };
}
