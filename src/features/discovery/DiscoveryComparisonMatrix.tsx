"use client";

import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Layers,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";

import {
  AccessTypeBadge,
  AuthTypeBadge,
  VerificationBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import type { DiscoverySearchResultItem } from "@/types/api";

export function ProviderKeyGuideModal({
  item,
  onClose,
}: {
  item: DiscoverySearchResultItem | null;
  onClose: () => void;
}) {
  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.apiName} Provider Guide`}
    >
      <GlassCard
        variant="elevated"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto p-6"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-white">
                {item.apiName}
              </h2>
              {item.isVerifiedCatalog ? (
                <VerificationBadge status="VERIFIED" />
              ) : (
                <VerificationBadge status="UNVERIFIED" />
              )}
              <AccessTypeBadge accessType={item.accessType} />
            </div>
            <p className="mt-1 text-[13px] text-[#8C8C8C]">
              Provider: <span className="text-white">{item.providerName}</span> ·{" "}
              Category: <span className="text-white">{item.categoryName}</span> ·{" "}
              Source: <span className="font-mono text-xs">{item.sourceName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-white/10 p-1.5 text-[#8C8C8C] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-[13px]">
          <p className="text-[#C7C7C7]">{item.description}</p>

          <div className="rounded-xl border border-white/[0.08] bg-[#0D0D0D]/80 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2F6BFF]">
              <KeyRound className="h-3.5 w-3.5" />
              <span>How to Obtain Legitimate Credentials</span>
            </div>
            <p className="mt-2 leading-relaxed text-[#D0D0D0]">
              {item.keyAcquisitionInstructions}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {item.officialSignupUrl ? (
                <a
                  href={item.officialSignupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F6BFF]/35 bg-[#2F6BFF]/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F6BFF]/25"
                >
                  <span>Official Portal / Signup</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
              {item.officialDocumentation ? (
                <a
                  href={item.officialDocumentation}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#C7C7C7] hover:text-white"
                >
                  <span>Official Docs</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
              {item.isVerifiedCatalog && item.keyRequired ? (
                <Link
                  href={`/credentials?provider=${encodeURIComponent(item.providerSlug)}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Store Encrypted Key in MASTER_API</span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Free / No-Key & Free Tier
              </p>
              <p className="mt-1 font-medium text-white">
                {item.freeNoKeyAvailability}
              </p>
              <p className="mt-1 text-xs text-[#9E9E9E]">
                Quota: {item.freeTierQuota}
              </p>
              <p className="mt-0.5 text-xs text-[#9E9E9E]">
                Rate limit: {item.rateLimits}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Paid Plans & Pricing Unit
              </p>
              <p className="mt-1 font-medium text-white">{item.pricingUnit}</p>
              <p className="mt-1 text-xs text-[#9E9E9E]">{item.paidPlans}</p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Coverage, Formats & SDKs
              </p>
              <p className="mt-1 text-xs text-[#D0D0D0]">
                Regions: {item.geographicCoverage}
              </p>
              <p className="mt-0.5 text-xs text-[#D0D0D0]">
                Formats: {item.responseFormats.join(", ")}
              </p>
              <p className="mt-0.5 text-xs text-[#D0D0D0]">
                SDKs: {item.sdkSupport}
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Terms & Restrictions
              </p>
              <p className="mt-1 text-xs text-[#D0D0D0]">
                Commercial: {item.commercialUseRestrictions}
              </p>
              <p className="mt-0.5 text-xs text-[#9E9E9E]">
                Usage: {item.usageRestrictions}
              </p>
            </div>
          </div>

          {item.supportedOperations.length > 0 ? (
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Documented Operations & Capabilities
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {item.supportedOperations.map((op) => (
                  <span
                    key={op}
                    className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-[#C7C7C7]"
                  >
                    {op}
                  </span>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </GlassCard>
    </div>
  );
}

export function DiscoveryComparisonMatrix({
  items,
  selectedSlugs,
  onToggleSelect,
  onOpenGuide,
}: {
  items: DiscoverySearchResultItem[];
  selectedSlugs: string[];
  onToggleSelect: (item: DiscoverySearchResultItem) => void;
  onOpenGuide: (item: DiscoverySearchResultItem) => void;
}) {
  if (items.length === 0) {
    return (
      <GlassCard className="p-10 text-center">
        <Layers className="mx-auto h-8 w-8 text-[#6E6E6E]" />
        <p className="mt-3 text-[15px] font-medium text-white">
          No providers matched comparison criteria
        </p>
      </GlassCard>
    );
  }

  return (
    <GlassCard className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
        <div>
          <h2 className="text-[15px] font-semibold text-white">
            Free-to-Paid Provider Comparison Matrix ({items.length})
          </h2>
          <p className="mt-0.5 text-[12px] text-[#8C8C8C]">
            Ordered by relevance & access tier (Public No-Key → Free Tier → Freemium → Paid → Unverified). Unknown/unverified attributes are labeled transparently.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-[12px]">
          <thead>
            <tr className="border-b border-white/[0.08] text-[10.5px] uppercase tracking-wider text-[#6E6E6E]">
              <th className="py-2.5 pr-3">Select / API & Provider</th>
              <th className="py-2.5 pr-3">Access & Auth</th>
              <th className="py-2.5 pr-3">Free Allowance & Rate Limits</th>
              <th className="py-2.5 pr-3">Paid Plans & Unit</th>
              <th className="py-2.5 pr-3">Capabilities, Regions & Formats</th>
              <th className="py-2.5 pr-3">Commercial & Restrictions</th>
              <th className="py-2.5">Verification & Key Setup</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {items.map((item) => {
              const selected = selectedSlugs.includes(item.catalogSlug);
              return (
                <tr key={item.id} className="align-top">
                  <td className="py-3 pr-3">
                    <div className="flex items-start gap-2">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={!item.isVerifiedCatalog || !item.executableInGateway}
                        onChange={() => onToggleSelect(item)}
                        aria-label={`Select ${item.apiName} for Unified API`}
                        title={
                          item.isVerifiedCatalog && item.executableInGateway
                            ? "Select for Unified API builder"
                            : "Only verified gateway-executable catalogue providers can be bundled"
                        }
                        className="mt-1 h-4 w-4 accent-[#5227FF] disabled:opacity-30"
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-white">
                            {item.apiName}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8C8C8C]">
                          {item.providerName} · {item.categoryName}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-[#6E6E6E]">
                          {item.sourceName}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="space-y-1.5 py-3 pr-3">
                    <AccessTypeBadge accessType={item.accessType} />
                    <div>
                      <AuthTypeBadge authenticationType={item.authenticationType} />
                    </div>
                    <p className="text-[11px] text-[#9E9E9E]">
                      Key required:{" "}
                      <span className="text-white">
                        {item.keyRequired ? "Yes" : "No"}
                      </span>
                    </p>
                  </td>

                  <td className="space-y-1 py-3 pr-3 text-[#9E9E9E]">
                    <p>
                      <span className="text-[#6E6E6E]">Free: </span>
                      {item.freeTierQuota}
                    </p>
                    <p>
                      <span className="text-[#6E6E6E]">Rate: </span>
                      {item.rateLimits}
                    </p>
                  </td>

                  <td className="space-y-1 py-3 pr-3 text-[#9E9E9E]">
                    <p className="text-white">{item.pricingUnit}</p>
                    <p className="max-w-[200px]">{item.paidPlans}</p>
                  </td>

                  <td className="space-y-1 py-3 pr-3 text-[#9E9E9E]">
                    <p>
                      <span className="text-[#6E6E6E]">Features: </span>
                      {item.availableFeatures.slice(0, 3).join(", ") || "Unknown"}
                    </p>
                    <p>
                      <span className="text-[#6E6E6E]">Regions: </span>
                      {item.geographicCoverage}
                    </p>
                    <p>
                      <span className="text-[#6E6E6E]">Formats: </span>
                      {item.responseFormats.join(", ")} · SDK: {item.sdkSupport}
                    </p>
                  </td>

                  <td className="space-y-1 py-3 pr-3 text-[#9E9E9E]">
                    <p>{item.commercialUseRestrictions}</p>
                    <p className="text-[11px] text-[#6E6E6E]">
                      {item.usageRestrictions}
                    </p>
                  </td>

                  <td className="space-y-1.5 py-3">
                    {item.isVerifiedCatalog ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        VERIFIED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                        <ShieldAlert className="h-3 w-3" />
                        UNVERIFIED CANDIDATE
                      </span>
                    )}
                    <p className="text-[10.5px] text-[#6E6E6E]">
                      Verified:{" "}
                      {item.lastVerifiedDate
                        ? item.lastVerifiedDate.slice(0, 10)
                        : "Not verified"}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenGuide(item)}
                        className="text-[11px] font-medium text-[#2F6BFF] hover:text-white"
                      >
                        Key Guide
                      </button>
                      {item.officialDocumentation ? (
                        <a
                          href={item.officialDocumentation}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] text-[#9E9E9E] hover:text-white"
                        >
                          Docs <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}
