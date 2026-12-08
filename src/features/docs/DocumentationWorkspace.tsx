"use client";

import { BookOpen, GitBranch, KeyRound, ShieldAlert, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AccessTypeBadge } from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import {
  fetchExecutableCatalog,
  fetchRoutingCapabilities,
} from "@/services/backendApiService";
import type { ExecutableCatalogItem, RoutingCapabilityItem } from "@/types/api";

const ERROR_CODES: Array<{ code: string; status: string; meaning: string }> = [
  {
    code: "INVALID_API_KEY / API_KEY_REVOKED / API_KEY_EXPIRED",
    status: "401",
    meaning: "Bearer ma_live_ key is missing, invalid, revoked, or expired.",
  },
  {
    code: "INSUFFICIENT_SCOPE",
    status: "403",
    meaning:
      "API key lacks required execution/routing scope (api:execute or api:route).",
  },
  {
    code: "PAID_CONSENT_REQUIRED / OVERAGE_CONSENT_REQUIRED",
    status: "403",
    meaning:
      "Paid provider or exhausted/uncertain freemium quota blocked without explicit allowPaidProvider / allowPotentialOverage consent.",
  },
  {
    code: "UNSUPPORTED_CAPABILITY / NO_ELIGIBLE_PROVIDER",
    status: "400 / 422",
    meaning:
      "Capability is unsupported or no verified compatible provider satisfied allowlist/denylist, latency, health, and consent filters.",
  },
  {
    code: "UNSUPPORTED_OPERATION / INVALID_PARAMETERS",
    status: "400",
    meaning: "Unknown operation or invalid parameters against strict capability/operation Zod schemas.",
  },
  {
    code: "ALL_PROVIDERS_FAILED / PROVIDER_TIMEOUT",
    status: "502 / 504",
    meaning:
      "Selected provider and eligible fallback candidates failed or timed out within attempt limits.",
  },
  {
    code: "EXECUTION_LIMIT_EXCEEDED / PROVIDER_RATE_LIMITED",
    status: "429",
    meaning: "Per-key, per-provider gateway, or upstream rate limit reached.",
  },
  {
    code: "PROVIDER_NOT_CONFIGURED",
    status: "503",
    meaning: "Required server-side provider secret is not set in backend environment.",
  },
];

export function DocumentationWorkspace() {
  const [executableItems, setExecutableItems] = useState<ExecutableCatalogItem[]>([]);
  const [capabilities, setCapabilities] = useState<RoutingCapabilityItem[]>([]);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([fetchExecutableCatalog(), fetchRoutingCapabilities()])
      .then(([execRes, capRes]) => {
        if (!active) return;
        setExecutableItems(execRes.items);
        setCapabilities(capRes.items);
      })
      .catch(() => {
        if (active) {
          setOfflineNote(
            "Backend gateway is offline; start backend to inspect live capabilities and executable operations."
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            MASTER_API Gateway & Routing Documentation
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Developer reference for both Intelligent Capability Routing (
            <code className="font-mono text-white">POST /api/v1/route</code>) and
            Direct Execution (
            <code className="font-mono text-white">POST /api/v1/execute/:catalogSlug</code>
            ).
          </p>
        </div>

        <Link
          href="/playground"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13px] font-medium text-white"
        >
          <Terminal className="h-4 w-4" />
          <span>Open Smart Playground</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard className="space-y-3 p-6">
          <div className="flex items-center gap-2 text-white">
            <GitBranch className="h-4 w-4 text-[#2F6BFF]" />
            <h2 className="text-[16px] font-semibold">
              1. Intelligent Routing Endpoint
            </h2>
          </div>
          <p className="text-[13px] leading-relaxed text-[#8C8C8C]">
            Request a normalized capability and let MASTER_API select and rank
            compatible providers using{" "}
            <code className="font-mono text-white">LOWEST_COST</code>,{" "}
            <code className="font-mono text-white">HIGHEST_RELIABILITY</code>,{" "}
            <code className="font-mono text-white">LOWEST_LATENCY</code>,{" "}
            <code className="font-mono text-white">BALANCED</code>, or{" "}
            <code className="font-mono text-white">USER_PREFERRED</code>. Requires{" "}
            <code className="font-mono text-white">api:execute</code> or{" "}
            <code className="font-mono text-white">api:route</code> scope.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-3.5 font-mono text-[11.5px] text-emerald-200">
{`POST /api/v1/route
Authorization: Bearer ma_live_<prefix>_<secret>
{
  "capability": "weather.current",
  "parameters": { "latitude": 28.6139, "longitude": 77.209 },
  "preferences": { "accessPriority": "LOWEST_COST" },
  "consent": { "allowPaidProvider": false, "allowPotentialOverage": false },
  "fallback": { "enabled": true, "maxAttempts": 3 }
}`}
          </pre>
        </GlassCard>

        <GlassCard className="space-y-3 p-6">
          <div className="flex items-center gap-2 text-white">
            <ShieldAlert className="h-4 w-4 text-amber-300" />
            <h2 className="text-[16px] font-semibold">
              2. Eligibility, Consent & Policy-Aware Fallback
            </h2>
          </div>
          <ul className="space-y-2 text-[13px] leading-relaxed text-[#8C8C8C]">
            <li>
              <strong className="text-white">Priority Order:</strong>{" "}
              <code className="font-mono">PUBLIC_NO_KEY</code> →{" "}
              <code className="font-mono">FREE_TIER</code> →{" "}
              <code className="font-mono">FREEMIUM</code> →{" "}
              <code className="font-mono">PAID</code> (explicit consent required).{" "}
              <code className="font-mono">UNKNOWN</code> and unverified providers are excluded.
            </li>
            <li>
              <strong className="text-white">Overage Consent:</strong>{" "}
              Freemium providers approaching exhausted quotas or uncertain limits require{" "}
              <code className="font-mono">allowPotentialOverage: true</code>.
            </li>
            <li>
              <strong className="text-white">Safe Fallback:</strong>{" "}
              Triggers only for idempotent capabilities on transient failures (timeout, unavailable, 429, 5xx, circuit breaker open). Never bypasses auth, invalid params, or missing consent.
            </li>
          </ul>
        </GlassCard>
      </div>

      <GlassCard className="space-y-3 p-6">
        <div className="flex items-center gap-2 text-white">
          <KeyRound className="h-4 w-4 text-[#5A4CF5]" />
          <h2 className="text-[16px] font-semibold">
            3. Supported Routing Capabilities
          </h2>
        </div>
        {offlineNote ? (
          <p className="text-[13px] text-[#8C8C8C]">{offlineNote}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  <th className="py-2 pr-4">Capability</th>
                  <th className="py-2 pr-4">Parameters</th>
                  <th className="py-2">Compatible Providers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {capabilities.map((cap) => (
                  <tr key={cap.capability} className="align-top">
                    <td className="py-2.5 pr-4">
                      <p className="font-mono text-white">{cap.capability}</p>
                      <p className="mt-0.5 text-[11.5px] text-[#8C8C8C]">
                        {cap.description}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[11.5px] text-[#D4D4D4]">
                      {cap.parameters.length > 0
                        ? cap.parameters
                            .map((p) => `${p.name}${p.required ? "*" : ""} (${p.type})`)
                            .join(", ")
                        : "none"}
                    </td>
                    <td className="py-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {cap.compatibleProviders.map((cp) => (
                          <span
                            key={cp.catalogSlug}
                            className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-white"
                          >
                            {cp.providerSlug}
                            <AccessTypeBadge accessType={cp.accessType} />
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <GlassCard className="space-y-3 p-6">
        <div className="flex items-center gap-2 text-white">
          <BookOpen className="h-4 w-4 text-[#2F6BFF]" />
          <h2 className="text-[16px] font-semibold">
            4. Direct Execution Operations (`POST /api/v1/execute/:catalogSlug`)
          </h2>
        </div>
        {executableItems.length === 0 ? (
          <p className="text-[13px] text-[#8C8C8C]">
            {offlineNote ?? "No executable entries loaded."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  <th className="py-2 pr-4">Catalogue Slug</th>
                  <th className="py-2 pr-4">Access</th>
                  <th className="py-2">Operations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {executableItems.map((item) => (
                  <tr key={item.catalogSlug}>
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {item.catalogSlug}
                    </td>
                    <td className="py-2.5 pr-4">
                      <AccessTypeBadge accessType={item.accessType} />
                    </td>
                    <td className="py-2.5 font-mono text-[#D4D4D4]">
                      {item.operations.map((o) => o.operation).join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      <GlassCard className="space-y-3 p-6">
        <h2 className="text-[16px] font-semibold text-white">
          5. Unified Topic Endpoints & Provider Credentials
        </h2>
        <p className="text-[13px] text-[#8C8C8C]">
          Bundle multiple verified providers under{" "}
          <code className="font-mono text-white">/unified-apis</code> and invoke
          your custom topic gateway with a{" "}
          <code className="font-mono text-white">ma_live_...</code> key via{" "}
          <code className="font-mono text-[#2F6BFF]">
            POST /api/v1/unified/:topicSlug/:capability
          </code>
          . Manage encrypted project-scoped third-party keys at{" "}
          <code className="font-mono text-white">/credentials</code>.
        </p>
        <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-4 font-mono text-[12px] text-[#D4D4D4]">
{`curl -X POST http://localhost:4000/api/v1/unified/weather/weather.current \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer ma_live_YOUR_PROJECT_KEY" \\
  -d '{ "parameters": { "latitude": 40.7128, "longitude": -74.006 } }'`}
        </pre>
      </GlassCard>

      <GlassCard className="space-y-3 p-6">
        <h2 className="text-[16px] font-semibold text-white">
          6. Standardized Error Codes
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                <th className="py-2 pr-4">Error Code</th>
                <th className="py-2 pr-4">HTTP</th>
                <th className="py-2">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {ERROR_CODES.map((row) => (
                <tr key={row.code}>
                  <td className="py-2.5 pr-4 font-mono text-rose-200">
                    {row.code}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-white">
                    {row.status}
                  </td>
                  <td className="py-2.5 text-[#8C8C8C]">{row.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}
