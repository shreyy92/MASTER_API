"use client";

import { ArrowLeft, ExternalLink, Globe, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
  VerificationBadge,
} from "@/components/catalog/CatalogBadges";
import { CatalogApiCard } from "@/components/catalog/CatalogApiCard";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError } from "@/lib/apiClient";
import { fetchProviderBySlug } from "@/services/backendApiService";
import type { ApiProviderDetailItem } from "@/types/api";

export function ProviderDetailWorkspace({ slug }: { slug: string }) {
  const [provider, setProvider] = useState<ApiProviderDetailItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    fetchProviderBySlug(slug)
      .then((res) => {
        if (!active) return;
        setProvider(res);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load provider details."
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
          <span>Loading provider profile...</span>
        </GlassCard>
      ) : errorMessage || !provider ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Provider Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            {errorMessage ?? "Provider not found."}
          </p>
        </GlassCard>
      ) : (
        <>
          <GlassCard className="space-y-5 p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-white">
                    {provider.name}
                  </h1>
                  <VerificationBadge status={provider.verificationStatus} />
                </div>
                <p className="mt-2 max-w-3xl text-[14px] leading-relaxed text-[#8C8C8C]">
                  {provider.description || "No provider description recorded."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {provider.websiteUrl ? (
                  <a
                    href={provider.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2 text-[12.5px] font-medium text-white hover:border-[#5A4CF5]/40"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#8C8C8C]" />
                    <span>Website</span>
                  </a>
                ) : null}
                {provider.documentationUrl ? (
                  <a
                    href={provider.documentationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-3.5 py-2 text-[12.5px] font-medium text-white"
                  >
                    <span>Official Docs</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <AccessTypeBadge accessType={provider.accessType} />
              <AuthTypeBadge authenticationType={provider.authenticationType} />
              {provider.categories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/categories/${cat.slug}`}
                  className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 text-[11.5px] text-[#8C8C8C] hover:text-white"
                >
                  {cat.name}
                </Link>
              ))}
            </div>

            <dl className="grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-4 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-[11.5px] text-[#6E6E6E]">Base URL</dt>
                <dd className="mt-1 break-all font-mono text-[12.5px] text-white">
                  {provider.baseUrl}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6E6E6E]">Supported Regions</dt>
                <dd className="mt-1 text-white">
                  {provider.supportedRegions.length > 0
                    ? provider.supportedRegions.join(", ")
                    : "Unknown"}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6E6E6E]">Last Verified</dt>
                <dd className="mt-1 font-mono text-[12.5px] text-white">
                  {provider.lastVerifiedAt
                    ? new Date(provider.lastVerifiedAt).toISOString().slice(0, 10)
                    : "Unverified"}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] text-[#6E6E6E]">Legal & Terms</dt>
                <dd className="mt-1 flex flex-wrap gap-3 text-[12.5px]">
                  {provider.termsUrl ? (
                    <a
                      href={provider.termsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2F6BFF] hover:text-white"
                    >
                      Terms of Service
                    </a>
                  ) : (
                    <span className="text-[#6E6E6E]">Terms: Unknown</span>
                  )}
                  {provider.privacyUrl ? (
                    <a
                      href={provider.privacyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2F6BFF] hover:text-white"
                    >
                      Privacy
                    </a>
                  ) : null}
                </dd>
              </div>
            </dl>
          </GlassCard>

          <section className="space-y-4">
            <h2 className="text-[18px] font-semibold tracking-tight text-white">
              Registered APIs ({provider.apis.length})
            </h2>
            {provider.apis.length === 0 ? (
              <GlassCard className="p-8 text-center text-[13.5px] text-[#8C8C8C]">
                No individual catalogue entries registered for this provider yet.
              </GlassCard>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {provider.apis.map((api) => (
                  <CatalogApiCard key={api.id} entry={api} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
