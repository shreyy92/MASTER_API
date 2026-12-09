"use client";

import {
  Boxes,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FlaskConical,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
  VerificationBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  revealProviderCredential,
  saveProviderCredential,
} from "@/services/backendApiService";
import type { DiscoverySearchResultItem } from "@/types/api";

export interface ProviderDetailModalProps {
  item: DiscoverySearchResultItem | null;
  onClose: () => void;
  onCredentialSaved?: (providerSlug: string, credentialId: string) => void;
  selectedForUnified?: boolean;
  onToggleSelect?: (item: DiscoverySearchResultItem) => void;
}

export function ProviderDetailModal({
  item,
  onClose,
  onCredentialSaved,
  selectedForUnified = false,
  onToggleSelect,
}: ProviderDetailModalProps) {
  const { user, projects, selectedProjectId } = useAuth();
  const [secretInput, setSecretInput] = useState("");
  const [labelInput, setLabelInput] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [revealingKey, setRevealingKey] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!item) return null;

  const canSelect = item.isVerifiedCatalog && item.executableInGateway;

  async function handleCopyEndpoint() {
    if (!item?.endpointUrl) return;
    await navigator.clipboard?.writeText(item.endpointUrl);
    setCopiedEndpoint(true);
    window.setTimeout(() => setCopiedEndpoint(false), 2000);
  }

  async function handleCopySavedKey() {
    if (!item?.credentialId) return;
    setRevealingKey(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const revealed = await revealProviderCredential(item.credentialId);
      await navigator.clipboard?.writeText(revealed.secret);
      setCopiedKey(true);
      setActionNotice("Authorized provider API key decrypted and copied to clipboard.");
      window.setTimeout(() => setCopiedKey(false), 2500);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Unable to reveal provider key."
      );
    } finally {
      setRevealingKey(false);
    }
  }

  async function handleSaveKey(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !selectedProjectId || secretInput.trim().length < 4) return;
    setSavingKey(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await saveProviderCredential({
        projectId: selectedProjectId,
        providerSlug: item.providerSlug,
        label: labelInput.trim() || `${item.providerName} Key`,
        secret: secretInput.trim(),
      });
      setSecretInput("");
      setLabelInput("");
      setActionNotice(
        `Encrypted credential saved (${res.credential.maskedHint}) for project.`
      );
      onCredentialSaved?.(item.providerSlug, res.credential.id);
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save encrypted provider credential."
      );
    } finally {
      setSavingKey(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.apiName} Full Provider Details`}
    >
      <GlassCard
        variant="elevated"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto p-6"
      >
        {/* 1. Provider Header & Logo/Mark */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#2F6BFF]/25 to-[#5227FF]/25 font-mono text-sm font-bold text-white">
              {item.logoUrl ? (
                <img
                  src={item.logoUrl}
                  alt={item.providerName}
                  className="h-full w-full object-contain p-1.5"
                />
              ) : (
                item.providerName.slice(0, 2).toUpperCase()
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-white">
                  {item.apiName}
                </h2>
                <VerificationBadge
                  status={
                    item.isVerifiedCatalog ? "VERIFIED" : "UNVERIFIED"
                  }
                />
                <AccessTypeBadge accessType={item.accessType} />
                <AuthTypeBadge authenticationType={item.authenticationType} />
              </div>
              <p className="mt-1 text-[13px] text-[#8C8C8C]">
                Provider: <span className="text-white">{item.providerName}</span>{" "}
                · Category:{" "}
                <span className="text-white">{item.categoryName}</span> ·
                Source:{" "}
                <span className="font-mono text-xs">{item.sourceName}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close provider details"
            className="rounded-lg border border-white/10 p-1.5 text-[#8C8C8C] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5 text-[13px]">
          {/* 2. Description */}
          <p className="leading-relaxed text-[#D0D0D0]">{item.description}</p>

          {/* Top Action Bar: Endpoint Copy, Official Links, Test API, Select */}
          <div className="flex flex-wrap items-center gap-2">
            {item.endpointUrl ? (
              <button
                type="button"
                onClick={handleCopyEndpoint}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
              >
                {copiedEndpoint ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedEndpoint ? "Endpoint Copied" : "Copy Endpoint"}</span>
              </button>
            ) : null}

            {item.officialSignupUrl ? (
              <a
                href={item.officialSignupUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F6BFF]/25"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#2F6BFF]" />
                <span>Get API Key</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}

            {item.officialDocumentation ? (
              <a
                href={item.officialDocumentation}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#D0D0D0] hover:text-white"
              >
                <span>Official Docs</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}

            {item.officialWebsite ? (
              <a
                href={item.officialWebsite}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-[#9E9E9E] hover:text-white"
              >
                <span>Website</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : null}

            {item.executableInGateway ? (
              <Link
                href={`/playground?catalog=${encodeURIComponent(item.catalogSlug)}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/35 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-100 hover:bg-indigo-500/25"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                <span>Test API</span>
              </Link>
            ) : null}

            {canSelect && onToggleSelect ? (
              <button
                type="button"
                onClick={() => onToggleSelect(item)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium",
                  selectedForUnified
                    ? "bg-[#5227FF] text-white"
                    : "border border-[#5A4CF5]/40 bg-[#5A4CF5]/15 text-indigo-100 hover:bg-[#5A4CF5]/30"
                )}
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>
                  {selectedForUnified
                    ? "Selected for Unified API"
                    : "Add to Unified API"}
                </span>
              </button>
            ) : null}
          </div>

          {/* 3-9. Access, Endpoint, Limits, Pricing Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Endpoint & Authentication
              </p>
              <p className="mt-1.5 break-all font-mono text-xs text-white">
                {item.endpointUrl
                  ? `${item.requestMethod ?? "GET"} ${item.endpointUrl}`
                  : "Not verified (see official docs)"}
              </p>
              <p className="mt-1.5 text-xs text-[#9E9E9E]">
                Key Required:{" "}
                <span className="text-white">
                  {item.keyRequired ? `Yes (${item.authenticationType})` : "No"}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Free-Tier Limits & Pricing
              </p>
              <p className="mt-1.5 text-xs text-[#D0D0D0]">
                <span className="text-[#6E6E6E]">Free Quota: </span>
                {item.freeTierQuota}
              </p>
              <p className="mt-0.5 text-xs text-[#D0D0D0]">
                <span className="text-[#6E6E6E]">Rate Limit: </span>
                {item.rateLimits}
              </p>
              <p className="mt-0.5 text-xs text-[#D0D0D0]">
                <span className="text-[#6E6E6E]">Paid Plans: </span>
                {item.paidPlans} ({item.pricingUnit})
              </p>
            </div>
          </div>

          {/* 10. Capabilities & Coverage */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Capabilities & Operations
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(item.availableFeatures.length > 0
                  ? item.availableFeatures
                  : item.supportedOperations
                )
                  .slice(0, 8)
                  .map((feat) => (
                    <span
                      key={feat}
                      className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-[#C7C7C7]"
                    >
                      {feat}
                    </span>
                  ))}
                {item.availableFeatures.length === 0 &&
                item.supportedOperations.length === 0 ? (
                  <span className="text-xs text-[#6E6E6E]">
                    See official documentation
                  </span>
                ) : null}
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Formats, Regions & Commercial Terms
              </p>
              <p className="mt-1.5 text-xs text-[#D0D0D0]">
                Formats: {item.responseFormats.join(", ")} · Regions:{" "}
                {item.geographicCoverage}
              </p>
              <p className="mt-1 text-xs text-[#9E9E9E]">
                {item.commercialUseRestrictions}
              </p>
              <p className="mt-0.5 text-xs text-[#8C8C8C]">
                Restrictions: {item.usageRestrictions}
              </p>
            </div>
          </div>

          {/* 11-12. Example Request & Response Contract */}
          {item.exampleRequest ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  Example Request Structure
                </p>
                <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-[#D4D4D4]">
                  {JSON.stringify(item.exampleRequest, null, 2)}
                </pre>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-3.5">
                <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  Documented Response Capabilities / Output
                </p>
                <ul className="mt-2 space-y-1 text-xs text-[#C7C7C7]">
                  {item.exampleResponseFields.length > 0 ? (
                    item.exampleResponseFields.map((f) => (
                      <li key={f} className="font-mono text-[11px]">
                        • {f}
                      </li>
                    ))
                  ) : (
                    <li className="text-[#8C8C8C]">
                      Format: {item.responseFormats.join(", ")} — refer to official docs for payload fields.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.05] p-3.5 text-xs text-amber-200">
              External Directory Candidate ({item.sourceName}): Endpoint parameters and response schemas are not yet verified in MASTER_API. Review official documentation before integration.
            </div>
          )}

          {/* 13-14. Official Key Registration & Encrypted Credential Management */}
          <div className="rounded-xl border border-white/[0.09] bg-[#0D0D12] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#2F6BFF]">
                <Lock className="h-3.5 w-3.5" />
                <span>API Key Acquisition & Encrypted Storage</span>
              </div>
              {item.credentialConfigured && item.credentialId ? (
                <button
                  type="button"
                  disabled={revealingKey}
                  onClick={handleCopySavedKey}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  {revealingKey ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : copiedKey ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>
                    {copiedKey ? "API Key Copied" : "Copy Stored API Key"}
                  </span>
                </button>
              ) : null}
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#C7C7C7]">
              {item.keyAcquisitionInstructions}
            </p>

            {actionNotice ? (
              <p className="mt-2 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {actionNotice}
              </p>
            ) : null}
            {actionError ? (
              <p className="mt-2 rounded-lg border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                {actionError}
              </p>
            ) : null}

            {item.isVerifiedCatalog && item.keyRequired ? (
              user && selectedProjectId ? (
                <form
                  onSubmit={handleSaveKey}
                  className="mt-3 flex flex-col gap-2 border-t border-white/[0.07] pt-3 sm:flex-row"
                >
                  <input
                    type="text"
                    value={labelInput}
                    onChange={(e) => setLabelInput(e.target.value)}
                    placeholder="Label (optional)"
                    aria-label="Provider key label"
                    className="h-9 rounded-lg border border-white/10 bg-[#15151C] px-3 text-xs text-white placeholder-[#6E6E6E] sm:w-40"
                  />
                  <input
                    type="password"
                    value={secretInput}
                    onChange={(e) => setSecretInput(e.target.value)}
                    placeholder={`Enter your ${item.providerName} API key...`}
                    aria-label={`Enter ${item.providerName} API key`}
                    className="h-9 flex-1 rounded-lg border border-white/10 bg-[#15151C] px-3 font-mono text-xs text-white placeholder-[#6E6E6E]"
                  />
                  <button
                    type="submit"
                    disabled={savingKey || secretInput.trim().length < 4}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#2F6BFF] px-4 text-xs font-medium text-white disabled:opacity-40"
                  >
                    {savingKey ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {item.credentialConfigured ? "Update Key" : "Save Key"}
                    </span>
                  </button>
                </form>
              ) : (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3 text-xs text-[#9E9E9E]">
                  <span>
                    {user
                      ? `Select a project (${projects.length}) in Provider Keys to store an encrypted key.`
                      : "Sign in to save your third-party provider API keys encrypted with AES-256-GCM."}
                  </span>
                  <Link
                    href={
                      user
                        ? `/credentials?provider=${encodeURIComponent(item.providerSlug)}`
                        : "/login"
                    }
                    className="font-medium text-[#2F6BFF] hover:text-white"
                  >
                    {user ? "Open Provider Keys →" : "Sign In →"}
                  </Link>
                </div>
              )
            ) : !item.keyRequired ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  No API key required — copy the real endpoint above to call directly.
                </span>
              </p>
            ) : (
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>
                  External candidate: verify registration requirements via official documentation first.
                </span>
              </p>
            )}
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
