"use client";

import {
  Boxes,
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { cn } from "@/lib/cn";
import { revealProviderCredential } from "@/services/backendApiService";
import type { DiscoverySearchResultItem } from "@/types/api";

export function ProviderResultCard({
  item,
  isSelected,
  onToggleSelect,
  onOpenDetails,
}: {
  item: DiscoverySearchResultItem;
  isSelected: boolean;
  onToggleSelect: (item: DiscoverySearchResultItem) => void;
  onOpenDetails: (item: DiscoverySearchResultItem) => void;
}) {
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copyingKey, setCopyingKey] = useState(false);

  const canSelect = item.isVerifiedCatalog && item.executableInGateway;

  async function handleCopyEndpoint() {
    if (!item.endpointUrl) return;
    await navigator.clipboard?.writeText(item.endpointUrl);
    setCopiedEndpoint(true);
    window.setTimeout(() => setCopiedEndpoint(false), 2000);
  }

  async function handleCopyKey() {
    if (!item.credentialId) return;
    setCopyingKey(true);
    try {
      const revealed = await revealProviderCredential(item.credentialId);
      await navigator.clipboard?.writeText(revealed.secret);
      setCopiedKey(true);
      window.setTimeout(() => setCopiedKey(false), 2000);
    } finally {
      setCopyingKey(false);
    }
  }

  return (
    <GlassCard
      interactive={canSelect}
      className={cn(
        "flex flex-col justify-between p-5",
        isSelected &&
          "border-[#5A4CF5]/70 bg-[#5A4CF5]/[0.07] ring-1 ring-[#5A4CF5]/40"
      )}
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#2F6BFF]/20 to-[#5227FF]/20 font-mono text-xs font-bold text-white">
              {item.logoUrl ? (
                <img
                  src={item.logoUrl}
                  alt={item.providerName}
                  className="h-full w-full object-contain p-1"
                />
              ) : (
                item.providerName.slice(0, 2).toUpperCase()
              )}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[15px] font-semibold text-white">
                {item.apiName}
              </h3>
              <p className="truncate text-[12px] text-[#8C8C8C]">
                {item.providerName} · {item.categoryName}
              </p>
            </div>
          </div>

          {item.isVerifiedCatalog ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              Verified
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
              <ShieldAlert className="h-3 w-3" />
              External
            </span>
          )}
        </div>

        <p className="line-clamp-2 text-[12.5px] leading-relaxed text-[#A5A5A5]">
          {item.description}
        </p>

        <div className="flex flex-wrap gap-1.5">
          <AccessTypeBadge accessType={item.accessType} />
          <AuthTypeBadge authenticationType={item.authenticationType} />
          {item.executableInGateway ? (
            <span className="inline-flex items-center rounded-full border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 px-2 py-0.5 font-mono text-[10px] text-blue-200">
              Executable Adapter
            </span>
          ) : null}
        </div>

        {/* Usable Endpoint Strip (especially for No-Key APIs) */}
        {item.endpointUrl ? (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B0B10] px-2.5 py-2">
            <code className="truncate font-mono text-[11px] text-[#C8D7FF]">
              {item.requestMethod ?? "GET"} {item.endpointUrl}
            </code>
            <button
              type="button"
              onClick={handleCopyEndpoint}
              aria-label={`Copy endpoint for ${item.apiName}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#D0D0D0] hover:text-white"
            >
              {copiedEndpoint ? (
                <Check className="h-3 w-3 text-emerald-300" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              <span>{copiedEndpoint ? "Copied" : "Copy URL"}</span>
            </button>
          </div>
        ) : null}

        {/* Limits, Auth & Features */}
        <div className="space-y-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 text-[11.5px]">
          <p className="truncate text-[#B8B8B8]">
            <span className="text-[#6E6E6E]">Quota: </span>
            {item.freeTierQuota}
          </p>
          <p className="truncate text-[#B8B8B8]">
            <span className="text-[#6E6E6E]">Rate Limit: </span>
            {item.rateLimits}
          </p>
          {item.accessType === "PAID" || item.paidPlans !== "Unknown / Not verified" ? (
            <p className="truncate text-[#B8B8B8]">
              <span className="text-[#6E6E6E]">Pricing: </span>
              {item.paidPlans}
            </p>
          ) : null}
          {item.availableFeatures.length > 0 ? (
            <p className="truncate text-[#9E9E9E]">
              <span className="text-[#6E6E6E]">Capabilities: </span>
              {item.availableFeatures.slice(0, 3).join(", ")}
            </p>
          ) : null}
        </div>
      </div>

      {/* Card Footer Actions */}
      <div className="mt-4 space-y-2.5 border-t border-white/[0.07] pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onOpenDetails(item)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:border-[#2F6BFF]/45"
            >
              <KeyRound className="h-3 w-3 text-[#2F6BFF]" />
              <span>Details & Key</span>
            </button>

            {item.keyRequired && item.officialSignupUrl ? (
              <a
                href={item.officialSignupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 px-2.5 py-1.5 text-[11.5px] font-medium text-blue-100 hover:bg-[#2F6BFF]/20"
              >
                <span>Get API Key</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}

            {item.credentialConfigured && item.credentialId ? (
              <button
                type="button"
                disabled={copyingKey}
                onClick={handleCopyKey}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11.5px] font-medium text-emerald-200 hover:bg-emerald-500/20"
              >
                {copiedKey ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                <span>{copiedKey ? "Key Copied" : "Copy Key"}</span>
              </button>
            ) : null}
          </div>

          <button
            type="button"
            disabled={!canSelect}
            onClick={() => onToggleSelect(item)}
            title={
              canSelect
                ? "Select provider for Unified API Builder"
                : "Only verified gateway-executable catalogue providers can be bundled"
            }
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium transition-colors",
              !canSelect
                ? "cursor-not-allowed border border-white/[0.05] text-[#555555]"
                : isSelected
                  ? "bg-[#5227FF] text-white"
                  : "border border-[#5A4CF5]/40 bg-[#5A4CF5]/15 text-indigo-100 hover:bg-[#5A4CF5]/30"
            )}
          >
            {isSelected ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Selected</span>
              </>
            ) : (
              <>
                <Boxes className="h-3.5 w-3.5" />
                <span>{canSelect ? "Select" : "Directory"}</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C8C8C]">
          <div className="flex items-center gap-3">
            {item.officialDocumentation ? (
              <a
                href={item.officialDocumentation}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <span>Docs</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ) : null}
            {item.officialWebsite ? (
              <a
                href={item.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:text-white"
              >
                <span>Website</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            ) : null}
          </div>
          {item.executableInGateway ? (
            <Link
              href={`/playground?catalog=${encodeURIComponent(item.catalogSlug)}`}
              className="inline-flex items-center gap-1 font-medium text-[#2F6BFF] hover:text-white"
            >
              <FlaskConical className="h-3 w-3" />
              <span>Test API</span>
            </Link>
          ) : null}
        </div>
      </div>
    </GlassCard>
  );
}

const SECTION_META: Array<{
  key: DiscoverySearchResultItem["accessGroup"];
  title: string;
  subtitle: string;
  accent: string;
}> = [
  {
    key: "FREE_NO_KEY",
    title: "A. Free / No API Key Required",
    subtitle:
      "Ready to inspect and call directly without registering a developer key.",
    accent: "text-emerald-300",
  },
  {
    key: "FREE_TIER_OR_FREEMIUM",
    title: "B. Free Tier / Freemium (API Key Required)",
    subtitle:
      "Providers offering free usage quotas after official registration; store keys encrypted per project.",
    accent: "text-sky-300",
  },
  {
    key: "PAID",
    title: "C. Paid APIs",
    subtitle:
      "Paid / commercial-billing APIs; never executed automatically without explicit consent.",
    accent: "text-amber-300",
  },
  {
    key: "UNVERIFIED",
    title: "D. External Directory Candidates (Unverified)",
    subtitle:
      "Live results indexed from external public directories; verify endpoints, pricing, and auth via official docs.",
    accent: "text-[#B0B0B0]",
  },
];

export function AccessGroupedResults({
  items,
  selectedSlugs,
  onToggleSelect,
  onOpenDetails,
}: {
  items: DiscoverySearchResultItem[];
  selectedSlugs: string[];
  onToggleSelect: (item: DiscoverySearchResultItem) => void;
  onOpenDetails: (item: DiscoverySearchResultItem) => void;
}) {
  return (
    <div className="space-y-8">
      {SECTION_META.map((sec) => {
        const groupItems = items.filter((i) => i.accessGroup === sec.key);
        if (groupItems.length === 0) return null;

        return (
          <section key={sec.key} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.07] pb-2">
              <div>
                <h3 className={cn("text-[15px] font-semibold", sec.accent)}>
                  {sec.title} ({groupItems.length})
                </h3>
                <p className="text-[12px] text-[#8C8C8C]">{sec.subtitle}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groupItems.map((item) => (
                <ProviderResultCard
                  key={item.id}
                  item={item}
                  isSelected={selectedSlugs.includes(item.catalogSlug)}
                  onToggleSelect={onToggleSelect}
                  onOpenDetails={onOpenDetails}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
