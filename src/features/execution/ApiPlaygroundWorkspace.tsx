"use client";

import {
  AlertTriangle,
  Check,
  Copy,
  GitBranch,
  KeyRound,
  Loader2,
  Play,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
  VerificationBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError, getApiBaseUrl } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  executeCatalogApi,
  fetchExecutableCatalog,
  fetchRoutingCapabilities,
  routeCapabilityApi,
} from "@/services/backendApiService";
import type {
  ExecutableCatalogItem,
  ExecutableOperationSpec,
  ExecutionParameterSpec,
  ExecutionSuccessEnvelope,
  RouteSuccessEnvelope,
  RoutingCapabilityItem,
  RoutingStrategy,
} from "@/types/api";

function buildDefaultParams(
  params: ExecutionParameterSpec[]
): Record<string, unknown> {
  const obj: Record<string, unknown> = {};
  for (const p of params) {
    obj[p.name] = p.example;
  }
  return obj;
}

const ROUTING_STRATEGIES: Array<{
  value: RoutingStrategy;
  label: string;
  description: string;
}> = [
  {
    value: "LOWEST_COST",
    label: "Lowest Cost (Recommended)",
    description: "Prefers verified public/no-key and lowest-cost tiers first.",
  },
  {
    value: "HIGHEST_RELIABILITY",
    label: "Highest Reliability",
    description: "Weights observed provider success rates and circuit health.",
  },
  {
    value: "LOWEST_LATENCY",
    label: "Lowest Latency",
    description: "Weights measured gateway response duration.",
  },
  {
    value: "BALANCED",
    label: "Balanced",
    description: "Balances access cost, reliability, latency, and docs quality.",
  },
  {
    value: "USER_PREFERRED",
    label: "User Preferred",
    description: "Applies developer region/provider preferences within policy bounds.",
  },
];

export function ApiPlaygroundWorkspace() {
  const [playgroundMode, setPlaygroundMode] = useState<"route" | "direct">(
    "route"
  );

  // Catalog & Capabilities state
  const [catalog, setCatalog] = useState<ExecutableCatalogItem[]>([]);
  const [capabilities, setCapabilities] = useState<RoutingCapabilityItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Direct Execution state
  const [selectedSlug, setSelectedSlug] = useState("");
  const [selectedOpName, setSelectedOpName] = useState("");

  // Intelligent Routing state
  const [selectedCapability, setSelectedCapability] = useState("");
  const [strategy, setStrategy] = useState<RoutingStrategy>("LOWEST_COST");
  const [preferredProvider, setPreferredProvider] = useState("");
  const [preferredRegion, setPreferredRegion] = useState("");
  const [maxResponseTimeMs, setMaxResponseTimeMs] = useState("");
  const [allowlistText, setAllowlistText] = useState("");
  const [denylistText, setDenylistText] = useState("");
  const [fallbackEnabled, setFallbackEnabled] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [allowOverageConsent, setAllowOverageConsent] = useState(false);

  // Shared parameters & credentials state
  const [paramEditorMode, setParamEditorMode] = useState<"form" | "json">("form");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [jsonBodyText, setJsonBodyText] = useState("{}");

  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [allowPaidConsent, setAllowPaidConsent] = useState(false);
  const [includeRaw, setIncludeRaw] = useState(false);

  // Result / Error state
  const [executing, setExecuting] = useState(false);
  const [directResult, setDirectResult] =
    useState<ExecutionSuccessEnvelope | null>(null);
  const [routeResult, setRouteResult] = useState<RouteSuccessEnvelope | null>(
    null
  );
  const [execError, setExecError] = useState<{
    status: number;
    code: string;
    message: string;
    details?: unknown;
  } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  function syncParamDefaults(params: ExecutionParameterSpec[]) {
    const defaults = buildDefaultParams(params);
    setJsonBodyText(JSON.stringify(defaults, null, 2));
    const asStrings: Record<string, string> = {};
    for (const [k, v] of Object.entries(defaults)) {
      asStrings[k] = String(v);
    }
    setFormValues(asStrings);
  }

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    setCatalogError(null);

    Promise.all([fetchExecutableCatalog(), fetchRoutingCapabilities()])
      .then(([execRes, capRes]) => {
        if (!active) return;
        setCatalog(execRes.items);
        setCapabilities(capRes.items);

        if (execRes.items.length > 0) {
          const first = execRes.items[0]!;
          setSelectedSlug(first.catalogSlug);
          const firstOp = first.operations[0] ?? null;
          setSelectedOpName(firstOp?.operation ?? "");
        }

        if (capRes.items.length > 0) {
          const firstCap = capRes.items[0]!;
          setSelectedCapability(firstCap.capability);
          syncParamDefaults(firstCap.parameters);
        } else if (execRes.items[0]?.operations[0]) {
          syncParamDefaults(execRes.items[0].operations[0].parameters);
        }
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load executable catalogue and capabilities from backend."
        );
      })
      .finally(() => {
        if (active) setLoadingCatalog(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectedEntry = useMemo(
    () => catalog.find((item) => item.catalogSlug === selectedSlug) ?? null,
    [catalog, selectedSlug]
  );

  const selectedOperation: ExecutableOperationSpec | null = useMemo(
    () =>
      selectedEntry?.operations.find((op) => op.operation === selectedOpName) ??
      null,
    [selectedEntry, selectedOpName]
  );

  const selectedCapDef = useMemo(
    () =>
      capabilities.find((cap) => cap.capability === selectedCapability) ?? null,
    [capabilities, selectedCapability]
  );

  const activeParameters: ExecutionParameterSpec[] = useMemo(() => {
    if (playgroundMode === "route") {
      return selectedCapDef?.parameters ?? [];
    }
    return selectedOperation?.parameters ?? [];
  }, [playgroundMode, selectedCapDef, selectedOperation]);

  function handleModeSwitch(mode: "route" | "direct") {
    setPlaygroundMode(mode);
    setDirectResult(null);
    setRouteResult(null);
    setExecError(null);
    if (mode === "route" && selectedCapDef) {
      syncParamDefaults(selectedCapDef.parameters);
    } else if (mode === "direct" && selectedOperation) {
      syncParamDefaults(selectedOperation.parameters);
    }
  }

  function handleSelectCapability(capId: string) {
    setSelectedCapability(capId);
    setDirectResult(null);
    setRouteResult(null);
    setExecError(null);
    const cap = capabilities.find((c) => c.capability === capId);
    if (cap) syncParamDefaults(cap.parameters);
  }

  function handleSelectApi(slug: string) {
    setSelectedSlug(slug);
    setAllowPaidConsent(false);
    setDirectResult(null);
    setRouteResult(null);
    setExecError(null);
    const entry = catalog.find((item) => item.catalogSlug === slug) ?? null;
    const op = entry?.operations[0] ?? null;
    setSelectedOpName(op?.operation ?? "");
    syncParamDefaults(op?.parameters ?? []);
  }

  function handleSelectOperation(opName: string) {
    setSelectedOpName(opName);
    setDirectResult(null);
    setRouteResult(null);
    setExecError(null);
    const op =
      selectedEntry?.operations.find((item) => item.operation === opName) ?? null;
    syncParamDefaults(op?.parameters ?? []);
  }

  function buildParametersObject(): Record<string, unknown> {
    if (paramEditorMode === "json") {
      return JSON.parse(jsonBodyText) as Record<string, unknown>;
    }
    const out: Record<string, unknown> = {};
    for (const spec of activeParameters) {
      const raw = formValues[spec.name]?.trim() ?? "";
      if (!raw) continue;
      if (spec.type === "number") {
        const num = Number(raw);
        out[spec.name] = Number.isNaN(num) ? raw : num;
      } else if (spec.type === "boolean") {
        out[spec.name] = raw === "true";
      } else {
        out[spec.name] = raw;
      }
    }
    return out;
  }

  const parseCsvList = (txt: string) =>
    txt
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const previewRequestPayload = useMemo(() => {
    let params: Record<string, unknown> = {};
    try {
      params =
        paramEditorMode === "json"
          ? (JSON.parse(jsonBodyText) as Record<string, unknown>)
          : Object.fromEntries(
              Object.entries(formValues)
                .filter(([, val]) => val.trim() !== "")
                .map(([k, val]) => {
                  const spec = activeParameters.find((p) => p.name === k);
                  if (spec?.type === "number" && !Number.isNaN(Number(val))) {
                    return [k, Number(val)];
                  }
                  return [k, val];
                })
            );
    } catch {
      params = {};
    }

    if (playgroundMode === "route") {
      return {
        capability: selectedCapability || "weather.current",
        parameters: params,
        preferences: {
          accessPriority: strategy,
          ...(maxResponseTimeMs ? { maxResponseTimeMs: Number(maxResponseTimeMs) } : {}),
          ...(preferredRegion.trim() ? { preferredRegion: preferredRegion.trim() } : {}),
          ...(preferredProvider.trim()
            ? { preferredProviderSlug: preferredProvider.trim() }
            : {}),
          providerAllowlist: parseCsvList(allowlistText),
          providerDenylist: parseCsvList(denylistText),
        },
        consent: {
          allowPaidProvider: allowPaidConsent,
          allowPotentialOverage: allowOverageConsent,
        },
        fallback: {
          enabled: fallbackEnabled,
          maxAttempts,
        },
        ...(includeRaw ? { includeRaw: true } : {}),
      };
    }

    return {
      operation: selectedOpName || "operation-name",
      parameters: params,
      headers: {},
      consent: {
        allowPaidProvider: allowPaidConsent,
      },
      ...(includeRaw ? { includeRaw: true } : {}),
    };
  }, [
    playgroundMode,
    paramEditorMode,
    jsonBodyText,
    formValues,
    activeParameters,
    selectedCapability,
    strategy,
    maxResponseTimeMs,
    preferredRegion,
    preferredProvider,
    allowlistText,
    denylistText,
    allowPaidConsent,
    allowOverageConsent,
    fallbackEnabled,
    maxAttempts,
    selectedOpName,
    includeRaw,
  ]);

  const curlSnippet = useMemo(() => {
    const endpoint =
      playgroundMode === "route"
        ? `${getApiBaseUrl()}/route`
        : `${getApiBaseUrl()}/execute/${selectedSlug || "<catalog-slug>"}`;
    const bodyStr = JSON.stringify(previewRequestPayload, null, 2);
    return `curl -X POST "${endpoint}" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ma_live_YOUR_API_KEY" \\\n  -d '${bodyStr}'`;
  }, [playgroundMode, previewRequestPayload, selectedSlug]);

  async function handleExecute() {
    setDirectResult(null);
    setRouteResult(null);
    setExecError(null);

    if (!apiKeyInput.trim()) {
      setExecError({
        status: 401,
        code: "API_KEY_MISSING",
        message:
          "Enter a valid MASTER_API key (ma_live_...) with the api:execute or api:route scope.",
      });
      return;
    }

    let params: Record<string, unknown>;
    try {
      params = buildParametersObject();
    } catch {
      setExecError({
        status: 400,
        code: "INVALID_PARAMETERS",
        message: "Parameters JSON is malformed. Correct the JSON syntax and retry.",
      });
      return;
    }

    setExecuting(true);
    try {
      if (playgroundMode === "route") {
        if (!selectedCapDef) return;
        const maxLat = maxResponseTimeMs.trim()
          ? Number(maxResponseTimeMs.trim())
          : undefined;
        const res = await routeCapabilityApi(apiKeyInput, {
          capability: selectedCapDef.capability,
          parameters: params,
          preferences: {
            accessPriority: strategy,
            ...(maxLat && Number.isFinite(maxLat)
              ? { maxResponseTimeMs: maxLat }
              : {}),
            ...(preferredRegion.trim()
              ? { preferredRegion: preferredRegion.trim() }
              : {}),
            ...(preferredProvider.trim()
              ? { preferredProviderSlug: preferredProvider.trim() }
              : {}),
            providerAllowlist: parseCsvList(allowlistText),
            providerDenylist: parseCsvList(denylistText),
          },
          consent: {
            allowPaidProvider: allowPaidConsent,
            allowPotentialOverage: allowOverageConsent,
          },
          fallback: {
            enabled: fallbackEnabled,
            maxAttempts,
          },
          includeRaw,
        });
        setRouteResult(res);
      } else {
        if (!selectedEntry || !selectedOperation) return;
        const res = await executeCatalogApi(
          selectedEntry.catalogSlug,
          apiKeyInput,
          {
            operation: selectedOperation.operation,
            parameters: params,
            headers: {},
            consent: {
              allowPaidProvider: allowPaidConsent,
            },
            includeRaw,
          }
        );
        setDirectResult(res);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setExecError({
          status: err.status,
          code: err.code,
          message: err.message,
          details: err.details,
        });
      } else {
        setExecError({
          status: 503,
          code: "GATEWAY_UNREACHABLE",
          message:
            err instanceof Error
              ? err.message
              : "Unable to reach MASTER_API gateway.",
        });
      }
    } finally {
      setExecuting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Smart API Playground
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Switch between Intelligent Capability Routing (automatic provider
            selection & fallback) and Direct Catalogue Execution using your{" "}
            <code className="font-mono text-white">ma_live_</code> key.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#151515]/85 p-1">
            <button
              type="button"
              onClick={() => handleModeSwitch("route")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                playgroundMode === "route"
                  ? "bg-gradient-to-r from-[#2F6BFF]/35 to-[#5227FF]/35 text-white"
                  : "text-[#8C8C8C] hover:text-white"
              )}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>Intelligent Routing</span>
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch("direct")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                playgroundMode === "direct"
                  ? "bg-gradient-to-r from-[#2F6BFF]/35 to-[#5227FF]/35 text-white"
                  : "text-[#8C8C8C] hover:text-white"
              )}
            >
              <Terminal className="h-3.5 w-3.5" />
              <span>Direct Execution</span>
            </button>
          </div>

          <Link
            href="/keys"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-[13px] font-medium text-white hover:border-[#2F6BFF]/50"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#2F6BFF]" />
            <span>API Keys</span>
          </Link>
        </div>
      </div>

      {loadingCatalog ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading gateway capabilities and executable catalogue...</span>
        </GlassCard>
      ) : catalogError ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Gateway Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{catalogError}</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_1fr]">
          {/* Left Panel: Builder */}
          <GlassCard className="space-y-5 p-5 sm:p-6">
            <div className="space-y-1.5">
              <label
                htmlFor="exec-api-key"
                className="block text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
              >
                MASTER_API Key (Bearer · requires api:execute or api:route)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="exec-api-key"
                  type={showKey ? "text" : "password"}
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="ma_live_..."
                  autoComplete="off"
                  className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3.5 font-mono text-[13px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((prev) => !prev)}
                  className="h-11 shrink-0 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 text-[12px] text-[#8C8C8C] hover:text-white"
                >
                  {showKey ? "Hide" : "Show"}
                </button>
              </div>
              <p className="text-[11.5px] text-[#6E6E6E]">
                Held strictly in browser memory. Provider secrets stay on the backend.
              </p>
            </div>

            {playgroundMode === "route" ? (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="route-capability-select"
                      className="block text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
                    >
                      Capability
                    </label>
                    <select
                      id="route-capability-select"
                      value={selectedCapability}
                      onChange={(e) => handleSelectCapability(e.target.value)}
                      className="min-h-11 w-full min-w-0 truncate rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 py-2.5 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                    >
                      {capabilities.map((cap) => (
                        <option key={cap.capability} value={cap.capability}>
                          {cap.capability}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="route-strategy-select"
                      className="block text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
                    >
                      Routing Strategy
                    </label>
                    <select
                      id="route-strategy-select"
                      value={strategy}
                      onChange={(e) =>
                        setStrategy(e.target.value as RoutingStrategy)
                      }
                      className="min-h-11 w-full min-w-0 truncate rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 py-2.5 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                    >
                      {ROUTING_STRATEGIES.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedCapDef ? (
                  <div className="space-y-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-[12.5px]">
                    <p className="text-[#D4D4D4]">{selectedCapDef.description}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                        Compatible Providers:
                      </span>
                      {selectedCapDef.compatibleProviders.map((cp) => (
                        <span
                          key={cp.catalogSlug}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-black/30 px-2.5 py-0.5 text-[11px] text-white"
                        >
                          <span>{cp.providerName}</span>
                          <AccessTypeBadge accessType={cp.accessType} />
                          {!cp.credentialsConfigured ? (
                            <span className="text-amber-300">(unconfigured)</span>
                          ) : null}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {/* Preferences & Constraints */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="pref-allowlist"
                      className="block text-[11.5px] text-[#8C8C8C]"
                    >
                      Provider Allowlist (comma slugs, optional)
                    </label>
                    <input
                      id="pref-allowlist"
                      type="text"
                      value={allowlistText}
                      onChange={(e) => setAllowlistText(e.target.value)}
                      placeholder="open-meteo, openweathermap"
                      className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pref-denylist"
                      className="block text-[11.5px] text-[#8C8C8C]"
                    >
                      Provider Denylist (comma slugs, optional)
                    </label>
                    <input
                      id="pref-denylist"
                      type="text"
                      value={denylistText}
                      onChange={(e) => setDenylistText(e.target.value)}
                      placeholder="openweathermap"
                      className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pref-region"
                      className="block text-[11.5px] text-[#8C8C8C]"
                    >
                      Preferred Region / Max Latency (ms)
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="pref-region"
                        type="text"
                        value={preferredRegion}
                        onChange={(e) => setPreferredRegion(e.target.value)}
                        placeholder="Global"
                        className="h-10 w-1/2 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                      />
                      <input
                        type="number"
                        value={maxResponseTimeMs}
                        onChange={(e) => setMaxResponseTimeMs(e.target.value)}
                        placeholder="Max ms"
                        aria-label="Max response time in milliseconds"
                        className="h-10 w-1/2 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="pref-provider"
                      className="block text-[11.5px] text-[#8C8C8C]"
                    >
                      Preferred Provider / Fallback Attempts
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="pref-provider"
                        type="text"
                        value={preferredProvider}
                        onChange={(e) => setPreferredProvider(e.target.value)}
                        placeholder="open-meteo"
                        className="h-10 w-2/3 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={maxAttempts}
                        onChange={(e) =>
                          setMaxAttempts(
                            Math.min(5, Math.max(1, Number(e.target.value) || 1))
                          )
                        }
                        aria-label="Max fallback attempts"
                        className="h-10 w-1/3 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="exec-catalog-select"
                      className="block whitespace-nowrap text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
                    >
                      Approved API
                    </label>
                    <select
                      id="exec-catalog-select"
                      value={selectedSlug}
                      onChange={(e) => handleSelectApi(e.target.value)}
                      className="min-h-11 w-full min-w-0 truncate rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 py-2.5 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                    >
                      {catalog.map((item) => (
                        <option key={item.catalogSlug} value={item.catalogSlug}>
                          {item.name} ({item.providerName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <label
                      htmlFor="exec-operation-select"
                      className="block whitespace-nowrap text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
                    >
                      Supported Operation
                    </label>
                    <select
                      id="exec-operation-select"
                      value={selectedOpName}
                      onChange={(e) => handleSelectOperation(e.target.value)}
                      className="min-h-11 w-full min-w-0 truncate rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 py-2.5 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                    >
                      {(selectedEntry?.operations ?? []).map((op) => (
                        <option key={op.operation} value={op.operation}>
                          {op.label} ({op.operation})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {selectedEntry ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <AccessTypeBadge accessType={selectedEntry.accessType} />
                      <AuthTypeBadge
                        authenticationType={selectedEntry.authenticationType}
                      />
                      <VerificationBadge
                        status={selectedEntry.verificationStatus}
                      />
                    </div>
                    <span className="font-mono text-[11.5px] text-[#8C8C8C]">
                      POST /api/v1/execute/{selectedEntry.catalogSlug}
                    </span>
                  </div>
                ) : null}

                {selectedEntry && !selectedEntry.credentialsConfigured ? (
                  <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-[12.5px] text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Required server-side credential is unconfigured in backend{" "}
                      <code className="font-mono">.env</code>.
                    </span>
                  </div>
                ) : null}
              </>
            )}

            {/* Parameter Editor */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]">
                  {playgroundMode === "route"
                    ? "Capability Parameters"
                    : "Operation Parameters"}
                </span>
                <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#0E0E0E]/80 p-0.5 text-[11.5px]">
                  <button
                    type="button"
                    onClick={() => setParamEditorMode("form")}
                    className={`rounded-md px-2.5 py-1 ${
                      paramEditorMode === "form"
                        ? "bg-[#5A4CF5]/25 text-white"
                        : "text-[#8C8C8C]"
                    }`}
                  >
                    Form
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJsonBodyText(
                        JSON.stringify(
                          previewRequestPayload.parameters,
                          null,
                          2
                        )
                      );
                      setParamEditorMode("json");
                    }}
                    className={`rounded-md px-2.5 py-1 ${
                      paramEditorMode === "json"
                        ? "bg-[#5A4CF5]/25 text-white"
                        : "text-[#8C8C8C]"
                    }`}
                  >
                    JSON
                  </button>
                </div>
              </div>

              {paramEditorMode === "json" ? (
                <textarea
                  rows={4}
                  value={jsonBodyText}
                  onChange={(e) => setJsonBodyText(e.target.value)}
                  aria-label="Parameters JSON editor"
                  className="w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 p-3 font-mono text-[12.5px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                />
              ) : activeParameters.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeParameters.map((param) => (
                    <div key={param.name} className="space-y-1">
                      <label
                        htmlFor={`param-${param.name}`}
                        className="flex items-center justify-between text-[12px] text-[#8C8C8C]"
                      >
                        <span className="font-mono text-white">
                          {param.name}
                          {param.required ? " *" : ""}
                        </span>
                        <span className="text-[11px] text-[#6E6E6E]">
                          {param.type}
                        </span>
                      </label>
                      <input
                        id={`param-${param.name}`}
                        type="text"
                        value={formValues[param.name] ?? ""}
                        onChange={(e) =>
                          setFormValues((prev) => ({
                            ...prev,
                            [param.name]: e.target.value,
                          }))
                        }
                        placeholder={String(param.example)}
                        className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/85 px-3 font-mono text-[12.5px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-[12.5px] text-[#8C8C8C]">
                  No parameters required.
                </p>
              )}
            </div>

            {/* Consent & Fallback Toggles */}
            <div className="space-y-2 border-t border-white/[0.07] pt-3 text-[12.5px]">
              {playgroundMode === "route" ? (
                <>
                  <label className="flex cursor-pointer items-center gap-2 text-[#8C8C8C]">
                    <input
                      type="checkbox"
                      checked={fallbackEnabled}
                      onChange={(e) => setFallbackEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-white/20 bg-[#0E0E0E]"
                    />
                    <span>
                      Enable policy-aware automatic fallback on transient errors
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-[#8C8C8C]">
                    <input
                      type="checkbox"
                      checked={allowOverageConsent}
                      onChange={(e) =>
                        setAllowOverageConsent(e.target.checked)
                      }
                      className="h-4 w-4 rounded border-white/20 bg-[#0E0E0E]"
                    />
                    <span>
                      Consent: <code className="font-mono text-white">allowPotentialOverage</code>{" "}
                      (for exhausted/uncertain freemium quotas)
                    </span>
                  </label>
                </>
              ) : null}

              <label className="flex cursor-pointer items-center gap-2 text-[#8C8C8C]">
                <input
                  type="checkbox"
                  checked={allowPaidConsent}
                  onChange={(e) => setAllowPaidConsent(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#0E0E0E]"
                />
                <span>
                  Consent: <code className="font-mono text-white">allowPaidProvider</code>{" "}
                  (required only for PAID providers)
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[#8C8C8C]">
                <input
                  type="checkbox"
                  checked={includeRaw}
                  onChange={(e) => setIncludeRaw(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#0E0E0E]"
                />
                <span>Include raw upstream provider payload</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={executing}
                onClick={handleExecute}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-5 text-[13.5px] font-medium text-white shadow-[0_8px_24px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {executing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>
                  {executing
                    ? "Executing..."
                    : playgroundMode === "route"
                      ? "Route & Execute"
                      : "Execute Direct"}
                </span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard?.writeText(curlSnippet);
                  setCopiedSnippet(true);
                  setTimeout(() => setCopiedSnippet(false), 1800);
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.09] bg-white/[0.03] px-3.5 text-[12.5px] text-[#8C8C8C] hover:text-white"
              >
                {copiedSnippet ? (
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedSnippet ? "Copied cURL" : "Copy cURL"}</span>
              </button>
            </div>
          </GlassCard>

          {/* Right Panel: Output, Routing Explanation, Alternatives & cURL */}
          <div className="space-y-5">
            <GlassCard className="space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                <h2 className="text-[15px] font-semibold text-white">
                  {playgroundMode === "route"
                    ? "Routed Response & Decision"
                    : "Normalized Gateway Response"}
                </h2>
                {routeResult ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    200 OK · {routeResult.meta.selectedProvider} ·{" "}
                    {routeResult.meta.durationMs}ms
                  </span>
                ) : directResult ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    200 OK · {directResult.meta.durationMs}ms
                  </span>
                ) : execError ? (
                  <span className="rounded-full border border-rose-400/25 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[11px] text-rose-300">
                    HTTP {execError.status} · {execError.code}
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-[#6E6E6E]">
                    Idle
                  </span>
                )}
              </div>

              {routeResult ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 p-3.5 text-[12.5px] text-white">
                    <p className="font-semibold text-[#9EC1FF]">
                      Why {routeResult.meta.selectedProvider} was selected
                    </p>
                    <p className="mt-1 leading-relaxed text-[#E5E5E5]">
                      {routeResult.routing.reason}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 font-mono text-[11.5px] sm:grid-cols-4">
                    <div>
                      <span className="text-[#6E6E6E]">Provider</span>
                      <p className="truncate text-white">
                        {routeResult.meta.selectedProvider}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6E]">Fallback</span>
                      <p className="text-white">
                        {String(routeResult.meta.fallbackUsed)} (
                        {routeResult.meta.attemptCount}x)
                      </p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6E]">Access</span>
                      <p className="text-white">
                        {routeResult.meta.accessType}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6E]">Cost Class</span>
                      <p className="truncate text-white">
                        {routeResult.meta.costClassification}
                      </p>
                    </div>
                  </div>

                  {routeResult.routing.alternatives.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-[11.5px] font-medium uppercase tracking-wider text-[#6E6E6E]">
                        Alternatives Evaluated (
                        {routeResult.routing.alternativesConsidered})
                      </p>
                      <div className="space-y-1.5">
                        {routeResult.routing.alternatives.map((alt) => (
                          <div
                            key={alt.catalogSlug}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[12px]"
                          >
                            <span className="font-mono text-white">
                              {alt.providerSlug} ({alt.accessType})
                            </span>
                            <span className="text-[#8C8C8C]">{alt.reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <pre className="max-h-[300px] overflow-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-4 font-mono text-[12px] leading-relaxed text-emerald-100">
                    {JSON.stringify(routeResult, null, 2)}
                  </pre>
                </div>
              ) : directResult ? (
                <pre className="max-h-[360px] overflow-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-4 font-mono text-[12px] leading-relaxed text-emerald-100">
                  {JSON.stringify(directResult, null, 2)}
                </pre>
              ) : execError ? (
                <div className="space-y-2 rounded-xl border border-rose-400/25 bg-rose-500/10 p-4">
                  <p className="font-mono text-[12.5px] font-semibold text-rose-200">
                    {execError.code}
                  </p>
                  <p className="text-[13px] text-[#E5E5E5]">
                    {execError.message}
                  </p>
                  {execError.details ? (
                    <pre className="mt-2 overflow-auto rounded-lg bg-black/40 p-2.5 font-mono text-[11.5px] text-rose-200">
                      {JSON.stringify(execError.details, null, 2)}
                    </pre>
                  ) : null}
                </div>
              ) : (
                <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-[13px] text-[#8C8C8C]">
                  {playgroundMode === "route"
                    ? "Select a capability and strategy, provide your ma_live_ key, and click Route & Execute to test automatic provider selection."
                    : "Select an API operation, provide your ma_live_ key, and execute to inspect the live normalized envelope."}
                </p>
              )}
            </GlassCard>

            <GlassCard className="space-y-2.5 p-5">
              <h3 className="text-[13px] font-semibold text-white">
                Generated Request Example (cURL)
              </h3>
              <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#8C8C8C]">
                {curlSnippet}
              </pre>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  );
}
