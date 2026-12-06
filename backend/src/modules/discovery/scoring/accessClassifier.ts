import type { DiscoverySourceType, ProviderAccessType } from "../../../models";
import type {
  ClassificationEvidenceSignal,
  ClassificationResult,
} from "../types/discoveryTypes";

const OFFICIAL_SOURCES = new Set<DiscoverySourceType>([
  "OFFICIAL_DOCUMENTATION",
  "CURATED_DATASET",
]);

function sourcePriority(sourceType: DiscoverySourceType): number {
  if (sourceType === "OFFICIAL_DOCUMENTATION") return 3;
  if (sourceType === "CURATED_DATASET") return 2;
  return 1; // API_REGISTRY, OPENAPI_DIRECTORY, GITHUB_REPOSITORY, MANUAL_SUBMISSION
}

export function classifyAccessModel(
  signals: ClassificationEvidenceSignal[]
): ClassificationResult {
  if (signals.length === 0) {
    return {
      accessType: "UNKNOWN",
      confidence: 0,
      evidenceSource: null,
      sourceType: null,
      rationale: "Insufficient documentation evidence to determine access model",
    };
  }

  const ordered = [...signals].sort(
    (a, b) => sourcePriority(b.sourceType) - sourcePriority(a.sourceType)
  );
  const authoritative = ordered.filter((s) => OFFICIAL_SOURCES.has(s.sourceType));

  // Rule: Never classify as PUBLIC_NO_KEY or FREE_TIER solely from third-party directories
  if (authoritative.length === 0) {
    const paidSignal = ordered.find((s) => s.paidRequired && !s.hasFreeAllowance);
    if (paidSignal) {
      return {
        accessType: "PAID",
        confidence: 0.45,
        evidenceSource: paidSignal.sourceUrl,
        sourceType: paidSignal.sourceType,
        rationale:
          "Directory metadata indicates commercial paid requirement; requires official verification",
      };
    }

    return {
      accessType: "UNKNOWN",
      confidence: 0.25,
      evidenceSource: ordered[0]!.sourceUrl,
      sourceType: ordered[0]!.sourceType,
      rationale:
        "Only third-party directory hints available; official provider documentation is required before classifying free/no-key access",
    };
  }

  // Evaluate authoritative official documentation signals
  const inferredTypes = new Set<ProviderAccessType>();
  for (const sig of authoritative) {
    const confirmedNoAuth =
      sig.authenticationType === "NONE" &&
      sig.requiresKey !== true &&
      sig.requiresRegistration !== true;

    if (confirmedNoAuth && !sig.paidRequired && !sig.hasPaidTier) {
      inferredTypes.add("PUBLIC_NO_KEY");
    } else if (sig.hasFreeAllowance && (sig.hasPaidTier || sig.paidRequired)) {
      inferredTypes.add("FREEMIUM");
    } else if (sig.hasFreeAllowance && !sig.paidRequired) {
      inferredTypes.add("FREE_TIER");
    } else if (sig.paidRequired && !sig.hasFreeAllowance) {
      inferredTypes.add("PAID");
    }
  }

  // Handle conflicting official evidence safely
  if (inferredTypes.size > 1) {
    // Mixed PUBLIC_NO_KEY + PAID or FREE_TIER + PAID -> FREEMIUM only if both free & paid exist, otherwise UNKNOWN
    if (
      (inferredTypes.has("FREE_TIER") || inferredTypes.has("PUBLIC_NO_KEY")) &&
      inferredTypes.has("PAID")
    ) {
      return {
        accessType: "FREEMIUM",
        confidence: 0.65,
        evidenceSource: authoritative[0]!.sourceUrl,
        sourceType: authoritative[0]!.sourceType,
        rationale:
          "Official evidence indicates both a free usage option and paid plans (FREEMIUM)",
      };
    }

    return {
      accessType: "UNKNOWN",
      confidence: 0.35,
      evidenceSource: authoritative[0]!.sourceUrl,
      sourceType: authoritative[0]!.sourceType,
      rationale:
        "Conflicting official evidence signals; marked UNKNOWN for manual verification",
    };
  }

  const resolved = [...inferredTypes][0] ?? "UNKNOWN";
  const primary = authoritative[0]!;

  if (resolved === "PUBLIC_NO_KEY") {
    return {
      accessType: "PUBLIC_NO_KEY",
      confidence: 0.92,
      evidenceSource: primary.sourceUrl,
      sourceType: primary.sourceType,
      rationale:
        "Official documentation confirms requests require no API key or account registration",
    };
  }
  if (resolved === "FREE_TIER") {
    return {
      accessType: "FREE_TIER",
      confidence: 0.88,
      evidenceSource: primary.sourceUrl,
      sourceType: primary.sourceType,
      rationale:
        "Official documentation confirms authentication with a documented free allowance",
    };
  }
  if (resolved === "FREEMIUM") {
    return {
      accessType: "FREEMIUM",
      confidence: 0.88,
      evidenceSource: primary.sourceUrl,
      sourceType: primary.sourceType,
      rationale:
        "Official documentation confirms a documented free allowance alongside paid plans",
    };
  }
  if (resolved === "PAID") {
    return {
      accessType: "PAID",
      confidence: 0.9,
      evidenceSource: primary.sourceUrl,
      sourceType: primary.sourceType,
      rationale:
        "Official documentation indicates paid billing or subscription is required",
    };
  }

  return {
    accessType: "UNKNOWN",
    confidence: 0.3,
    evidenceSource: primary.sourceUrl,
    sourceType: primary.sourceType,
    rationale:
      "Official documentation lacks explicit key/pricing signals; classified UNKNOWN rather than assuming free",
  };
}
