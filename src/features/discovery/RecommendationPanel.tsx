"use client";

import {
  Award,
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useState } from "react";

import { AccessTypeBadge } from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { cn } from "@/lib/cn";
import { submitRecommendationFeedback } from "@/services/backendApiService";
import type { RecommendationPayload, RecommendedProviderCard } from "@/types/api";

export function RecommendationPanel({
  recommendation,
  loading = false,
  projectId,
  onSelectForUnified,
}: {
  recommendation: RecommendationPayload | null;
  loading?: boolean;
  projectId?: string;
  onSelectForUnified?: (catalogSlug: string, providerName: string) => void;
}) {
  const [feedbackSent, setFeedbackSent] = useState<
    Record<string, "HELPFUL" | "NOT_HELPFUL" | "SELECTED">
  >({});
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  async function handleCopyEndpoint(card: RecommendedProviderCard) {
    if (!card.endpointUrl) return;
    await navigator.clipboard?.writeText(card.endpointUrl);
    setCopiedSlug(card.catalogSlug);
    window.setTimeout(() => setCopiedSlug(null), 1800);
  }

  async function sendFeedback(
    card: RecommendedProviderCard,
    signalType: "HELPFUL" | "NOT_HELPFUL" | "SELECTED"
  ) {
    setFeedbackSent((prev) => ({ ...prev, [card.catalogSlug]: signalType }));
    try {
      await submitRecommendationFeedback({
        query: recommendation?.query || card.categorySlug,
        categorySlug: card.categorySlug,
        projectId,
        catalogSlug: card.catalogSlug,
        signalType,
        satisfactionScore: signalType === "HELPFUL" ? 5 : signalType === "NOT_HELPFUL" ? 1 : 4,
      });
    } catch {
      // Non-blocking telemetry signal
    }
  }

  if (loading) {
    return (
      <GlassCard className="flex items-center gap-3 border-[#5A4CF5]/30 p-5 text-[13px] text-[#B8C0D4]">
        <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
        <span>
          Analyzing verified catalogue, external directories, pricing access, and
          measured telemetry for the best recommendation...
        </span>
      </GlassCard>
    );
  }

  if (!recommendation) return null;

  if (!recommendation.bestMatch) {
    return (
      <GlassCard className="border-white/[0.08] p-5">
        <p className="text-[14px] font-medium text-white">
          No Recommended Provider Found
        </p>
        <p className="mt-1 text-[13px] text-[#8C8C8C]">
          {recommendation.emptyReason ||
            "No providers could be validated for this query."}
        </p>
      </GlassCard>
    );
  }

  const best = recommendation.bestMatch;

  return (
    <div className="space-y-4">
      <GlassCard className="border-[#2F6BFF]/35 bg-gradient-to-br from-[#2F6BFF]/[0.08] via-[#121218]/90 to-[#5227FF]/[0.08] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#9BC0FF]">
                <Award className="h-3.5 w-3.5" />
                Best Match · Score {best.totalScore}/100
              </span>
              <AccessTypeBadge accessType={best.accessType} />
              {best.verificationStatus === "VERIFIED" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                  <ShieldAlert className="h-3 w-3" />
                  {best.verificationStatus === "PARTIALLY_VERIFIED"
                    ? "Partially Verified"
                    : "Unverified Candidate"}
                </span>
              )}
              {recommendation.autoDiscoveredCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                  <Sparkles className="h-3 w-3" />
                  +{recommendation.autoDiscoveredCount} Auto-Discovered
                </span>
              ) : null}
            </div>

            <h3 className="text-[18px] font-semibold tracking-tight text-white">
              {best.apiName}{" "}
              <span className="text-[13px] font-normal text-[#8C8C8C]">
                by {best.providerName}
              </span>
            </h3>
            <p className="max-w-3xl text-[13px] text-[#B8C0D4]">
              {best.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {best.endpointUrl && !best.keyRequired ? (
              <button
                type="button"
                onClick={() => void handleCopyEndpoint(best)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.04] px-2.5 text-[12px] text-white hover:bg-white/[0.08]"
              >
                {copiedSlug === best.catalogSlug ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedSlug === best.catalogSlug ? "Copied" : "Copy Endpoint"}
                </span>
              </button>
            ) : null}

            {best.officialSignupUrl ? (
              <a
                href={best.officialSignupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 text-[12px] font-medium text-white hover:bg-[#2F6BFF]/25"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Get API Key</span>
              </a>
            ) : null}

            {onSelectForUnified ? (
              <button
                type="button"
                onClick={() => {
                  onSelectForUnified(best.catalogSlug, best.providerName);
                  void sendFeedback(best, "SELECTED");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#5A4CF5]/45 bg-[#5A4CF5]/20 px-3 text-[12px] font-medium text-white hover:bg-[#5A4CF5]/30"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Add to Unified API</span>
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#9BC0FF]">
              Why Recommended
            </p>
            <ul className="mt-1.5 space-y-1 text-[12px] text-[#D0D5E3]">
              {best.whyRecommended.map((reason) => (
                <li key={reason}>• {reason}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#8C8C8C]">
              Access & Key Requirements
            </p>
            <p className="mt-1.5 text-[12px] text-white">
              Auth: <span className="font-mono">{best.authenticationType}</span> ·
              Free Quota: {best.freeTierQuota || "Check docs"}
            </p>
            <p className="mt-1 text-[11.5px] text-[#9A9AA4]">
              {best.keyAcquisitionInstructions}
            </p>
            {best.documentationUrl ? (
              <a
                href={best.documentationUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-[11.5px] text-[#7DA8FF] hover:text-white"
              >
                <span>Official Docs</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-black/25 p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#8C8C8C]">
              Limitations & Telemetry
            </p>
            <p className="mt-1.5 text-[12px] text-[#D0D5E3]">
              {best.telemetry.totalObservations > 0
                ? `${Math.round((best.telemetry.successRate ?? 0) * 100)}% success (${best.telemetry.totalObservations} calls · ${best.telemetry.averageLatencyMs ?? "—"} ms avg)`
                : "No live execution telemetry recorded yet; scored on verified metadata."}
            </p>
            {best.limitations.length > 0 ? (
              <ul className="mt-1 space-y-0.5 text-[11.5px] text-amber-200/85">
                {best.limitations.map((lim) => (
                  <li key={lim}>• {lim}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[11.5px] text-emerald-300/85">
                • No major access blockers identified
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-[11.5px] text-[#8C8C8C]">
          <span>{recommendation.knowledgeBaseMeta.explanation}</span>
          <div className="flex items-center gap-2">
            <span>Was this recommendation helpful?</span>
            <button
              type="button"
              onClick={() => void sendFeedback(best, "HELPFUL")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors",
                feedbackSent[best.catalogSlug] === "HELPFUL"
                  ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200"
                  : "border-white/[0.08] text-[#B8C0D4] hover:text-white"
              )}
            >
              <ThumbsUp className="h-3 w-3" />
              <span>Helpful</span>
            </button>
            <button
              type="button"
              onClick={() => void sendFeedback(best, "NOT_HELPFUL")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors",
                feedbackSent[best.catalogSlug] === "NOT_HELPFUL"
                  ? "border-rose-400/40 bg-rose-500/20 text-rose-200"
                  : "border-white/[0.08] text-[#B8C0D4] hover:text-white"
              )}
            >
              <ThumbsDown className="h-3 w-3" />
              <span>Needs better fit</span>
            </button>
          </div>
        </div>
      </GlassCard>

      {recommendation.alternatives.length > 0 ? (
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#8C8C8C]">
            Ranked Alternatives ({recommendation.alternatives.length})
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {recommendation.alternatives.map((alt) => (
              <GlassCard
                key={alt.catalogSlug}
                className="flex flex-col justify-between p-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="truncate text-[14px] font-semibold text-white">
                        {alt.apiName}
                      </h4>
                      <p className="text-[12px] text-[#8C8C8C]">
                        {alt.providerName} · Score {alt.totalScore}/100
                      </p>
                    </div>
                    <AccessTypeBadge accessType={alt.accessType} />
                  </div>

                  {alt.whyRankedLower ? (
                    <p className="text-[11.5px] text-amber-200/80">
                      Why ranked below Best Match: {alt.whyRankedLower}
                    </p>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                    <div>
                      <span className="font-mono text-[10px] text-emerald-300/90">
                        Advantages:
                      </span>
                      <p className="mt-0.5 text-[#B8C0D4]">
                        {alt.advantages[0] || "Relevant capability match"}
                      </p>
                    </div>
                    <div>
                      <span className="font-mono text-[10px] text-[#8C8C8C]">
                        Considerations:
                      </span>
                      <p className="mt-0.5 text-[#9A9AA4]">
                        {alt.limitations[0] || "Review provider docs"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11.5px]">
                  {alt.documentationUrl ? (
                    <a
                      href={alt.documentationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#7DA8FF] hover:text-white"
                    >
                      <span>Docs</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-[#6E6E6E]">Docs unavailable</span>
                  )}

                  {onSelectForUnified ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectForUnified(alt.catalogSlug, alt.providerName);
                        void sendFeedback(alt, "SELECTED");
                      }}
                      className="text-[#9BC0FF] hover:text-white"
                    >
                      + Select for Unified API
                    </button>
                  ) : null}
                </div>
              </GlassCard>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
