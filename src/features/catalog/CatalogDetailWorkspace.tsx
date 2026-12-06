"use client";

import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
  VerificationBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError } from "@/lib/apiClient";
import { fetchCatalogEntryBySlug } from "@/services/backendApiService";
import type { CatalogEntryDetailItem } from "@/types/api";

function FieldValue({
  value,
  unknownText = "Not documented / Unknown",
  mono = false,
}: {
  value: string | null | undefined;
  unknownText?: string;
  mono?: boolean;
}) {
  if (!value) {
    return <span className="text-[#6E6E6E]">{unknownText}</span>;
  }
  return (
    <span className={mono ? "break-all font-mono text-[12.5px] text-white" : "text-white"}>
      {value}
    </span>
  );
}

export function CatalogDetailWorkspace({ slug }: { slug: string }) {
  const [entry, setEntry] = useState<CatalogEntryDetailItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchCatalogEntryBySlug(slug)
      .then((res) => {
        if (!active) return;
        setEntry(res);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load API catalogue entry."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="space-y-6">
      <Link
        href="/discovery"
        className="inline-flex items-center gap-2 text-[13px] font-medium text-[#8C8C8C] transition-colors hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to API Discovery</span>
      </Link>

      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading API details...</span>
        </GlassCard>
      ) : errorMessage || !entry ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            API Entry Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            {errorMessage ?? "Catalogue entry not found."}
          </p>
        </GlassCard>
      ) : (
        <div className="space-y-6">
          <GlassCard className="space-y-4 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-white">
                    {entry.name}
                  </h1>
                  <VerificationBadge status={entry.verificationStatus} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-[#8C8C8C]">
                  <span>Provider:</span>
                  <Link
                    href={`/providers/${entry.provider.slug}`}
                    className="font-medium text-white hover:text-[#2F6BFF]"
                  >
                    {entry.provider.name}
                  </Link>
                  <span className="text-[#6E6E6E]">·</span>
                  <span>Category:</span>
                  <Link
                    href={`/categories/${entry.category.slug}`}
                    className="font-medium text-white hover:text-[#2F6BFF]"
                  >
                    {entry.category.name}
                  </Link>
                </div>
                <p className="mt-3 max-w-3xl text-[14px] leading-relaxed text-[#8C8C8C]">
                  {entry.description || "No description documented."}
                </p>
              </div>

              {entry.documentationUrl ? (
                <a
                  href={entry.documentationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 py-2 text-[13px] font-medium text-white"
                >
                  <span>Official Documentation</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <AccessTypeBadge accessType={entry.accessType} />
              <AuthTypeBadge authenticationType={entry.authenticationType} />
              {entry.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-0.5 font-mono text-[11px] text-[#8C8C8C]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </GlassCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <GlassCard className="space-y-4 p-6">
              <h2 className="text-[16px] font-semibold text-white">
                Technical & Endpoint Specification
              </h2>
              <dl className="space-y-3 text-[13px]">
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Base URL</dt>
                  <dd className="mt-1">
                    <FieldValue value={entry.baseUrl} mono />
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Verified Endpoint & Method</dt>
                  <dd className="mt-1">
                    <FieldValue
                      value={
                        entry.endpointPath
                          ? `${entry.requestMethod ?? "GET"} ${entry.endpointPath}`
                          : null
                      }
                      mono
                    />
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Output Formats</dt>
                  <dd className="mt-1 font-mono text-[12.5px] text-white">
                    {entry.outputFormats.length > 0
                      ? entry.outputFormats.join(", ")
                      : "Not documented / Unknown"}
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">OpenAPI Specification</dt>
                  <dd className="mt-1">
                    {entry.openApiUrl ? (
                      <a
                        href={entry.openApiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 break-all font-mono text-[12px] text-[#2F6BFF] hover:text-white"
                      >
                        <span>{entry.openApiUrl}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : (
                      <span className="text-[#6E6E6E]">
                        Not published / Unknown
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#6E6E6E]">Capabilities</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {entry.capabilities.length > 0 ? (
                      entry.capabilities.map((cap) => (
                        <span
                          key={cap}
                          className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[12px] text-white"
                        >
                          {cap}
                        </span>
                      ))
                    ) : (
                      <span className="text-[#6E6E6E]">Not documented</span>
                    )}
                  </dd>
                </div>
              </dl>
            </GlassCard>

            <GlassCard className="space-y-4 p-6">
              <h2 className="text-[16px] font-semibold text-white">
                Access, Limits & Verification
              </h2>
              <dl className="space-y-3 text-[13px]">
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Rate Limits</dt>
                  <dd className="mt-1">
                    <FieldValue value={entry.rateLimit} />
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Free Tier / Public Allowance</dt>
                  <dd className="mt-1">
                    <FieldValue value={entry.freeTierLimit} />
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Pricing & Terms Summary</dt>
                  <dd className="mt-1">
                    <FieldValue value={entry.pricingDescription} />
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Usage Restrictions</dt>
                  <dd className="mt-1">
                    <FieldValue value={entry.usageRestrictions} unknownText="None specified / Check official terms" />
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Geographic Coverage</dt>
                  <dd className="mt-1 text-white">
                    {entry.supportedRegions.length > 0 ? (
                      entry.supportedRegions.join(", ")
                    ) : (
                      <span className="text-[#6E6E6E]">
                        Not explicitly documented / Unknown
                      </span>
                    )}
                  </dd>
                </div>
                <div className="border-b border-white/[0.06] pb-2.5">
                  <dt className="text-[#6E6E6E]">Terms & Privacy Policies</dt>
                  <dd className="mt-1 flex flex-wrap gap-4">
                    {entry.termsUrl ? (
                      <a
                        href={entry.termsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12.5px] text-[#2F6BFF] hover:text-white"
                      >
                        <span>Terms of Service</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-[#6E6E6E]">Terms: Unknown</span>
                    )}
                    {entry.privacyUrl ? (
                      <a
                        href={entry.privacyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12.5px] text-[#2F6BFF] hover:text-white"
                      >
                        <span>Privacy Policy</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div>
                    <dt className="text-[#6E6E6E]">Verification Source</dt>
                    <dd className="mt-1">
                      {entry.sourceUrl ? (
                        <a
                          href={entry.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[12.5px] text-[#2F6BFF] hover:text-white"
                        >
                          <span>Verified Source</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-[#6E6E6E]">Unverified</span>
                      )}
                    </dd>
                  </div>
                  <div className="text-right">
                    <dt className="text-[#6E6E6E]">Last Verified</dt>
                    <dd className="mt-1 font-mono text-[12.5px] text-white">
                      {entry.lastVerifiedAt
                        ? new Date(entry.lastVerifiedAt).toISOString().slice(0, 10)
                        : "Unverified"}
                    </dd>
                  </div>
                </div>
              </dl>
            </GlassCard>
          </div>
        </div>
      )}
    </div>
  );
}
