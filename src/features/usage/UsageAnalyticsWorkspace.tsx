"use client";

import { Activity, GitBranch, HeartPulse, Loader2, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AccessTypeBadge } from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiClientError } from "@/lib/apiClient";
import {
  fetchProviderHealth,
  fetchRoutingAnalytics,
  fetchUsageSummary,
} from "@/services/backendApiService";
import type {
  ProviderHealthOverviewItem,
  RoutingAnalyticsPayload,
  UsageSummaryPayload,
} from "@/types/api";

function healthBadgeStyle(state: ProviderHealthOverviewItem["healthState"]): string {
  switch (state) {
    case "HEALTHY":
      return "border-emerald-400/25 bg-emerald-400/10 text-emerald-300";
    case "DEGRADED":
      return "border-amber-400/25 bg-amber-400/10 text-amber-300";
    case "UNAVAILABLE":
      return "border-rose-400/25 bg-rose-500/10 text-rose-300";
    case "UNKNOWN":
    default:
      return "border-white/10 bg-white/[0.04] text-[#8C8C8C]";
  }
}

export function UsageAnalyticsWorkspace({
  mode = "analytics",
}: {
  mode?: "analytics" | "history";
}) {
  const { user, projects } = useAuth();
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [data, setData] = useState<UsageSummaryPayload | null>(null);
  const [routingData, setRoutingData] =
    useState<RoutingAnalyticsPayload | null>(null);
  const [healthItems, setHealthItems] = useState<ProviderHealthOverviewItem[]>(
    []
  );
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchProviderHealth()
      .then((res) => {
        if (active) setHealthItems(res.items);
      })
      .catch(() => {
        // Primary fetch surfaces availability
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setData(null);
      setRoutingData(null);
      return;
    }
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    Promise.all([
      fetchUsageSummary({
        projectId: selectedProjectId || undefined,
        limit: 100,
      }),
      fetchRoutingAnalytics({
        projectId: selectedProjectId || undefined,
        limit: 100,
      }),
    ])
      .then(([usageRes, routeRes]) => {
        if (!active) return;
        setData(usageRes);
        setRoutingData(routeRes);
      })
      .catch((err) => {
        if (!active) return;
        setData(null);
        setRoutingData(null);
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load execution and routing telemetry."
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
    mode === "history"
      ? "Execution & Routing History"
      : "Usage, Routing & Provider Health";
  const subtitle =
    mode === "history"
      ? "Inspect direct API executions and intelligent routing/fallback attempts across your projects."
      : "Monitor real API consumption, routing decisions, fallback rates, documented quotas, and provider circuit breakers.";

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

      {/* Public Provider Health & Quota Overview */}
      {mode === "analytics" && healthItems.length > 0 ? (
        <GlassCard className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-white">
              <HeartPulse className="h-4 w-4 text-[#2F6BFF]" />
              <h2 className="text-[15px] font-semibold">
                Provider Health, Circuit Breakers & Quotas
              </h2>
            </div>
            <span className="font-mono text-[11px] text-[#6E6E6E]">
              Derived strictly from observed gateway executions
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  <th className="py-2 pr-4">Provider</th>
                  <th className="py-2 pr-4">Health & Circuit</th>
                  <th className="py-2 pr-4">Observed Latency & Rate</th>
                  <th className="py-2 pr-4">Documented Quota / Usage</th>
                  <th className="py-2">Last Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {healthItems.map((item) => (
                  <tr key={item.providerId}>
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-white">
                        {item.providerName}
                      </p>
                      <AccessTypeBadge accessType={item.accessType} />
                    </td>
                    <td className="space-y-1 py-2.5 pr-4">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[11px] ${healthBadgeStyle(item.healthState)}`}
                      >
                        {item.healthState}
                      </span>
                      <p className="font-mono text-[11px] text-[#8C8C8C]">
                        Circuit: {item.circuitBreakerState}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#8C8C8C]">
                      <p>
                        {item.totalObservations === 0
                          ? "No observations yet"
                          : `${Math.round((item.successRate ?? 0) * 100)}% ok (${item.totalObservations} calls)`}
                      </p>
                      <p className="text-[11px] text-[#6E6E6E]">
                        Avg Latency:{" "}
                        {item.averageLatencyMs !== null
                          ? `${item.averageLatencyMs}ms`
                          : "UNKNOWN"}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 text-[#8C8C8C]">
                      <p className="font-mono text-[11.5px] text-white">
                        {item.quota.documentedQuotaAmount !== null
                          ? `${item.quota.remainingEstimatedQuota} / ${item.quota.documentedQuotaAmount} (${item.quota.quotaPeriod})`
                          : "Quota limit UNKNOWN"}
                      </p>
                      <p className="text-[11px] text-[#6E6E6E]">
                        {item.quota.certainty} · {item.quota.internalObservedUsage}{" "}
                        observed
                      </p>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-[#8C8C8C]">
                      <p>
                        OK:{" "}
                        {item.lastSuccessAt
                          ? item.lastSuccessAt.slice(0, 19).replace("T", " ")
                          : "Never"}
                      </p>
                      <p>
                        Fail:{" "}
                        {item.lastFailureAt
                          ? item.lastFailureAt.slice(0, 19).replace("T", " ")
                          : "None"}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      ) : null}

      {!user ? (
        <GlassCard className="space-y-3 p-8 text-center">
          <Activity className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="text-[15px] font-medium text-white">
            Sign in to view project execution & routing telemetry
          </p>
          <p className="text-[13px] text-[#8C8C8C]">
            Execution logs, routing analytics, and fallback trails are scoped
            strictly to your authorized projects.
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
          <span>Loading execution and routing telemetry...</span>
        </GlassCard>
      ) : errorMessage || !data ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Telemetry Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            {errorMessage ?? "Backend unavailable."}
          </p>
        </GlassCard>
      ) : (
        <>
          {/* Summary Totals */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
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
                Routed Requests
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#9EC1FF]">
                {routingData?.totals.totalRoutedRequests ?? 0}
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
                Fallbacks Triggered
              </p>
              <p className="mt-1 font-mono text-2xl font-semibold text-amber-300">
                {routingData?.totals.fallbackCount ?? 0}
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
                  Most-Selected Providers & APIs
                </h2>
                {data.mostUsedApis.length === 0 ? (
                  <p className="text-[12.5px] text-[#6E6E6E]">
                    No executions recorded yet.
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
                  Routing Strategy Distribution
                </h2>
                {!routingData || routingData.strategyDistribution.length === 0 ? (
                  <p className="text-[12.5px] text-[#6E6E6E]">
                    No routed requests recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-2.5 text-[12.5px]">
                    {routingData.strategyDistribution.map((s) => (
                      <li
                        key={s.strategy}
                        className="flex items-center justify-between border-b border-white/[0.06] pb-2"
                      >
                        <span className="font-mono text-white">{s.strategy}</span>
                        <span className="font-mono text-[#8C8C8C]">
                          {s.count} runs
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </GlassCard>
            </div>
          ) : null}

          {/* Routing History Table */}
          <GlassCard className="space-y-3 p-5">
            <div className="flex items-center gap-2 text-white">
              <GitBranch className="h-4 w-4 text-[#5A4CF5]" />
              <h2 className="text-[15px] font-semibold">
                Intelligent Routing History
              </h2>
            </div>
            {!routingData || routingData.recentRoutedRequests.length === 0 ? (
              <p className="py-3 text-[13px] text-[#8C8C8C]">
                No routed requests recorded yet. Try Intelligent Routing mode in{" "}
                <Link href="/playground" className="text-[#2F6BFF] hover:underline">
                  API Playground
                </Link>
                .
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                      <th className="py-2 pr-4">Capability / Request ID</th>
                      <th className="py-2 pr-4">Selected Provider</th>
                      <th className="py-2 pr-4">Strategy</th>
                      <th className="py-2 pr-4">Status / Fallback</th>
                      <th className="py-2 pr-4">Duration</th>
                      <th className="py-2">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {routingData.recentRoutedRequests.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-4">
                          <p className="font-mono text-white">{r.capability}</p>
                          <p className="font-mono text-[11px] text-[#6E6E6E]">
                            {r.requestId}
                          </p>
                        </td>
                        <td className="py-2.5 pr-4 text-white">
                          {r.selectedProviderName ?? r.selectedProvider ?? "None"}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[#8C8C8C]">
                          {r.strategy}
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          <span
                            className={
                              r.status === "SUCCESS"
                                ? "text-emerald-300"
                                : "text-rose-300"
                            }
                          >
                            {r.status}
                          </span>
                          <p className="text-[11px] text-[#6E6E6E]">
                            Attempts: {r.attemptCount} · Fallback:{" "}
                            {r.fallbackUsed ? "Yes" : "No"}
                          </p>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-white">
                          {r.totalDurationMs}ms
                        </td>
                        <td className="py-2.5 font-mono text-[11.5px] text-[#8C8C8C]">
                          {r.executedAt.slice(0, 19).replace("T", " ")}Z
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>

          {/* Direct Execution History Table */}
          <GlassCard className="space-y-3 p-5">
            <h2 className="text-[15px] font-semibold text-white">
              Recent Provider Executions
            </h2>
            {data.recentExecutions.length === 0 ? (
              <p className="py-4 text-[13px] text-[#8C8C8C]">
                No API executions recorded yet.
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
