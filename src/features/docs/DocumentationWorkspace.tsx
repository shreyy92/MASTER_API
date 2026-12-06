"use client";

import { BookOpen, KeyRound, ShieldAlert, Terminal } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AccessTypeBadge } from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { fetchExecutableCatalog } from "@/services/backendApiService";
import type { ExecutableCatalogItem } from "@/types/api";

const ERROR_CODES: Array<{ code: string; status: string; meaning: string }> = [
  {
    code: "INVALID_API_KEY / API_KEY_REVOKED / API_KEY_EXPIRED",
    status: "401",
    meaning: "Bearer ma_live_ key is missing, unrecognized, revoked, or expired.",
  },
  {
    code: "INSUFFICIENT_SCOPE",
    status: "403",
    meaning: "API key does not include the required api:execute scope.",
  },
  {
    code: "PAID_CONSENT_REQUIRED",
    status: "403",
    meaning:
      "Paid catalogue entry blocked because consent.allowPaidProvider was false or omitted.",
  },
  {
    code: "PROVIDER_NOT_VERIFIED / CATALOG_ENTRY_NOT_APPROVED",
    status: "403",
    meaning: "Unapproved, inactive, UNKNOWN-tier, or unverified provider execution blocked.",
  },
  {
    code: "UNSUPPORTED_OPERATION / INVALID_PARAMETERS",
    status: "400",
    meaning: "Operation is not registered for that catalogue slug or parameters failed strict schema validation.",
  },
  {
    code: "EXECUTION_LIMIT_EXCEEDED / PROVIDER_RATE_LIMITED",
    status: "429",
    meaning: "Per-key, per-provider gateway, or upstream rate limit reached.",
  },
  {
    code: "PROVIDER_NOT_CONFIGURED",
    status: "503",
    meaning: "Required server-side provider credential is not set in backend environment.",
  },
  {
    code: "PROVIDER_TIMEOUT",
    status: "504",
    meaning: "Upstream provider exceeded the configured request timeout.",
  },
];

export function DocumentationWorkspace() {
  const [executableItems, setExecutableItems] = useState<ExecutableCatalogItem[]>([]);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchExecutableCatalog()
      .then((res) => {
        if (active) setExecutableItems(res.items);
      })
      .catch(() => {
        if (active) {
          setOfflineNote(
            "Backend gateway is offline; start backend + database to load live registered operations."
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
            MASTER_API Gateway Documentation
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Developer reference for unified API execution, authentication with{" "}
            <code className="font-mono text-white">ma_live_</code> keys, paid
            consent rules, normalized envelopes, and error codes.
          </p>
        </div>

        <Link
          href="/playground"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13px] font-medium text-white"
        >
          <Terminal className="h-4 w-4" />
          <span>Open API Playground</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard className="space-y-3 p-6">
          <div className="flex items-center gap-2 text-white">
            <KeyRound className="h-4 w-4 text-[#2F6BFF]" />
            <h2 className="text-[16px] font-semibold">
              1. Authentication & Scopes
            </h2>
          </div>
          <p className="text-[13px] leading-relaxed text-[#8C8C8C]">
            Authenticate every execution call with a project-scoped{" "}
            <code className="font-mono text-white">ma_live_</code> Bearer token
            carrying the <code className="font-mono text-white">api:execute</code>{" "}
            scope. Provider credentials remain strictly on the MASTER_API server.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-3.5 font-mono text-[12px] text-emerald-200">
{`POST /api/v1/execute/:catalogSlug
Authorization: Bearer ma_live_<key_prefix>_<secret>
Content-Type: application/json`}
          </pre>
        </GlassCard>

        <GlassCard className="space-y-3 p-6">
          <div className="flex items-center gap-2 text-white">
            <ShieldAlert className="h-4 w-4 text-amber-300" />
            <h2 className="text-[16px] font-semibold">
              2. Paid-Provider Consent & Limits
            </h2>
          </div>
          <p className="text-[13px] leading-relaxed text-[#8C8C8C]">
            MASTER_API rejects execution against <code className="font-mono">PAID</code>{" "}
            catalogue entries unless <code className="font-mono text-white">consent.allowPaidProvider</code>{" "}
            is explicitly set to <code className="font-mono">true</code>. Requests to{" "}
            <code className="font-mono">UNKNOWN</code> or unverified providers are blocked.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-3.5 font-mono text-[12px] text-[#D4D4D4]">
{`{
  "operation": "current-weather",
  "parameters": { "latitude": 28.6139, "longitude": 77.2090 },
  "headers": {},
  "consent": { "allowPaidProvider": false }
}`}
          </pre>
        </GlassCard>
      </div>

      <GlassCard className="space-y-3 p-6">
        <div className="flex items-center gap-2 text-white">
          <BookOpen className="h-4 w-4 text-[#5A4CF5]" />
          <h2 className="text-[16px] font-semibold">
            3. Standardized Execution Response
          </h2>
        </div>
        <pre className="overflow-x-auto rounded-xl border border-white/[0.07] bg-[#0B0B0B] p-4 font-mono text-[12px] text-sky-200">
{`{
  "success": true,
  "data": {
    "latitude": 28.625,
    "longitude": 77.25,
    "temperature": 29.4,
    "windSpeed": 12.1
  },
  "meta": {
    "requestId": "req_a1b2c3d4e5f60708",
    "provider": "open-meteo",
    "catalogSlug": "open-meteo-weather-forecast",
    "operation": "current-weather",
    "accessType": "PUBLIC_NO_KEY",
    "authenticationType": "NONE",
    "executedAt": "2026-12-06T12:00:00.000Z",
    "durationMs": 148,
    "retryCount": 0,
    "cached": false
  },
  "error": null
}`}
        </pre>
      </GlassCard>

      <GlassCard className="space-y-3 p-6">
        <h2 className="text-[16px] font-semibold text-white">
          4. Supported Executable Operations
        </h2>
        {offlineNote ? (
          <p className="text-[13px] text-[#8C8C8C]">{offlineNote}</p>
        ) : executableItems.length === 0 ? (
          <p className="text-[13px] text-[#8C8C8C]">
            No executable operations loaded from backend yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  <th className="py-2 pr-4">Catalogue Slug</th>
                  <th className="py-2 pr-4">Access</th>
                  <th className="py-2 pr-4">Operations</th>
                  <th className="py-2">Example Parameters</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {executableItems.map((item) => (
                  <tr key={item.catalogSlug} className="align-top">
                    <td className="py-2.5 pr-4 font-mono text-white">
                      {item.catalogSlug}
                    </td>
                    <td className="py-2.5 pr-4">
                      <AccessTypeBadge accessType={item.accessType} />
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-[#D4D4D4]">
                      {item.operations.map((o) => o.operation).join(", ")}
                    </td>
                    <td className="py-2.5 font-mono text-[11.5px] text-[#8C8C8C]">
                      {item.operations
                        .map((o) =>
                          `${o.operation}: ${o.parameters
                            .map((p) => `${p.name}=${String(p.example)}`)
                            .join(", ") || "none"}`
                        )
                        .join(" | ")}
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
          5. Standardized Error Codes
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
