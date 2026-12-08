"use client";

import {
  ArrowDown,
  ArrowUp,
  Boxes,
  CheckCircle2,
  Copy,
  Edit3,
  KeyRound,
  Loader2,
  Play,
  Plus,
  Power,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  createUnifiedApi,
  deleteUnifiedApi,
  executeUnifiedEndpointWithApiKey,
  fetchExecutableCatalog,
  fetchUnifiedApis,
  previewUnifiedBuilder,
  updateUnifiedApi,
} from "@/services/backendApiService";
import type {
  ExecutableCatalogItem,
  RoutingStrategy,
  UnifiedApiConfigurationDto,
  UnifiedPreviewPayload,
  UnifiedRuntimeEnvelope,
} from "@/types/api";

const STRATEGIES: Array<{ value: RoutingStrategy; label: string; hint: string }> = [
  {
    value: "BALANCED",
    label: "Balanced (Free + Reliability + Latency)",
    hint: "Balance reliability, cost tier, latency, and quota headroom.",
  },
  {
    value: "LOWEST_COST",
    label: "Lowest Cost / Free First",
    hint: "Prioritize public no-key and free tiers before freemium or paid.",
  },
  {
    value: "HIGHEST_RELIABILITY",
    label: "Highest Reliability",
    hint: "Select the healthiest, highest-reliability provider first.",
  },
  {
    value: "LOWEST_LATENCY",
    label: "Lowest Latency",
    hint: "Prefer the fastest responding upstream provider.",
  },
  {
    value: "USER_PREFERRED",
    label: "Strict Priority Order",
    hint: "Try providers in the exact priority order configured below.",
  },
];

export function UnifiedApisWorkspace() {
  const { user, projects, selectedProjectId, setSelectedProjectId } = useAuth();

  const [configs, setConfigs] = useState<UnifiedApiConfigurationDto[]>([]);
  const [executableCatalog, setExecutableCatalog] = useState<
    ExecutableCatalogItem[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Builder state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [topicInput, setTopicInput] = useState("");
  const [slugInput, setSlugInput] = useState("");
  const [descriptionInput, setDescriptionInput] = useState("");
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [selectedCapabilities, setSelectedCapabilities] = useState<string[]>(
    []
  );
  const [strategy, setStrategy] = useState<RoutingStrategy>("LOWEST_COST");
  const [fallbackEnabled, setFallbackEnabled] = useState(true);
  const [maxFallbackAttempts, setMaxFallbackAttempts] = useState(2);
  const [allowPaidProviders, setAllowPaidProviders] = useState(false);
  const [allowPotentialOverage, setAllowPotentialOverage] = useState(false);

  const [preview, setPreview] = useState<UnifiedPreviewPayload | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Test Playground Modal / Inline state
  const [testTarget, setTestTarget] =
    useState<UnifiedApiConfigurationDto | null>(null);
  const [testCapability, setTestCapability] = useState("");
  const [testApiKey, setTestApiKey] = useState("");
  const [testParamsJson, setTestParamsJson] = useState(
    '{\n  "latitude": 40.7128,\n  "longitude": -74.006\n}'
  );
  const [testRunning, setTestRunning] = useState(false);
  const [testResult, setTestResult] = useState<UnifiedRuntimeEnvelope | null>(
    null
  );
  const [testError, setTestError] = useState<string | null>(null);

  // Check URL query params for preselected providers from Discovery
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldOpen = params.get("builder") === "1";
    const provs = (params.get("providers") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const topic = params.get("topic")?.trim() ?? "";

    if (shouldOpen || provs.length > 0) {
      setBuilderOpen(true);
      if (provs.length > 0) setSelectedSlugs(provs);
      if (topic) {
        setTopicInput(topic);
        setNameInput(`Unified ${topic}`);
      }
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [execRes, configsRes] = await Promise.all([
        fetchExecutableCatalog().catch(() => ({ items: [] })),
        user
          ? fetchUnifiedApis({
              projectId: selectedProjectId ?? undefined,
              limit: 50,
            })
          : Promise.resolve({
              items: [],
              pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
            }),
      ]);
      setExecutableCatalog(execRes.items);
      setConfigs(configsRes.items);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load Unified API configurations."
      );
    } finally {
      setLoading(false);
    }
  }, [user, selectedProjectId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Live preview of provider readiness and common/specific capabilities
  useEffect(() => {
    if (!builderOpen || !user || !selectedProjectId || selectedSlugs.length === 0) {
      setPreview(null);
      return;
    }

    let active = true;
    setPreviewLoading(true);
    previewUnifiedBuilder({
      projectId: selectedProjectId,
      catalogSlugs: selectedSlugs,
    })
      .then((res) => {
        if (!active) return;
        setPreview(res);
        // Auto-select available capabilities if user hasn't chosen any yet
        setSelectedCapabilities((prev) => {
          const validSet = new Set(
            res.availableCapabilities.map((c) => c.capability)
          );
          const filtered = prev.filter((c) => validSet.has(c));
          if (filtered.length > 0) return filtered;
          const common = res.availableCapabilities
            .filter((c) => c.isCommonAcrossSelected)
            .map((c) => c.capability);
          return common.length > 0
            ? common
            : res.availableCapabilities.map((c) => c.capability).slice(0, 3);
        });
      })
      .catch(() => {
        if (active) setPreview(null);
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });

    return () => {
      active = false;
    };
  }, [builderOpen, user, selectedProjectId, selectedSlugs]);

  const paidProviderSelected = useMemo(
    () => preview?.providers.some((p) => p.accessType === "PAID") ?? false,
    [preview]
  );

  function resetBuilder() {
    setEditingId(null);
    setNameInput("");
    setTopicInput("");
    setSlugInput("");
    setDescriptionInput("");
    setSelectedSlugs([]);
    setSelectedCapabilities([]);
    setStrategy("LOWEST_COST");
    setFallbackEnabled(true);
    setMaxFallbackAttempts(2);
    setAllowPaidProviders(false);
    setAllowPotentialOverage(false);
  }

  function startEdit(cfg: UnifiedApiConfigurationDto) {
    setEditingId(cfg.id);
    setBuilderOpen(true);
    setNameInput(cfg.name);
    setTopicInput(cfg.topic);
    setSlugInput(cfg.slug);
    setDescriptionInput(cfg.description ?? "");
    setSelectedSlugs(cfg.providers.map((p) => p.catalogSlug));
    setSelectedCapabilities(
      cfg.capabilities.filter((c) => c.enabled).map((c) => c.capability)
    );
    setStrategy(cfg.routingStrategy);
    setFallbackEnabled(cfg.fallbackEnabled);
    setMaxFallbackAttempts(cfg.maxFallbackAttempts);
    setAllowPaidProviders(cfg.allowPaidProviders);
    setAllowPotentialOverage(cfg.allowPotentialOverage);
  }

  function moveSlug(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= selectedSlugs.length) return;
    const copy = [...selectedSlugs];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setSelectedSlugs(copy);
  }

  async function handleSubmitBuilder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProjectId || selectedSlugs.length === 0 || selectedCapabilities.length === 0) {
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const providerPayload = selectedSlugs.map((catalogSlug, idx) => ({
        catalogSlug,
        priorityOrder: idx,
        enabled: true,
      }));

      if (editingId) {
        const res = await updateUnifiedApi(editingId, {
          name: nameInput.trim(),
          description: descriptionInput.trim() || null,
          providers: providerPayload,
          capabilities: selectedCapabilities,
          routingStrategy: strategy,
          fallbackEnabled,
          maxFallbackAttempts,
          allowPaidProviders,
          allowPotentialOverage,
        });
        setStatusMessage(
          `Updated Unified API "${res.unifiedApi.name}" (v${res.unifiedApi.version}).`
        );
      } else {
        const res = await createUnifiedApi({
          projectId: selectedProjectId,
          name: nameInput.trim() || `Unified ${topicInput.trim()}`,
          slug: slugInput.trim() || undefined,
          topic: topicInput.trim() || "Custom API",
          description: descriptionInput.trim() || undefined,
          providers: providerPayload,
          capabilities: selectedCapabilities,
          routingStrategy: strategy,
          fallbackEnabled,
          maxFallbackAttempts,
          allowPaidProviders,
          allowPotentialOverage,
        });
        setStatusMessage(
          `Created Unified API "${res.unifiedApi.name}" at /api/v1/unified/${res.unifiedApi.slug}/<capability>.`
        );
      }

      resetBuilder();
      setBuilderOpen(false);
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save Unified API configuration."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(cfg: UnifiedApiConfigurationDto) {
    try {
      const nextStatus = cfg.status === "ACTIVE" ? "DISABLED" : "ACTIVE";
      await updateUnifiedApi(cfg.id, { status: nextStatus });
      setStatusMessage(`Unified API "${cfg.name}" is now ${nextStatus}.`);
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to update status."
      );
    }
  }

  async function handleDelete(cfg: UnifiedApiConfigurationDto) {
    try {
      await deleteUnifiedApi(cfg.id);
      setStatusMessage(`Deleted Unified API "${cfg.name}".`);
      if (testTarget?.id === cfg.id) setTestTarget(null);
      await loadData();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to delete Unified API."
      );
    }
  }

  async function handleRunUnifiedTest() {
    if (!testTarget || !testCapability || !testApiKey.trim()) return;
    setTestRunning(true);
    setTestError(null);
    setTestResult(null);

    try {
      const parsed = JSON.parse(testParamsJson || "{}") as Record<
        string,
        unknown
      >;
      const res = await executeUnifiedEndpointWithApiKey({
        apiKey: testApiKey,
        topicSlug: testTarget.slug,
        capability: testCapability,
        parameters: parsed,
        consent: {
          allowPaidProvider: testTarget.allowPaidProviders,
          allowPotentialOverage: testTarget.allowPotentialOverage,
        },
      });
      setTestResult(res);
    } catch (err) {
      setTestError(
        err instanceof Error
          ? err.message
          : "Failed to invoke unified endpoint."
      );
    } finally {
      setTestRunning(false);
    }
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Unified API Builder
        </h1>
        <GlassCard className="p-6">
          <p className="text-[14px] text-[#C7C7C7]">
            Sign in to bundle multiple verified API providers into a single
            unified endpoint with automatic fallback, routing strategies, and
            normalized responses.
          </p>
          <div className="mt-4 flex gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-4 py-2 text-xs font-semibold text-white"
            >
              Sign In
            </Link>
            <Link
              href="/discovery"
              className="rounded-xl border border-white/10 px-4 py-2 text-xs text-white"
            >
              Explore APIs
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
            Unified API Builder & Management
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Combine multiple verified providers for a topic into one versioned
            MASTER_API unified endpoint with automatic fallback, circuit
            breakers, and project-scoped provider credentials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by project"
            value={selectedProjectId ?? ""}
            onChange={(e) => setSelectedProjectId(e.target.value || null)}
            className="h-10 rounded-xl border border-white/[0.1] bg-[#0E0E0E]/90 px-3 text-[13px] text-white"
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

          <button
            type="button"
            onClick={() => {
              if (builderOpen) {
                resetBuilder();
                setBuilderOpen(false);
              } else {
                resetBuilder();
                setBuilderOpen(true);
              }
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-4 text-xs font-semibold text-white shadow-lg"
          >
            <Plus className="h-4 w-4" />
            <span>{builderOpen ? "Close Builder" : "New Unified API"}</span>
          </button>
        </div>
      </div>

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

      {/* Interactive Unified API Builder Form */}
      {builderOpen ? (
        <GlassCard variant="elevated" className="space-y-5 p-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div className="flex items-center gap-2">
              <Boxes className="h-5 w-5 text-[#5A4CF5]" />
              <h2 className="text-base font-semibold text-white">
                {editingId ? "Edit Unified API" : "Build Unified Topic API"}
              </h2>
            </div>
            <Link
              href="/discovery"
              className="text-xs text-[#2F6BFF] hover:text-white"
            >
              Pick more providers in Discovery →
            </Link>
          </div>

          <form onSubmit={handleSubmitBuilder} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[#9E9E9E]">
                  Topic Domain *
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingId)}
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  placeholder="e.g. Weather, AI, Crypto"
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-sm text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9E9E9E]">
                  Unified API Name *
                </label>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Unified Weather Service"
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#9E9E9E]">
                  Endpoint Slug (optional)
                </label>
                <input
                  type="text"
                  disabled={Boolean(editingId)}
                  value={slugInput}
                  onChange={(e) => setSlugInput(e.target.value)}
                  placeholder="auto from topic (e.g. weather)"
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-sm text-white disabled:opacity-50"
                />
              </div>
            </div>

            {/* Step A: Select Executable Verified Providers */}
            <div>
              <p className="mb-2 text-xs font-medium text-white">
                1. Select Verified Executable Providers & Priority Order
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {executableCatalog.map((entry) => {
                  const checked = selectedSlugs.includes(entry.catalogSlug);
                  return (
                    <label
                      key={entry.catalogSlug}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors",
                        checked
                          ? "border-[#5A4CF5]/60 bg-[#5A4CF5]/10"
                          : "border-white/[0.08] bg-white/[0.02] hover:border-white/20"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedSlugs((prev) =>
                            checked
                              ? prev.filter((s) => s !== entry.catalogSlug)
                              : [...prev, entry.catalogSlug]
                          );
                        }}
                        className="mt-0.5 h-4 w-4 accent-[#5227FF]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-white">
                          {entry.providerName}
                        </p>
                        <p className="truncate font-mono text-[10.5px] text-[#8C8C8C]">
                          {entry.catalogSlug}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <AccessTypeBadge accessType={entry.accessType} />
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              {selectedSlugs.length > 0 ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-[#8C8C8C]">Priority:</span>
                  {selectedSlugs.map((slug, idx) => (
                    <span
                      key={slug}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#15151D] px-2.5 py-1 font-mono text-xs text-white"
                    >
                      <span className="text-[#2F6BFF]">#{idx + 1}</span>
                      <span>{slug}</span>
                      <button
                        type="button"
                        onClick={() => moveSlug(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${slug} higher`}
                        className="text-[#8C8C8C] hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSlug(idx, 1)}
                        disabled={idx === selectedSlugs.length - 1}
                        aria-label={`Move ${slug} lower`}
                        className="text-[#8C8C8C] hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Step B: Live Readiness & Common vs Specific Capabilities Preview */}
            {previewLoading ? (
              <div className="flex items-center gap-2 text-xs text-[#8C8C8C]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2F6BFF]" />
                <span>Inspecting selected providers & project credentials...</span>
              </div>
            ) : preview ? (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                  <p className="text-xs font-semibold text-white">
                    2. Provider Credential Readiness
                  </p>
                  {preview.providers.map((p) => (
                    <div
                      key={p.catalogSlug}
                      className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2 text-xs last:border-0 last:pb-0"
                    >
                      <div>
                        <span className="font-medium text-white">
                          {p.providerName}
                        </span>
                        <p className="text-[11px] text-[#8C8C8C]">
                          {p.missingCredentialReason ??
                            "Credentials ready for unified routing"}
                        </p>
                      </div>
                      {p.credentialsConfigured && p.executableInGateway ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready
                        </span>
                      ) : (
                        <Link
                          href={`/credentials?provider=${encodeURIComponent(p.providerSlug)}`}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10.5px] text-amber-200 hover:bg-amber-500/20"
                        >
                          <KeyRound className="h-3 w-3" />
                          Configure Key
                        </Link>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                  <p className="text-xs font-semibold text-white">
                    3. Unified Capabilities (Common vs Provider-Specific)
                  </p>
                  <div className="space-y-1.5">
                    {preview.availableCapabilities.map((cap) => {
                      const checked = selectedCapabilities.includes(
                        cap.capability
                      );
                      return (
                        <label
                          key={cap.capability}
                          className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-white/[0.03]"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedCapabilities((prev) =>
                                checked
                                  ? prev.filter((c) => c !== cap.capability)
                                  : [...prev, cap.capability]
                              )
                            }
                            className="mt-0.5 h-3.5 w-3.5 accent-[#2F6BFF]"
                          />
                          <div>
                            <span className="font-mono text-white">
                              {cap.capability}
                            </span>{" "}
                            <span
                              className={cn(
                                "ml-1 rounded px-1.5 py-0.5 font-mono text-[10px]",
                                cap.isCommonAcrossSelected
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-white/10 text-[#9E9E9E]"
                              )}
                            >
                              {cap.isCommonAcrossSelected
                                ? "Common"
                                : `Only: ${cap.supportedByProviders.join(", ")}`}
                            </span>
                            <p className="text-[11px] text-[#8C8C8C]">
                              {cap.description}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Step C: Strategy, Fallback & Paid Consent */}
            <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-[#9E9E9E]">
                  Routing Strategy
                </label>
                <select
                  value={strategy}
                  onChange={(e) =>
                    setStrategy(e.target.value as RoutingStrategy)
                  }
                  className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white"
                >
                  {STRATEGIES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 text-xs text-[#C7C7C7]">
                <label className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    checked={fallbackEnabled}
                    onChange={(e) => setFallbackEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#2F6BFF]"
                  />
                  <span>Enable Automatic Fallback</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-[#8C8C8C]">Max fallback attempts:</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={maxFallbackAttempts}
                    onChange={(e) =>
                      setMaxFallbackAttempts(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-8 w-16 rounded-lg border border-white/10 bg-[#0B0B0F] px-2 font-mono text-xs text-white"
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs text-[#C7C7C7]">
                <label className="flex items-start gap-2 pt-2">
                  <input
                    type="checkbox"
                    checked={allowPaidProviders}
                    onChange={(e) => setAllowPaidProviders(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-amber-400"
                  />
                  <span>
                    Allow Paid Providers{" "}
                    {paidProviderSelected ? (
                      <span className="text-amber-300">(Paid provider in list)</span>
                    ) : null}
                  </span>
                </label>
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={allowPotentialOverage}
                    onChange={(e) => setAllowPotentialOverage(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-amber-400"
                  />
                  <span>Allow Potential Quota Overage</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  resetBuilder();
                  setBuilderOpen(false);
                }}
                className="rounded-xl border border-white/10 px-4 py-2 text-xs text-[#8C8C8C] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  !selectedProjectId ||
                  selectedSlugs.length === 0 ||
                  selectedCapabilities.length === 0
                }
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Boxes className="h-3.5 w-3.5" />
                )}
                <span>
                  {editingId ? "Update Unified API" : "Create Unified API"}
                </span>
              </button>
            </div>
          </form>
        </GlassCard>
      ) : null}

      {/* Saved Unified APIs List */}
      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading Unified API configurations...</span>
        </GlassCard>
      ) : configs.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Boxes className="mx-auto h-9 w-9 text-[#6E6E6E]" />
          <p className="mt-3 text-[15px] font-medium text-white">
            No Unified APIs configured yet
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Search for a domain like &ldquo;Weather API&rdquo; in Discovery,
            select multiple providers, or click &ldquo;New Unified API&rdquo;
            above.
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-4">
          {configs.map((cfg) => (
            <GlassCard key={cfg.id} className="space-y-4 p-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-white">
                      {cfg.name}
                    </h2>
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-[#C7C7C7]">
                      v{cfg.version}
                    </span>
                    <span
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 font-mono text-[10.5px]",
                        cfg.status === "ACTIVE"
                          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                          : "border-white/10 bg-white/[0.04] text-[#8C8C8C]"
                      )}
                    >
                      {cfg.status}
                    </span>
                    <span className="rounded-full border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 px-2.5 py-0.5 font-mono text-[10.5px] text-blue-200">
                      {cfg.routingStrategy}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#8C8C8C]">
                    Topic: <span className="text-white">{cfg.topic}</span> ·
                    Slug:{" "}
                    <span className="font-mono text-white">{cfg.slug}</span> ·
                    Project:{" "}
                    <span className="text-white">{cfg.projectName}</span> ·
                    Fallback:{" "}
                    <span className="text-white">
                      {cfg.fallbackEnabled
                        ? `Enabled (max ${cfg.maxFallbackAttempts})`
                        : "Disabled"}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTestTarget(cfg);
                      setTestCapability(
                        cfg.capabilities.find((c) => c.enabled)?.capability ??
                          ""
                      );
                      const firstSample = cfg.endpoints[0]?.sampleBody.parameters;
                      if (firstSample) {
                        setTestParamsJson(JSON.stringify(firstSample, null, 2));
                      }
                      setTestResult(null);
                      setTestError(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2F6BFF]/20 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F6BFF]/35"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Test Endpoint</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(cfg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#C7C7C7] hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(cfg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#C7C7C7] hover:text-white"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>
                      {cfg.status === "ACTIVE" ? "Disable" : "Enable"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cfg)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/25 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Bound Providers & Readiness */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {cfg.providers.map((p, idx) => (
                  <div
                    key={p.catalogSlug}
                    className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-white">
                        #{idx + 1} {p.providerName}
                      </span>
                      {p.credentialsConfigured && p.executableInGateway ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <ShieldAlert className="h-3.5 w-3.5 text-amber-300" />
                      )}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      <AccessTypeBadge accessType={p.accessType} />
                      <AuthTypeBadge
                        authenticationType={p.authenticationType}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#8C8C8C]">
                      {p.missingCredentialReason ??
                        "Credentials ready for unified routing"}
                    </p>
                  </div>
                ))}
              </div>

              {/* Generated Endpoints & cURL Docs */}
              <div className="space-y-2 rounded-xl border border-white/[0.07] bg-[#0B0B0E]/80 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6E6E6E]">
                  Generated Unified Endpoints (Bearer MASTER_API Key required)
                </p>
                {cfg.endpoints.map((ep) => (
                  <div
                    key={ep.capability}
                    className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.05] py-1.5 last:border-0"
                  >
                    <div className="min-w-0">
                      <code className="font-mono text-xs text-[#2F6BFF]">
                        POST {ep.endpointPath}
                      </code>
                      <p className="text-[11px] text-[#8C8C8C]">
                        Capability: {ep.capability} — {ep.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigator.clipboard?.writeText(ep.curlExample)
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 font-mono text-[10.5px] text-[#C7C7C7] hover:text-white"
                    >
                      <Copy className="h-3 w-3" />
                      <span>Copy cURL</span>
                    </button>
                  </div>
                ))}
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      {/* Live Unified Endpoint Test Panel */}
      {testTarget ? (
        <GlassCard
          variant="elevated"
          className="space-y-4 border-[#2F6BFF]/40 p-6"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <div>
              <h3 className="text-base font-semibold text-white">
                Test Unified Endpoint: {testTarget.name}
              </h3>
              <p className="font-mono text-xs text-[#8C8C8C]">
                POST /api/v1/unified/{testTarget.slug}/{testCapability}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTestTarget(null)}
              className="rounded-lg border border-white/10 px-3 py-1 text-xs text-[#8C8C8C] hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#9E9E9E]">
                Capability
              </label>
              <select
                value={testCapability}
                onChange={(e) => {
                  const cap = e.target.value;
                  setTestCapability(cap);
                  const ep = testTarget.endpoints.find(
                    (item) => item.capability === cap
                  );
                  if (ep) {
                    setTestParamsJson(
                      JSON.stringify(ep.sampleBody.parameters, null, 2)
                    );
                  }
                }}
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-xs text-white"
              >
                {testTarget.capabilities
                  .filter((c) => c.enabled)
                  .map((c) => (
                    <option key={c.capability} value={c.capability}>
                      {c.capability}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#9E9E9E]">
                MASTER_API Project API Key (`ma_live_...`) *
              </label>
              <input
                type="password"
                value={testApiKey}
                onChange={(e) => setTestApiKey(e.target.value)}
                placeholder="Paste ma_live_... key belonging to this project"
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-[#9E9E9E]">
              Request Parameters JSON
            </label>
            <textarea
              rows={4}
              value={testParamsJson}
              onChange={(e) => setTestParamsJson(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-3 font-mono text-xs text-white"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={testRunning || !testApiKey.trim()}
              onClick={handleRunUnifiedTest}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
            >
              {testRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>Execute Unified Request</span>
            </button>
          </div>

          {testError ? (
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/10 p-3 text-xs text-rose-200">
              {testError}
            </div>
          ) : null}

          {testResult ? (
            <div className="space-y-2 rounded-xl border border-emerald-400/25 bg-[#090C10] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-300">
                  Routed via {testResult.meta.selectedProvider} (
                  {testResult.meta.catalogSlug})
                </span>
                <span className="font-mono text-[#9E9E9E]">
                  {testResult.meta.durationMs}ms · attempts:{" "}
                  {testResult.meta.attemptCount} · fallbackUsed:{" "}
                  {String(testResult.meta.fallbackUsed)}
                </span>
              </div>
              <pre className="max-h-72 overflow-auto rounded-lg bg-black/50 p-3 font-mono text-[11.5px] text-[#D4D4D4]">
                {JSON.stringify(testResult, null, 2)}
              </pre>
            </div>
          ) : null}
        </GlassCard>
      ) : null}
    </div>
  );
}
