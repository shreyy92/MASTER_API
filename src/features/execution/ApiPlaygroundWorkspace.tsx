"use client";

import {
  AlertTriangle,
  Check,
  Copy,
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
import {
  executeCatalogApi,
  fetchExecutableCatalog,
} from "@/services/backendApiService";
import type {
  ExecutableCatalogItem,
  ExecutableOperationSpec,
  ExecutionSuccessEnvelope,
} from "@/types/api";

function buildDefaultParams(
  operation: ExecutableOperationSpec | null
): Record<string, unknown> {
  if (!operation) return {};
  const obj: Record<string, unknown> = {};
  for (const p of operation.parameters) {
    obj[p.name] = p.example;
  }
  return obj;
}

export function ApiPlaygroundWorkspace() {
  const [catalog, setCatalog] = useState<ExecutableCatalogItem[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [selectedSlug, setSelectedSlug] = useState("");
  const [selectedOpName, setSelectedOpName] = useState("");
  const [paramEditorMode, setParamEditorMode] = useState<"form" | "json">("form");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [jsonBodyText, setJsonBodyText] = useState("{}");

  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [allowPaidConsent, setAllowPaidConsent] = useState(false);
  const [includeRaw, setIncludeRaw] = useState(false);

  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] = useState<ExecutionSuccessEnvelope | null>(null);
  const [execError, setExecError] = useState<{
    status: number;
    code: string;
    message: string;
    details?: unknown;
  } | null>(null);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingCatalog(true);
    setCatalogError(null);

    fetchExecutableCatalog()
      .then((res) => {
        if (!active) return;
        setCatalog(res.items);
        if (res.items.length > 0) {
          const first = res.items[0]!;
          setSelectedSlug(first.catalogSlug);
          const firstOp = first.operations[0] ?? null;
          setSelectedOpName(firstOp?.operation ?? "");
          const defaults = buildDefaultParams(firstOp);
          setJsonBodyText(JSON.stringify(defaults, null, 2));
          const asStrings: Record<string, string> = {};
          for (const [k, v] of Object.entries(defaults)) {
            asStrings[k] = String(v);
          }
          setFormValues(asStrings);
        }
      })
      .catch((err) => {
        if (!active) return;
        setCatalogError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load executable catalogue entries from backend."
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

  const selectedOperation = useMemo(
    () =>
      selectedEntry?.operations.find((op) => op.operation === selectedOpName) ??
      null,
    [selectedEntry, selectedOpName]
  );

  function handleSelectApi(slug: string) {
    setSelectedSlug(slug);
    setAllowPaidConsent(false);
    setExecResult(null);
    setExecError(null);
    const entry = catalog.find((item) => item.catalogSlug === slug) ?? null;
    const op = entry?.operations[0] ?? null;
    setSelectedOpName(op?.operation ?? "");
    const defaults = buildDefaultParams(op);
    setJsonBodyText(JSON.stringify(defaults, null, 2));
    const asStrings: Record<string, string> = {};
    for (const [k, v] of Object.entries(defaults)) {
      asStrings[k] = String(v);
    }
    setFormValues(asStrings);
  }

  function handleSelectOperation(opName: string) {
    setSelectedOpName(opName);
    setExecResult(null);
    setExecError(null);
    const op =
      selectedEntry?.operations.find((item) => item.operation === opName) ?? null;
    const defaults = buildDefaultParams(op);
    setJsonBodyText(JSON.stringify(defaults, null, 2));
    const asStrings: Record<string, string> = {};
    for (const [k, v] of Object.entries(defaults)) {
      asStrings[k] = String(v);
    }
    setFormValues(asStrings);
  }

  function buildParametersObject(): Record<string, unknown> {
    if (paramEditorMode === "json") {
      return JSON.parse(jsonBodyText) as Record<string, unknown>;
    }
    const out: Record<string, unknown> = {};
    if (!selectedOperation) return out;
    for (const spec of selectedOperation.parameters) {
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

  const exampleRequestPayload = useMemo(() => {
    let params: Record<string, unknown> = {};
    try {
      params =
        paramEditorMode === "json"
          ? (JSON.parse(jsonBodyText) as Record<string, unknown>)
          : Object.fromEntries(
              Object.entries(formValues)
                .filter(([, val]) => val.trim() !== "")
                .map(([k, val]) => {
                  const spec = selectedOperation?.parameters.find(
                    (p) => p.name === k
                  );
                  if (spec?.type === "number" && !Number.isNaN(Number(val))) {
                    return [k, Number(val)];
                  }
                  return [k, val];
                })
            );
    } catch {
      params = {};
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
    paramEditorMode,
    jsonBodyText,
    formValues,
    selectedOperation,
    selectedOpName,
    allowPaidConsent,
    includeRaw,
  ]);

  const curlSnippet = useMemo(() => {
    const endpoint = `${getApiBaseUrl()}/execute/${selectedSlug || "<catalog-slug>"}`;
    const bodyStr = JSON.stringify(exampleRequestPayload, null, 2);
    return `curl -X POST "${endpoint}" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ma_live_YOUR_API_KEY" \\\n  -d '${bodyStr}'`;
  }, [exampleRequestPayload, selectedSlug]);

  async function handleExecute() {
    setExecResult(null);
    setExecError(null);

    if (!apiKeyInput.trim()) {
      setExecError({
        status: 401,
        code: "API_KEY_MISSING",
        message:
          "Enter a valid MASTER_API key (ma_live_...) with the api:execute scope.",
      });
      return;
    }

    if (!selectedEntry || !selectedOperation) {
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
      const response = await executeCatalogApi(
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
      setExecResult(response);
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
              : "Unable to reach MASTER_API execution gateway.",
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
            API Execution Playground
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Execute verified catalogue APIs through MASTER_API using your{" "}
            <code className="font-mono text-white">ma_live_</code> key with
            normalized JSON output and usage telemetry.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/keys"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-[13px] font-medium text-white hover:border-[#2F6BFF]/50"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#2F6BFF]" />
            <span>Manage API Keys</span>
          </Link>
          <Link
            href="/docs"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 text-[13px] font-medium text-[#8C8C8C] hover:text-white"
          >
            <span>Gateway Docs</span>
          </Link>
        </div>
      </div>

      {loadingCatalog ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading executable catalogue entries...</span>
        </GlassCard>
      ) : catalogError ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Execution Gateway Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{catalogError}</p>
        </GlassCard>
      ) : catalog.length === 0 ? (
        <GlassCard className="p-8 text-center">
          <Terminal className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="mt-3 text-[15px] font-medium text-white">
            No executable catalogue entries seeded yet
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Run backend migrations and seed scripts to populate approved
            executable providers.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.1fr_1fr]">
          {/* Left Panel: Request Builder */}
          <GlassCard className="space-y-5 p-5 sm:p-6">
            <div className="space-y-1.5">
              <label
                htmlFor="exec-api-key"
                className="block text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
              >
                MASTER_API Key (Bearer · requires api:execute scope)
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
                Held in browser memory only during testing. Provider secrets stay
                strictly on the MASTER_API backend.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <label
                  htmlFor="exec-catalog-select"
                  className="block text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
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
                  className="block text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]"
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
                  This provider requires a server-side credential in backend{" "}
                  <code className="font-mono">.env</code> and is currently
                  unconfigured. Executing it will return{" "}
                  <code className="font-mono">PROVIDER_NOT_CONFIGURED</code>.
                </span>
              </div>
            ) : null}

            {/* Parameters Form or Raw JSON */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium uppercase tracking-wider text-[#8C8C8C]">
                  Operation Parameters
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
                        JSON.stringify(exampleRequestPayload.parameters, null, 2)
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
                  rows={5}
                  value={jsonBodyText}
                  onChange={(e) => setJsonBodyText(e.target.value)}
                  aria-label="Parameters JSON editor"
                  className="w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 p-3 font-mono text-[12.5px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                />
              ) : selectedOperation && selectedOperation.parameters.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {selectedOperation.parameters.map((param) => (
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
                      <p className="text-[11px] text-[#6E6E6E]">
                        {param.description}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5 text-[12.5px] text-[#8C8C8C]">
                  This operation requires no input parameters.
                </p>
              )}
            </div>

            {/* Consent & Raw Toggle */}
            <div className="space-y-2 border-t border-white/[0.07] pt-3 text-[12.5px]">
              <label className="flex cursor-pointer items-center gap-2 text-[#8C8C8C]">
                <input
                  type="checkbox"
                  checked={allowPaidConsent}
                  onChange={(e) => setAllowPaidConsent(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#0E0E0E]"
                />
                <span>
                  Explicit consent: <code className="font-mono text-white">allowPaidProvider</code>{" "}
                  (required only if executing a PAID provider)
                </span>
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[#8C8C8C]">
                <input
                  type="checkbox"
                  checked={includeRaw}
                  onChange={(e) => setIncludeRaw(e.target.checked)}
                  className="h-4 w-4 rounded border-white/20 bg-[#0E0E0E]"
                />
                <span>Include raw upstream provider payload in response</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                disabled={executing || !selectedEntry || !selectedOperation}
                onClick={handleExecute}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-5 text-[13.5px] font-medium text-white shadow-[0_8px_24px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-50"
              >
                {executing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                <span>{executing ? "Executing..." : "Execute API Request"}</span>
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

          {/* Right Panel: Normalized Response & Example */}
          <div className="space-y-5">
            <GlassCard className="space-y-4 p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                <h2 className="text-[15px] font-semibold text-white">
                  Normalized Gateway Response
                </h2>
                {execResult ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    200 OK · {execResult.meta.durationMs}ms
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

              {execResult ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 font-mono text-[11.5px] sm:grid-cols-3">
                    <div>
                      <span className="text-[#6E6E6E]">requestId</span>
                      <p className="truncate text-white">
                        {execResult.meta.requestId}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6E]">provider</span>
                      <p className="text-white">{execResult.meta.provider}</p>
                    </div>
                    <div>
                      <span className="text-[#6E6E6E]">cached</span>
                      <p className="text-white">
                        {String(execResult.meta.cached)}
                      </p>
                    </div>
                  </div>
                  <pre className="max-h-[360px] overflow-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-4 font-mono text-[12px] leading-relaxed text-emerald-100">
                    {JSON.stringify(execResult, null, 2)}
                  </pre>
                </div>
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
                  Select an API operation, provide your{" "}
                  <code className="font-mono text-white">ma_live_</code> API
                  key, and execute to inspect the live normalized envelope.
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
