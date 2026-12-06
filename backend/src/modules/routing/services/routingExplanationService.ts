import type { RoutingStrategy } from "../../../models";
import type {
  RoutingAlternativeSummary,
  RoutingCandidateEvaluation,
} from "../types/routingTypes";

export class RoutingExplanationService {
  public buildSelectionReason(
    selected: RoutingCandidateEvaluation,
    capability: string,
    strategy: RoutingStrategy,
    fallbackUsed: boolean,
    initialProviderSlug?: string
  ): string {
    const accessPhrase =
      selected.accessType === "PUBLIC_NO_KEY"
        ? "requires no API key"
        : selected.accessType === "FREE_TIER"
          ? "uses a documented free tier"
          : selected.accessType === "FREEMIUM"
            ? "is an eligible freemium provider"
            : "uses an explicitly consented paid provider";

    const healthPhrase =
      selected.health.healthState === "UNKNOWN"
        ? "with no prior failure history"
        : `with ${selected.health.healthState} health (${Math.round((selected.health.successRate ?? 1) * 100)}% success)`;

    if (fallbackUsed && initialProviderSlug) {
      return `${selected.providerName} succeeded via automatic fallback after ${initialProviderSlug} failed; supports ${capability}, ${accessPhrase}, and has a verified operation.`;
    }

    return `${selected.providerName} selected under ${strategy} strategy because it supports ${capability}, ${accessPhrase}, has a verified operation, and ranks highest (${selected.score.totalScore} pts) ${healthPhrase}.`;
  }

  public summarizeAlternatives(
    allEvaluations: RoutingCandidateEvaluation[],
    selectedCatalogSlug: string
  ): RoutingAlternativeSummary[] {
    return allEvaluations
      .filter((c) => c.catalogSlug !== selectedCatalogSlug)
      .sort((a, b) => {
        if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
        return b.score.totalScore - a.score.totalScore;
      })
      .map((c) => ({
        providerSlug: c.providerSlug,
        catalogSlug: c.catalogSlug,
        accessType: c.accessType,
        eligible: c.eligible,
        totalScore: c.eligible ? c.score.totalScore : null,
        healthState: c.health.healthState,
        costClassification: c.cost.costClassification,
        reason: c.eligible
          ? `Ranked lower (${c.score.totalScore} pts) than selected provider`
          : (c.excludedReason ?? "Ineligible under current policy"),
      }));
  }
}
