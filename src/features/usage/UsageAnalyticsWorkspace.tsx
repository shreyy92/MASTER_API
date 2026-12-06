"use client";

import { Activity, Loader2, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AccessTypeBadge } from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import { fetchUsageSummary } from "@/services/backendApiService";
import type { UsageSummaryPayload } from "@/types/api";

export function UsageAnalyticsWorkspace({
  mode = "analytics",
}: {
  mode?: "analytics" | "history";
}) {
  const { user, projects } = useAuth();
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [data, setData] = useState<UsageSummaryPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setData(null);
      return;
    }
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchUsageSummary({
      projectId: selectedProjectId || undefined,
      limit: 100,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (!active) return;
        setData(null);
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load execution usage telemetry."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user, selectedProjectId]);

  const title =
    mode === "history" ? "Execution History" : "Usage & Analytics";
  const subtitle =
    mode === "history"
      ? "Inspect individual API gateway calls executed by your projects and API keys."
      : "Track real execution volume, success/failure counts, project usage, and API key activity.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            {subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {user && projects.length > 0 ? (
            <select
              aria-label="Filter usage by project"
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="h-10 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
            >
              <option value="">All Authorized Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : null}
          <Link
            href="/playground"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13px] font-medium text-white"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>API Playground</span>
          </Link>
        </div>
      </div>

      {!user ? (
        <GlassCard className="space-y-3 p-8 text-center">
          <Activity className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="text-[15px] font-medium text-white">
            Sign in to view execution telemetry
          </p>
          <p className="text-[13px] text-[#8C8C8C]">
            Execution logs and API key metrics are scoped strictly to your
            authenticated projects.
          </p>
          <div className="pt-2">
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-5 text-[13px] font-medium text-white"
            >
              Sign in
            </Link>
          </div>
        </GlassCard>
      ) : loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading execution telemetry...</span>
        </GlassCard>
      ) : errorMessage || !data ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Usage Telemetry Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            {errorMessage ?? "Backend unavailable."}
          </p>
        </GlassCard>
      ) : (
        <>
          {/* Summary Totals */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <GlassCard className="p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Total Executions
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-white">
                {data.totals.totalExecutions}
              </p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Successful
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-emerald-300">
                {data.totals.successfulExecutions}
              </p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Failed / Blocked
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-rose-300">
                {data.totals.failedExecutions}
              </p>
            </GlassCard>
            <GlassCard className="p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Avg Duration
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-white">
                {data.totals.averageDurationMs}ms
              </p>
            </GlassCard>
          </div>

          {mode === "analytics" ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <GlassCard className="space-y-3 p-5">
                <h2 className="text-[14.5px] font-semibold text-white">
                  Most-Used APIs
                </h2>
                {data.mostUsedApis.length === 0 ? (
                  <p className="text-[12.5px] text-[#6E6E6E]">
                    No API executions recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-[12.5px]">
                    {data.mostUsedApis.map((api) => (
                      <li
                        key={api.catalogSlug}
                        className="flex items-center justify-between border-b border-white/[0.06] pb-2"
                      >
                        <div>
                          <p className="font-medium text-white">{api.name}</p>
                          <p className="text-[11px] text-[#6E6E6E]">
                            {api.providerName}
                          </p>
                        </div>
                        <span className="font-mono text-white">
                          {api.count} calls
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </GlassCard>

              <GlassCard className="space-y-3 p-5">
                <h2 className="text-[14.5px] font-semibold text-white">
                  Usage by Project
                </h2>
                {data.usageByProject.length === 0 ? (
                  <p className="text-[12.5px] text-[#6E6E6E]">
                    No project activity recorded.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-[12.5px]">
                    {data.usageByProject.map((proj) => (
                      <li
                        key={proj.projectId}
                        className="flex items-center justify-between border-b border-white/[0.06] pb-2"
                      >
                        <span className="text-white">{proj.projectName}</span>
                        <span className="font-mono text-[#8C8C8C]">
                          {proj.count} ({proj.failedCount} failed)
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </GlassCard>

              <GlassCard className="space-y-3 p-5">
                <h2 className="text-[14.5px] font-semibold text-white">
                  Usage by API Key
                </h2>
                {data.usageByApiKey.length === 0 ? (
                  <p className="text-[12.5px] text-[#6E6E6E]">
                    No API key calls recorded.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-[12.5px]">
                    {data.usageByApiKey.map((key) => (
                      <li
                        key={key.apiKeyId}
                        className="flex items-center justify-between border-b border-white/[0.06] pb-2"
                      >
                        <div>
                          <p className="text-white">{key.keyName}</p>
                          <p className="font-mono text-[11px] text-[#6E6E6E]">
                            {key.keyPrefix}...
                          </p>
                        </div>
                        <span className="font-mono text-[#8C8C8C]">
                          {key.count} calls
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </GlassCard>
            </div>
          ) : null}

          <GlassCard className="space-y-3 p-5">
            <h2 className="text-[15px] font-semibold text-white">
              Recent Executions
            </h2>
            {data.recentExecutions.length === 0 ? (
              <p className="py-4 text-[13px] text-[#8C8C8C]">
                No API executions recorded yet. Use the API Playground or your{" "}
                <code className="font-mono text-white">ma_live_</code> key to
                run a request.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[740px] text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                      <th className="py-2 pr-4">API / Operation</th>
                      <th className="py-2 pr-4">Project / Key</th>
                      <th className="py-2 pr-4">Access</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Duration</th>
                      <th className="py-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {data.recentExecutions.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-4">
                          <p className="font-medium text-white">
                            {row.catalogName}
                          </p>
                          <p className="font-mono text-[11px] text-[#6E6E6E]">
                            {row.operation}
                          </p>
                        </td>
                        <td className="py-2.5 pr-4 text-[#8C8C8C]">
                          <p className="text-white">{row.projectName}</p>
                          <p className="font-mono text-[11px] text-[#6E6E6E]">
                            {row.apiKeyPrefix}...
                          </p>
                        </td>
                        <td className="py-2.5 pr-4">
                          <AccessTypeBadge accessType={row.accessType} />
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          <span
                            className={
                              row.status === "SUCCESS"
                                ? "text-emerald-300"
                                : "text-rose-300"
                            }
                          >
                            {row.status} ({row.httpStatus})
                          </span>
                          {row.errorCode ? (
                            <p className="text-[11px] text-[#6E6E6E]">
                              {row.errorCode}
                            </p>
                          ) : null}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-white">
                          {row.durationMs}ms
                        </td>
                        <td className="py-2.5 font-mono text-[11.5px] text-[#8C8C8C]">
                          {row.executedAt.slice(0, 19).replace("T", " ")}Z
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </>
      )}
    </div>
  );
}
