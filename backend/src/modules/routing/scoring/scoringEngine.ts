import type {
  CostClassification,
  ProviderAccessType,
  RoutingStrategy,
} from "../../../models";
import { ROUTING_STRATEGY_WEIGHTS } from "../strategies/routingWeights";
import type {
  ProviderCostEvaluation,
  ProviderHealthSnapshot,
  ProviderQuotaSnapshot,
  RoutingPreferencesInput,
  ScoreBreakdown,
} from "../types/routingTypes";

function baseAccessPoints(accessType: ProviderAccessType): number {
  switch (accessType) {
    case "PUBLIC_NO_KEY":
      return 45;
    case "FREE_TIER":
      return 34;
    case "FREEMIUM":
      return 24;
    case "PAID":
      return 8;
    case "UNKNOWN":
    default:
      return 0;
  }
}

function costAdjustmentPoints(costClass: CostClassification): number {
  switch (costClass) {
    case "NO_COST":
      return 10;
    case "WITHIN_FREE_QUOTA":
      return 7;
    case "APPROACHING_QUOTA":
      return 1;
    case "POTENTIAL_OVERAGE":
      return -8;
    case "PAID_REQUIRED":
      return -15;
    case "UNKNOWN":
    default:
      return -10;
  }
}

function computeReliabilityPoints(health: ProviderHealthSnapshot): number {
  if (health.healthState === "UNKNOWN" || health.successRate === null) {
    // Neutral uninflated baseline when no observations exist yet
    return 18;
  }
  const base = Math.round(health.successRate * 40);
  if (health.healthState === "HEALTHY") return base + 5;
  if (health.healthState === "DEGRADED") return Math.max(0, base - 10);
  return 0;
}

function computeLatencyPoints(
  health: ProviderHealthSnapshot,
  maxResponseTimeMs?: number | null
): number {
  if (health.averageLatencyMs === null) {
    // Neutral uninflated baseline when no latency measurements exist yet
    return 18;
  }
  const clamped = Math.min(Math.max(health.averageLatencyMs, 20), 6000);
  // Deterministic curve: 20ms -> ~40pts, 1000ms -> ~33pts, 5000ms -> ~6pts
  let pts = Math.round(40 - (clamped / 6000) * 35);
  if (maxResponseTimeMs && health.averageLatencyMs > maxResponseTimeMs) {
    pts = Math.max(0, pts - 18);
  }
  return pts;
}

function computeQuotaPoints(quota: ProviderQuotaSnapshot): number {
  if (quota.remainingEstimatedQuota === null) {
    return 10; // Unknown fixed cap -> neutral
  }
  if (quota.remainingEstimatedQuota <= 0) return 0;
  if (quota.utilizationRatio !== null) {
    if (quota.utilizationRatio < 0.5) return 22;
    if (quota.utilizationRatio < 0.8) return 14;
    return 5;
  }
  return 15;
}

export class ScoringEngine {
  public scoreCandidate(input: {
    strategy: RoutingStrategy;
    accessType: ProviderAccessType;
    verificationStatus: string;
    openApiUrl: string | null;
    documentationUrl: string | null;
    supportedRegions: string[];
    providerSlug: string;
    health: ProviderHealthSnapshot;
    quota: ProviderQuotaSnapshot;
    cost: ProviderCostEvaluation;
    preferences: RoutingPreferencesInput;
  }): ScoreBreakdown {
    const w = ROUTING_STRATEGY_WEIGHTS[input.strategy];

    const accessRaw =
      baseAccessPoints(input.accessType) +
      costAdjustmentPoints(input.cost.costClassification);
    const reliabilityRaw = computeReliabilityPoints(input.health);
    const latencyRaw = computeLatencyPoints(
      input.health,
      input.preferences.maxResponseTimeMs
    );
    const quotaRaw = computeQuotaPoints(input.quota);
    const verificationRaw =
      (input.verificationStatus === "VERIFIED" ? 16 : 0) +
      (input.openApiUrl ? 6 : 0) +
      (input.documentationUrl ? 4 : 0);

    let prefRaw = 0;
    if (
      input.preferences.preferredProviderSlug &&
      input.preferences.preferredProviderSlug === input.providerSlug
    ) {
      prefRaw += 30;
    }
    if (input.preferences.preferredRegion) {
      const target = input.preferences.preferredRegion.toLowerCase();
      const regionMatch = input.supportedRegions.some(
        (r) => r.toLowerCase() === target || r.toLowerCase() === "global"
      );
      prefRaw += regionMatch ? 12 : -6;
    }

    const accessAndCostScore = Math.round(accessRaw * w.accessAndCostWeight);
    const reliabilityScore = Math.round(reliabilityRaw * w.reliabilityWeight);
    const latencyScore = Math.round(latencyRaw * w.latencyWeight);
    const quotaScore = Math.round(quotaRaw * w.quotaWeight);
    const verificationAndDocsScore = Math.round(
      verificationRaw * w.verificationWeight
    );
    const preferenceAndRegionScore = Math.round(prefRaw * w.preferenceWeight);

    return {
      accessAndCostScore,
      reliabilityScore,
      latencyScore,
      quotaScore,
      verificationAndDocsScore,
      preferenceAndRegionScore,
      totalScore:
        accessAndCostScore +
        reliabilityScore +
        latencyScore +
        quotaScore +
        verificationAndDocsScore +
        preferenceAndRegionScore,
    };
  }
}
