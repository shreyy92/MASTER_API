"use client";

import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  deleteProviderCredential,
  fetchProviderCredentialSetupOverview,
  revealProviderCredential,
  saveProviderCredential,
} from "@/services/backendApiService";
import type { ProviderCredentialSetupItem } from "@/types/api";

export function ProviderCredentialsWorkspace() {
  const { user, projects, selectedProjectId, setSelectedProjectId } = useAuth();
  const [items, setItems] = useState<ProviderCredentialSetupItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [highlightedProvider, setHighlightedProvider] = useState<string | null>(
    null
  );

  // Per-provider inline form state
  const [activeSlug, setActiveSlug] = useState<string | null>(null);
  const [labelInput, setLabelInput] = useState("");
  const [secretInput, setSecretInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const prov = params.get("provider");
    if (prov) {
      setHighlightedProvider(prov);
      setActiveSlug(prov);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!user || !selectedProjectId) {
      setItems([]);
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetchProviderCredentialSetupOverview(selectedProjectId);
      setItems(res.items);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load provider credential setup overview."
      );
    } finally {
      setLoading(false);
    }
  }, [user, selectedProjectId]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleSaveSecret(providerSlug: string) {
    if (!selectedProjectId || !secretInput.trim()) return;
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await saveProviderCredential({
        projectId: selectedProjectId,
        providerSlug,
        label: labelInput.trim() || undefined,
        secret: secretInput.trim(),
      });
      setSecretInput("");
      setLabelInput("");
      setActiveSlug(null);
      setStatusMessage(
        `Encrypted credential saved for "${providerSlug}" in the selected project.`
      );
      await loadOverview();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save encrypted provider credential."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(credentialId: string, providerName: string) {
    setDeletingId(credentialId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deleteProviderCredential(credentialId);
      setStatusMessage(`Removed stored credential for ${providerName}.`);
      await loadOverview();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to remove provider credential."
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCopyKey(credentialId: string, providerName: string) {
    setRevealingId(credentialId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const revealed = await revealProviderCredential(credentialId);
      await navigator.clipboard?.writeText(revealed.secret);
      setCopiedId(credentialId);
      setStatusMessage(`Decrypted and copied API key for ${providerName}.`);
      window.setTimeout(() => setCopiedId(null), 2500);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to reveal and copy credential."
      );
    } finally {
      setRevealingId(null);
    }
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Third-Party Provider Credentials
        </h1>
        <GlassCard className="p-6">
          <p className="text-[14px] text-[#C7C7C7]">
            Sign in to manage project-scoped encrypted credentials for external
            API providers.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-4 py-2 text-xs font-semibold text-white"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-xl border border-white/10 px-4 py-2 text-xs text-white"
            >
              Create Account
            </Link>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Third-Party Provider Credentials
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Store and rotate your own API keys from external providers (OpenAI,
            OpenWeather, Stripe, DeepL, ExchangeRate-API, CoinGecko, etc.)
            encrypted per project with AES-256-GCM.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="credential-project-select"
            className="text-xs text-[#8C8C8C]"
          >
            Project:
          </label>
          <select
            id="credential-project-select"
            value={selectedProjectId ?? ""}
            onChange={(e) => setSelectedProjectId(e.target.value || null)}
            className="h-10 rounded-xl border border-white/[0.1] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
          >
            {projects.length === 0 ? (
              <option value="">No project yet</option>
            ) : (
              projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Security & Key Distinction Banner */}
      <GlassCard className="flex flex-wrap items-start justify-between gap-4 border-[#2F6BFF]/25 bg-[#2F6BFF]/[0.05] p-4 text-[12.5px]">
        <div className="flex items-start gap-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#2F6BFF]" />
          <div className="space-y-1 text-[#C7C7C7]">
            <p className="font-medium text-white">
              MASTER_API Key vs Third-Party Provider Credentials
            </p>
            <p className="text-[#9E9E9E]">
              Your client application authenticates to MASTER_API using a{" "}
              <Link href="/keys" className="text-[#2F6BFF] underline">
                MASTER_API Platform Key
              </Link>{" "}
              (<code className="font-mono text-xs">ma_live_...</code>). When your
              Unified API routes to a provider that requires its own key,
              MASTER_API decrypts that provider&apos;s project-scoped secret at
              execution time. Raw secrets are never re-displayed after saving.
            </p>
          </div>
        </div>
      </GlassCard>

      {statusMessage ? (
        <GlassCard className="border-emerald-400/25 bg-emerald-500/[0.06] px-4 py-3 text-[13px] text-emerald-200">
          {statusMessage}
        </GlassCard>
      ) : null}

      {errorMessage ? (
        <GlassCard className="border-rose-400/25 bg-rose-500/[0.06] px-4 py-3 text-[13px] text-rose-200">
          {errorMessage}
        </GlassCard>
      ) : null}

      {projects.length === 0 ? (
        <GlassCard className="p-6">
          <p className="text-[14px] text-white">Create a project first</p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Third-party provider keys are strictly isolated by project.
          </p>
          <Link
            href="/projects"
            className="mt-3 inline-flex rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-4 py-2 text-xs font-semibold text-white"
          >
            Go to Projects
          </Link>
        </GlassCard>
      ) : loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading project credential setup...</span>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((item) => {
            const isEditing = activeSlug === item.providerSlug;
            const isHighlighted = highlightedProvider === item.providerSlug;

            return (
              <GlassCard
                key={item.providerId}
                className={cn(
                  "flex flex-col justify-between p-5",
                  isHighlighted &&
                    "border-[#2F6BFF]/60 ring-1 ring-[#2F6BFF]/30"
                )}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-semibold text-white">
                          {item.providerName}
                        </h2>
                        <AccessTypeBadge accessType={item.accessType} />
                        <AuthTypeBadge
                          authenticationType={item.authenticationType}
                        />
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[#6E6E6E]">
                        slug: {item.providerSlug}
                      </p>
                    </div>

                    {!item.credentialRequired ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10.5px] text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        No Key Needed
                      </span>
                    ) : item.configuredInProject ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10.5px] text-emerald-300">
                        <ShieldCheck className="h-3 w-3" />
                        Configured ({item.maskedHint})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10.5px] text-amber-300">
                        <ShieldAlert className="h-3 w-3" />
                        Not Configured
                      </span>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[12px] text-[#A8A8A8]">
                    <p className="leading-relaxed">
                      {item.keyAcquisitionInstructions}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {item.officialSignupUrl ? (
                        <a
                          href={item.officialSignupUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#2F6BFF] hover:text-white"
                        >
                          <span>Get Official Key / Portal</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                      {item.documentationUrl ? (
                        <a
                          href={item.documentationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11.5px] text-[#8C8C8C] hover:text-white"
                        >
                          <span>Documentation</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                  </div>

                  {item.configuredInProject && item.lastRotatedAt ? (
                    <p className="font-mono text-[11px] text-[#8C8C8C]">
                      Label: {item.label ?? "Default"} · Last rotated:{" "}
                      {item.lastRotatedAt.slice(0, 10)}
                    </p>
                  ) : null}

                  {isEditing && item.credentialRequired ? (
                    <div className="space-y-2.5 rounded-xl border border-[#2F6BFF]/30 bg-[#0C0C10] p-3.5">
                      <input
                        type="text"
                        value={labelInput}
                        onChange={(e) => setLabelInput(e.target.value)}
                        placeholder={`Label (optional, e.g. ${item.providerName} Prod)`}
                        aria-label={`Credential label for ${item.providerName}`}
                        className="h-9 w-full rounded-lg border border-white/10 bg-[#151519] px-3 text-xs text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF] focus:outline-none"
                      />
                      <input
                        type="password"
                        value={secretInput}
                        onChange={(e) => setSecretInput(e.target.value)}
                        placeholder={`Paste your official ${item.providerName} API key / token...`}
                        aria-label={`API secret for ${item.providerName}`}
                        className="h-9 w-full rounded-lg border border-white/10 bg-[#151519] px-3 font-mono text-xs text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF] focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSlug(null);
                            setSecretInput("");
                            setLabelInput("");
                          }}
                          className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#8C8C8C] hover:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={saving || secretInput.trim().length < 4}
                          onClick={() => handleSaveSecret(item.providerSlug)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2F6BFF] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
                        >
                          {saving ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <KeyRound className="h-3.5 w-3.5" />
                          )}
                          <span>Encrypt & Save</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>

                {item.credentialRequired ? (
                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-white/[0.07] pt-3">
                    {item.configuredInProject && item.credentialId ? (
                      <>
                        <button
                          type="button"
                          disabled={revealingId === item.credentialId}
                          onClick={() =>
                            handleCopyKey(item.credentialId!, item.providerName)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-200 hover:bg-emerald-500/20"
                        >
                          {copiedId === item.credentialId ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {copiedId === item.credentialId ? "Copied" : "Copy Key"}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.credentialId}
                          onClick={() =>
                            handleDelete(item.credentialId!, item.providerName)
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-400/25 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveSlug(item.providerSlug);
                        setLabelInput(item.label ?? "");
                        setSecretInput("");
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2F6BFF]/35 bg-[#2F6BFF]/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F6BFF]/25"
                    >
                      {item.configuredInProject ? (
                        <>
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Rotate Key</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>Configure Key</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : null}
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
