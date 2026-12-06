import type { RoutingStrategy } from "../../../models";

export interface StrategyWeights {
  accessAndCostWeight: number;
  reliabilityWeight: number;
  latencyWeight: number;
  quotaWeight: number;
  verificationWeight: number;
  preferenceWeight: number;
}

/**
 * Centralized deterministic weights per strategy.
 * Scoring never overrides mandatory compatibility, verification, health-circuit,
 * or paid/overage consent gates.
 */
export const ROUTING_STRATEGY_WEIGHTS: Record<RoutingStrategy, StrategyWeights> = {
  LOWEST_COST: {
    accessAndCostWeight: 2.0,
    reliabilityWeight: 0.7,
    latencyWeight: 0.5,
    quotaWeight: 1.0,
    verificationWeight: 0.6,
    preferenceWeight: 0.5,
  },
  HIGHEST_RELIABILITY: {
    accessAndCostWeight: 0.8,
    reliabilityWeight: 2.2,
    latencyWeight: 0.7,
    quotaWeight: 0.8,
    verificationWeight: 1.0,
    preferenceWeight: 0.4,
  },
  LOWEST_LATENCY: {
    accessAndCostWeight: 0.8,
    reliabilityWeight: 0.9,
    latencyWeight: 2.2,
    quotaWeight: 0.6,
    verificationWeight: 0.5,
    preferenceWeight: 0.4,
  },
  BALANCED: {
    accessAndCostWeight: 1.3,
    reliabilityWeight: 1.2,
    latencyWeight: 1.0,
    quotaWeight: 0.9,
    verificationWeight: 0.8,
    preferenceWeight: 0.6,
  },
  USER_PREFERRED: {
    accessAndCostWeight: 1.0,
    reliabilityWeight: 0.9,
    latencyWeight: 0.8,
    quotaWeight: 0.7,
    verificationWeight: 0.6,
    preferenceWeight: 2.2,
  },
};
