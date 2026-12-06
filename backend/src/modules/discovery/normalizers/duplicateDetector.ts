import type { PrismaClient } from "@prisma/client";

import type {
  DuplicateMatchResult,
  NormalizedCandidateData,
} from "../types/discoveryTypes";
import { canonicalizeUrl, extractDomain } from "./candidateNormalizer";

function tokenizeName(value: string): Set<string> {
  const ignore = new Set(["api", "the", "for", "and", "of", "service", "rest"]);
  return new Set(
    value
      .toLowerCase()
      .replace(/\bv\d+(\.\d+)?\b/g, "")
      .split(/[^a-z0-9]+/)
      .filter((tok) => tok.length > 1 && !ignore.has(tok))
  );
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const tok of a) {
    if (b.has(tok)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function extractVersionToken(nameOrUrl: string | null | undefined): string | null {
  if (!nameOrUrl) return null;
  const m = /\b(v\d+(?:\.\d+)?)\b/i.exec(nameOrUrl);
  return m?.[1]?.toLowerCase() ?? null;
}

export function createDuplicateDetector(db: PrismaClient) {
  return {
    async detectDuplicate(
      candidate: NormalizedCandidateData
    ): Promise<DuplicateMatchResult> {
      const [existingCatalog, existingCandidates] = await Promise.all([
        db.apiCatalogEntry.findMany({
          select: {
            id: true,
            slug: true,
            name: true,
            baseUrl: true,
            documentationUrl: true,
            openApiUrl: true,
            provider: {
              select: { name: true, slug: true, baseUrl: true, websiteUrl: true },
            },
          },
        }),
        db.discoveredCandidate.findMany({
          where: {
            reviewStatus: {
              notIn: ["REJECTED", "DUPLICATE"],
            },
          },
          select: {
            id: true,
            apiSlug: true,
            apiName: true,
            providerName: true,
            providerDomain: true,
            baseUrl: true,
            documentationUrl: true,
            openApiUrl: true,
          },
        }),
      ]);

      const candDoc = canonicalizeUrl(candidate.documentationUrl);
      const candOpenApi = canonicalizeUrl(candidate.openApiUrl);
      const candBase = canonicalizeUrl(candidate.baseUrl);
      const candTokens = tokenizeName(candidate.apiName);
      const candVer = extractVersionToken(`${candidate.apiName} ${candidate.baseUrl}`);

      // 1. Check against published catalogue entries first
      for (const item of existingCatalog) {
        const itemDoc = canonicalizeUrl(item.documentationUrl);
        const itemOpenApi = canonicalizeUrl(item.openApiUrl);
        const itemBase = canonicalizeUrl(item.baseUrl);
        const itemDomain = extractDomain(item.provider.websiteUrl ?? item.baseUrl);

        if (
          item.slug === candidate.apiSlug ||
          (candOpenApi && itemOpenApi && candOpenApi === itemOpenApi) ||
          (candDoc && itemDoc && candDoc === itemDoc) ||
          (candBase && itemBase && candBase === itemBase)
        ) {
          return {
            isDuplicate: true,
            matchKind: "EXACT_DUPLICATE",
            duplicateOfCatalogId: item.id,
            duplicateOfCandidateId: null,
            reason: `Matches existing catalogue entry "${item.name}" (${item.slug}) on canonical URL or slug`,
            score: 1.0,
          };
        }

        if (itemDomain === candidate.providerDomain) {
          const itemVer = extractVersionToken(`${item.name} ${item.baseUrl}`);
          const sim = jaccardSimilarity(candTokens, tokenizeName(item.name));
          if (candVer && itemVer && candVer !== itemVer && sim >= 0.5) {
            return {
              isDuplicate: true,
              matchKind: "VERSION_VARIANT",
              duplicateOfCatalogId: item.id,
              duplicateOfCandidateId: null,
              reason: `Different version (${candVer} vs ${itemVer}) of catalogued API "${item.name}"`,
              score: 0.8,
            };
          }
          if (sim >= 0.75) {
            return {
              isDuplicate: true,
              matchKind: "LIKELY_DUPLICATE",
              duplicateOfCatalogId: item.id,
              duplicateOfCandidateId: null,
              reason: `Same domain "${itemDomain}" and high API name overlap with "${item.name}"`,
              score: sim,
            };
          }
          return {
            isDuplicate: false,
            matchKind: "SAME_PROVIDER_RELATED",
            duplicateOfCatalogId: item.id,
            duplicateOfCandidateId: null,
            reason: `Related API on same provider domain "${itemDomain}" as "${item.name}"`,
            score: 0.45,
          };
        }
      }

      // 2. Check against already discovered candidates
      for (const prev of existingCandidates) {
        const prevDoc = canonicalizeUrl(prev.documentationUrl);
        const prevOpenApi = canonicalizeUrl(prev.openApiUrl);
        const prevBase = canonicalizeUrl(prev.baseUrl);

        if (
          prev.apiSlug === candidate.apiSlug ||
          (candOpenApi && prevOpenApi && candOpenApi === prevOpenApi) ||
          (candDoc && prevDoc && candDoc === prevDoc) ||
          (candBase && prevBase && candBase === prevBase)
        ) {
          return {
            isDuplicate: true,
            matchKind: "EXACT_DUPLICATE",
            duplicateOfCatalogId: null,
            duplicateOfCandidateId: prev.id,
            reason: `Matches existing discovered candidate "${prev.apiName}"`,
            score: 1.0,
          };
        }

        if (prev.providerDomain === candidate.providerDomain) {
          const prevVer = extractVersionToken(`${prev.apiName} ${prev.baseUrl}`);
          const sim = jaccardSimilarity(candTokens, tokenizeName(prev.apiName));
          if (candVer && prevVer && candVer !== prevVer && sim >= 0.5) {
            return {
              isDuplicate: true,
              matchKind: "VERSION_VARIANT",
              duplicateOfCatalogId: null,
              duplicateOfCandidateId: prev.id,
              reason: `Version variant (${candVer} vs ${prevVer}) of candidate "${prev.apiName}"`,
              score: 0.8,
            };
          }
          if (sim >= 0.75) {
            return {
              isDuplicate: true,
              matchKind: "LIKELY_DUPLICATE",
              duplicateOfCatalogId: null,
              duplicateOfCandidateId: prev.id,
              reason: `Likely duplicate of candidate "${prev.apiName}" on domain "${prev.providerDomain}"`,
              score: sim,
            };
          }
        }
      }

      return {
        isDuplicate: false,
        matchKind: null,
        duplicateOfCatalogId: null,
        duplicateOfCandidateId: null,
        reason: null,
        score: 0,
      };
    },
  };
}
