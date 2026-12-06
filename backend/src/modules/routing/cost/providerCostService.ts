import type { CostClassification, ProviderAccessType } from "../../../models";
import type {
  ProviderCostEvaluation,
  ProviderQuotaSnapshot,
  RoutingConsentInput,
} from "../types/routingTypes";

export class ProviderCostService {
  public evaluateCostAndConsent(input: {
    accessType: ProviderAccessType;
    pricingDescription: string | null;
    freeTierLimit: string | null;
    sourceUrl: string | null;
    lastVerifiedAt: Date | null;
    quota: ProviderQuotaSnapshot;
    consent: RoutingConsentInput;
  }): ProviderCostEvaluation {
    const pricingSummary =
      input.pricingDescription ??
      input.freeTierLimit ??
      "Pricing details not documented by provider";
    const lastVerifiedAt = input.lastVerifiedAt
      ? input.lastVerifiedAt.toISOString()
      : null;

    if (input.accessType === "UNKNOWN") {
      return {
        costClassification: "UNKNOWN",
        estimatedCostKnown: false,
        pricingSummary,
        pricingUnit: null,
        currency: null,
        pricingSource: input.sourceUrl,
        lastVerifiedAt,
        requiresPaidConsent: false,
        requiresOverageConsent: false,
        eligibleUnderConsent: false,
        uncertaintyNote:
          "Access tier is UNKNOWN; excluded from automatic routing.",
      };
    }

    if (input.accessType === "PUBLIC_NO_KEY") {
      return {
        costClassification: "NO_COST",
        estimatedCostKnown: true,
        pricingSummary,
        pricingUnit: "per_request",
        currency: "USD",
        pricingSource: input.sourceUrl,
        lastVerifiedAt,
        requiresPaidConsent: false,
        requiresOverageConsent: false,
        eligibleUnderConsent: true,
        uncertaintyNote:
          input.quota.remainingEstimatedQuota === 0
            ? "Observed traffic met non-commercial documented limit; verify provider terms."
            : null,
      };
    }

    if (input.accessType === "PAID") {
      return {
        costClassification: "PAID_REQUIRED",
        estimatedCostKnown: Boolean(input.pricingDescription),
        pricingSummary,
        pricingUnit: "subscription_or_usage",
        currency: null,
        pricingSource: input.sourceUrl,
        lastVerifiedAt,
        requiresPaidConsent: true,
        requiresOverageConsent: false,
        eligibleUnderConsent: input.consent.allowPaidProvider,
        uncertaintyNote: !input.pricingDescription
          ? "Paid provider charges apply, exact unit rate not parsed."
          : null,
      };
    }

    // FREE_TIER or FREEMIUM: check quota headroom and potential overage
    const exhausted =
      input.quota.remainingEstimatedQuota !== null &&
      input.quota.remainingEstimatedQuota <= 0;
    const approaching =
      !exhausted &&
      input.quota.utilizationRatio !== null &&
      input.quota.utilizationRatio >= 0.8;

    let costClassification: CostClassification = "WITHIN_FREE_QUOTA";
    let requiresOverageConsent = false;
    let uncertaintyNote: string | null = null;

    if (input.accessType === "FREEMIUM") {
      if (exhausted || input.quota.certainty === "UNKNOWN_QUOTA") {
        costClassification =
          input.quota.certainty === "UNKNOWN_QUOTA"
            ? "UNKNOWN"
            : "POTENTIAL_OVERAGE";
        requiresOverageConsent = true;
        uncertaintyNote =
          input.quota.certainty === "UNKNOWN_QUOTA"
            ? "Freemium quota ceiling unknown; overage consent required."
            : "Estimated free-tier allowance exhausted; further calls may incur overage charges.";
      } else if (approaching) {
        costClassification = "APPROACHING_QUOTA";
        uncertaintyNote =
          "Approaching documented free-tier allowance (>=80% consumed).";
      }
    } else if (input.accessType === "FREE_TIER" && exhausted) {
      costClassification = "POTENTIAL_OVERAGE";
      requiresOverageConsent = true;
      uncertaintyNote =
        "Documented free-tier limit may be exhausted; overage consent required.";
    }

    const eligibleUnderConsent = requiresOverageConsent
      ? input.consent.allowPotentialOverage || input.consent.allowPaidProvider
      : true;

    return {
      costClassification,
      estimatedCostKnown:
        costClassification === "WITHIN_FREE_QUOTA" ||
        costClassification === "APPROACHING_QUOTA",
      pricingSummary,
      pricingUnit: "tiered_allowance",
      currency: null,
      pricingSource: input.sourceUrl,
      lastVerifiedAt,
      requiresPaidConsent: false,
      requiresOverageConsent,
      eligibleUnderConsent,
      uncertaintyNote,
    };
  }
}
