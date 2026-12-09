"use client";

import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AuthRequiredGate } from "@/components/auth/AuthRequiredGate";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import {
  createApiKey,
  fetchApiKeys,
  revokeApiKey,
  rotateApiKey,
} from "@/services/backendApiService";
import type {
  ApiKeyMetadata,
  ApiKeyScope,
  ApiKeyStatus,
  CreatedApiKeyPayload,
} from "@/types/api";

const ALL_SCOPES: Array<{ id: ApiKeyScope; label: string; hint: string }> = [
  { id: "api:read", label: "api:read", hint: "Read catalog & provider metadata" },
  { id: "api:execute", label: "api:execute", hint: "Invoke direct & unified API execution" },
  { id: "api:route", label: "api:route", hint: "Invoke intelligent capability routing" },
  { id: "usage:read", label: "usage:read", hint: "Query usage metrics & logs" },
];

function statusTone(status: ApiKeyStatus) {
  if (status === "ACTIVE") return "success" as const;
  if (status === "REVOKED") return "error" as const;
  return "pending" as const;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ApiKeysWorkspace() {
  const { user, projects, selectedProjectId, loading: authLoading } = useAuth();

  const [keys, setKeys] = useState<ApiKeyMetadata[]>([]);
  const [loadingKeys, setLoadingKeys] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [expiresAtInput, setExpiresAtInput] = useState("");
  const [scopes, setScopes] = useState<ApiKeyScope[]>(["api:read", "api:execute"]);
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // One-time secret reveal modal state
  const [revealedSecret, setRevealedSecret] =
    useState<CreatedApiKeyPayload | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Revoke / Rotate confirmation target
  const [confirmAction, setConfirmAction] = useState<{
    type: "revoke" | "rotate";
    key: ApiKeyMetadata;
  } | null>(null);
  const [mutatingAction, setMutatingAction] = useState(false);

  const loadKeys = useCallback(async () => {
    if (!user) return;
    setLoadingKeys(true);
    setErrorMessage(null);
    try {
      const res = await fetchApiKeys();
      setKeys(res.items);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load API keys."
      );
    } finally {
      setLoadingKeys(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadKeys();
    }
  }, [user, loadKeys]);

  useEffect(() => {
    if (!projectId) {
      setProjectId(selectedProjectId ?? projects[0]?.id ?? "");
    }
  }, [projectId, selectedProjectId, projects]);

  if (authLoading) {
    return (
      <GlassCard className="flex items-center gap-3 p-6 text-[13.5px] text-[#8C8C8C]">
        <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
        <span>Loading session...</span>
      </GlassCard>
    );
  }

  if (!user) {
    return (
      <AuthRequiredGate
        title="Sign in to manage MASTER_API keys"
        description="MASTER_API access keys authenticate your applications to the platform. Sign in to generate, rotate, or revoke keys."
      />
    );
  }

  const toggleScope = (scope: ApiKeyScope) => {
    setScopes((prev) =>
      prev.includes(scope)
        ? prev.filter((item) => item !== scope)
        : [...prev, scope]
    );
  };

  const handleCreateSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (scopes.length === 0) {
      setErrorMessage("Select at least one permission scope.");
      return;
    }

    setErrorMessage(null);
    setFeedback(null);
    setSubmittingCreate(true);

    try {
      const expiresIso = expiresAtInput
        ? new Date(expiresAtInput).toISOString()
        : null;
      const created = await createApiKey({
        name: keyName.trim(),
        projectId,
        scopes,
        expiresAt: expiresIso,
      });

      setCreateOpen(false);
      setKeyName("");
      setExpiresAtInput("");
      setCopiedSecret(false);
      setRevealedSecret(created);
      await loadKeys();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to generate API key."
      );
    } finally {
      setSubmittingCreate(false);
    }
  };

  const handleCopyRawKey = async () => {
    if (!revealedSecret) return;
    await navigator.clipboard.writeText(revealedSecret.rawKey);
    setCopiedSecret(true);
  };

  const handleConfirmMutation = async () => {
    if (!confirmAction) return;
    setMutatingAction(true);
    setErrorMessage(null);
    setFeedback(null);

    try {
      if (confirmAction.type === "revoke") {
        await revokeApiKey(confirmAction.key.id);
        setFeedback(`API key "${confirmAction.key.name}" has been revoked.`);
      } else {
        const rotated = await rotateApiKey(confirmAction.key.id);
        setCopiedSecret(false);
        setRevealedSecret(rotated);
        setFeedback(
          `Rotated "${confirmAction.key.name}". The previous key was revoked immediately.`
        );
      }
      setConfirmAction(null);
      await loadKeys();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : `Failed to ${confirmAction.type} API key.`
      );
    } finally {
      setMutatingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            API Keys
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Generate and manage scoped <code className="font-mono text-white">ma_live_</code>{" "}
            keys used to authenticate requests to the MASTER_API platform. Complete
            secrets are shown once at creation and stored strictly as HMAC-SHA-256
            hashes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setErrorMessage(null);
            setCreateOpen(true);
          }}
          disabled={projects.length === 0}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 py-2 text-[13.5px] font-medium text-white shadow-[0_8px_24px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span>Create API Key</span>
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200"
        >
          {errorMessage}
        </div>
      ) : null}

      {feedback ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-4 py-3 text-[13px] text-emerald-200"
        >
          {feedback}
        </div>
      ) : null}

      {/* Keys Table / List */}
      <GlassCard className="overflow-hidden">
        {loadingKeys ? (
          <div className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
            <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
            <span>Loading your MASTER_API keys...</span>
          </div>
        ) : keys.length === 0 ? (
          <div className="p-10 text-center">
            <KeyRound className="mx-auto h-8 w-8 text-[#6E6E6E]" />
            <p className="mt-3 text-[15px] font-medium text-white">
              No MASTER_API keys yet
            </p>
            <p className="mt-1 text-[13px] text-[#8C8C8C]">
              Create your first scoped key to authenticate requests for a project.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {keys.map((keyItem) => {
              const isActive = keyItem.status === "ACTIVE";
              return (
                <div
                  key={keyItem.id}
                  className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="text-[15px] font-medium text-white">
                        {keyItem.name}
                      </span>
                      <StatusBadge
                        tone={statusTone(keyItem.status)}
                        label={keyItem.status}
                      />
                      <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[11.5px] text-[#8C8C8C]">
                        {keyItem.projectName}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#8C8C8C]">
                      <code className="rounded-md border border-white/[0.08] bg-[#0E0E0E]/70 px-2 py-0.5 font-mono text-[12px] text-white">
                        {keyItem.maskedKey}
                      </code>
                      <div className="flex flex-wrap gap-1.5">
                        {keyItem.scopes.map((scope) => (
                          <span
                            key={scope}
                            className="rounded-md border border-[#5A4CF5]/25 bg-[#5A4CF5]/10 px-1.5 py-0.5 font-mono text-[10.5px] text-blue-200"
                          >
                            {scope}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
                    <div className="grid grid-cols-3 gap-4 text-[11.5px]">
                      <div>
                        <span className="block text-[#6E6E6E]">Created</span>
                        <span className="font-mono text-[#8C8C8C]">
                          {formatDate(keyItem.createdAt)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#6E6E6E]">Last used</span>
                        <span className="font-mono text-[#8C8C8C]">
                          {formatDate(keyItem.lastUsedAt)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[#6E6E6E]">Expires</span>
                        <span className="font-mono text-[#8C8C8C]">
                          {formatDate(keyItem.expiresAt)}
                        </span>
                      </div>
                    </div>

                    {isActive ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({ type: "rotate", key: keyItem })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.03] px-3 text-[12px] font-medium text-white transition-colors hover:border-[#5A4CF5]/40"
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-[#2F6BFF]" />
                          <span>Rotate</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmAction({ type: "revoke", key: keyItem })
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 text-[12px] font-medium text-rose-200 transition-colors hover:bg-rose-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Revoke</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>

      {/* Create Key Modal */}
      {createOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-key-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <GlassCard variant="elevated" className="w-full max-w-md p-6">
            <div className="flex items-center justify-between">
              <h2
                id="create-key-title"
                className="text-[18px] font-semibold text-white"
              >
                Create MASTER_API Key
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#8C8C8C] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="new-key-name"
                  className="block text-[12.5px] font-medium text-[#8C8C8C]"
                >
                  Key name
                </label>
                <input
                  id="new-key-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={keyName}
                  onChange={(e) => setKeyName(e.target.value)}
                  placeholder="e.g. Production Edge Worker"
                  className="h-11 w-full rounded-xl border border-white/[0.10] bg-[#0E0E0E]/80 px-3.5 text-[14px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-key-project"
                  className="block text-[12.5px] font-medium text-[#8C8C8C]"
                >
                  Project
                </label>
                <select
                  id="new-key-project"
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  required
                  className="h-11 w-full rounded-xl border border-white/[0.10] bg-[#0E0E0E]/90 px-3.5 text-[14px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-key-expiry"
                  className="block text-[12.5px] font-medium text-[#8C8C8C]"
                >
                  Expiration date (optional)
                </label>
                <input
                  id="new-key-expiry"
                  type="datetime-local"
                  value={expiresAtInput}
                  onChange={(e) => setExpiresAtInput(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/[0.10] bg-[#0E0E0E]/80 px-3.5 text-[13.5px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-[12.5px] font-medium text-[#8C8C8C]">
                  Scopes
                </span>
                <div className="space-y-2">
                  {ALL_SCOPES.map((scope) => {
                    const checked = scopes.includes(scope.id);
                    return (
                      <label
                        key={scope.id}
                        className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#0E0E0E]/55 p-2.5"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleScope(scope.id)}
                          className="mt-0.5 h-4 w-4 accent-[#2F6BFF]"
                        />
                        <div className="text-[12.5px]">
                          <span className="font-mono font-medium text-white">
                            {scope.label}
                          </span>
                          <p className="text-[11.5px] text-[#8C8C8C]">
                            {scope.hint}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-10 rounded-xl border border-white/[0.09] px-4 text-[13px] text-[#8C8C8C] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13px] font-medium text-white"
                >
                  {submittingCreate ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>{submittingCreate ? "Generating..." : "Generate key"}</span>
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      ) : null}

      {/* One-Time Key Reveal Modal */}
      {revealedSecret ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reveal-key-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <GlassCard variant="elevated" className="w-full max-w-lg p-6">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="h-5 w-5 text-amber-400" />
              <h2
                id="reveal-key-title"
                className="text-[18px] font-semibold text-white"
              >
                Save your MASTER_API key now
              </h2>
            </div>

            <p className="mt-2.5 rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-[12.5px] leading-relaxed text-amber-200">
              {revealedSecret.securityNotice}
            </p>

            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.12] bg-[#0E0E0E]/90 p-3">
              <code className="min-w-0 flex-1 break-all font-mono text-[12.5px] text-white">
                {revealedSecret.rawKey}
              </code>
              <button
                type="button"
                onClick={handleCopyRawKey}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.06] px-3 text-[12px] font-medium text-white hover:bg-white/[0.12]"
              >
                {copiedSecret ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedSecret ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setRevealedSecret(null);
                  setCopiedSecret(false);
                }}
                className="h-10 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-5 text-[13px] font-medium text-white"
              >
                I have stored this key securely
              </button>
            </div>
          </GlassCard>
        </div>
      ) : null}

      {/* Revoke / Rotate Confirmation Modal */}
      {confirmAction ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-key-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <GlassCard variant="elevated" className="w-full max-w-md p-6">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              <h2
                id="confirm-key-title"
                className="text-[17px] font-semibold text-white"
              >
                {confirmAction.type === "revoke"
                  ? "Revoke API key?"
                  : "Rotate API key?"}
              </h2>
            </div>

            <p className="mt-2.5 text-[13px] leading-relaxed text-[#8C8C8C]">
              {confirmAction.type === "revoke"
                ? `Revoking "${confirmAction.key.name}" (${confirmAction.key.maskedKey}) will immediately reject all requests using this key. This cannot be undone.`
                : `Rotating "${confirmAction.key.name}" will issue a brand-new secret and revoke the current key (${confirmAction.key.maskedKey}) immediately.`}
            </p>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="h-10 rounded-xl border border-white/[0.09] px-4 text-[13px] text-[#8C8C8C] hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutatingAction}
                onClick={handleConfirmMutation}
                className={
                  confirmAction.type === "revoke"
                    ? "flex h-10 items-center gap-2 rounded-xl bg-rose-600 px-4 text-[13px] font-medium text-white hover:bg-rose-500"
                    : "flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13px] font-medium text-white"
                }
              >
                {mutatingAction ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                <span>
                  {confirmAction.type === "revoke"
                    ? "Confirm revoke"
                    : "Confirm rotate"}
                </span>
              </button>
            </div>
          </GlassCard>
        </div>
      ) : null}
    </div>
  );
}
