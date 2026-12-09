"use client";

import { motion } from "framer-motion";
import {
  Award,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CategoryIcon } from "@/components/catalog/CategoryIcon";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError } from "@/lib/apiClient";
import { formatApiCount } from "@/lib/format";
import {
  discoverCategoryTopic,
  fetchApiCategories,
  refreshCategoryDiscovery,
  refreshDiscoveryBatch,
} from "@/services/backendApiService";
import type { ApiCategoryItem } from "@/types/api";

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "Not yet scanned";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Not yet scanned";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export function CategoriesWorkspace() {
  const [categories, setCategories] = useState<ApiCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [topicInput, setTopicInput] = useState("");
  const [discoveringTopic, setDiscoveringTopic] = useState(false);
  const [batchRefreshing, setBatchRefreshing] = useState(false);
  const [refreshingSlug, setRefreshingSlug] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const res = await fetchApiCategories({ limit: 50 });
      setCategories(res.items);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to load categories from backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const filteredCategories = useMemo(() => {
    const q = topicInput.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.description ?? "").toLowerCase().includes(q)
    );
  }, [categories, topicInput]);

  async function handleDiscoverTopic(e?: React.FormEvent) {
    e?.preventDefault();
    const topic = topicInput.trim();
    if (!topic) return;
    setDiscoveringTopic(true);
    setStatusBanner(null);
    setErrorMessage(null);
    try {
      const report = await discoverCategoryTopic({ topic, limit: 8, verifyUrls: true });
      await loadCategories();
      if (report.addedCount > 0) {
        setStatusBanner(
          `Discovered and persisted ${report.addedCount} validated APIs for "${report.categoryName}" (skipped ${report.skippedDuplicateCount} duplicates).`
        );
      } else if (report.updatedCount > 0) {
        setStatusBanner(
          `Checked external sources for "${report.categoryName}" and re-validated ${report.updatedCount} existing providers.`
        );
      } else {
        setStatusBanner(
          `No verified external APIs matched "${topic}" yet. Try another keyword.`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Dynamic category discovery failed."
      );
    } finally {
      setDiscoveringTopic(false);
    }
  }

  async function handleBatchRefresh() {
    setBatchRefreshing(true);
    setStatusBanner(null);
    setErrorMessage(null);
    try {
      const result = await refreshDiscoveryBatch({
        maxCategories: 4,
        minApisPerCategory: 3,
        verifyUrls: true,
        ensureExpansionCategories: true,
      });
      await loadCategories();
      setStatusBanner(
        `Refreshed ${result.categoriesProcessed} categories: added ${result.totalAddedApis} newly discovered APIs and re-validated ${result.totalUpdatedApis} existing entries.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to run batch discovery refresh."
      );
    } finally {
      setBatchRefreshing(false);
    }
  }

  async function handleRefreshSingleCategory(
    e: React.MouseEvent,
    slug: string,
    name: string
  ) {
    e.preventDefault();
    e.stopPropagation();
    setRefreshingSlug(slug);
    setStatusBanner(null);
    try {
      const res = await refreshCategoryDiscovery(slug);
      await loadCategories();
      const added = res.refresh.ingestion?.addedCount ?? 0;
      const checked = res.refresh.urlValidation.checkedCount;
      setStatusBanner(
        `Refreshed "${name}": +${added} newly discovered APIs, ${checked} URL checks completed.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : `Failed to refresh "${name}".`
      );
    } finally {
      setRefreshingSlug(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Categories
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Self-updating API ecosystem across core domains and dynamically
            discovered categories. Empty categories populate automatically from
            verified directories.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleBatchRefresh()}
          disabled={batchRefreshing}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#2F6BFF]/25 disabled:opacity-50"
        >
          {batchRefreshing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          <span>Discover New APIs</span>
        </button>
      </div>

      <GlassCard className="p-4">
        <form
          onSubmit={(e) => void handleDiscoverTopic(e)}
          className="flex flex-wrap items-center gap-3"
        >
          <label className="relative flex min-w-[240px] flex-1 items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6E6E6E]" />
            <input
              type="search"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Filter or discover ANY category (e.g. Cybersecurity, Machine Learning, Healthcare, Sports)..."
              className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 pl-10 pr-3 text-[13px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={discoveringTopic || topicInput.trim().length < 2}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#5A4CF5]/45 bg-[#5A4CF5]/20 px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#5A4CF5]/30 disabled:opacity-45"
          >
            {discoveringTopic ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Discover Category</span>
          </button>
        </form>
      </GlassCard>

      {statusBanner ? (
        <GlassCard className="border-emerald-400/25 bg-emerald-500/[0.06] p-3.5 text-[13px] text-emerald-200">
          {statusBanner}
        </GlassCard>
      ) : null}

      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading API categories & coverage telemetry...</span>
        </GlassCard>
      ) : errorMessage ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Categories Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
        </GlassCard>
      ) : filteredCategories.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Layers className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="mt-3 text-[15px] font-medium text-white">
            {topicInput.trim()
              ? `No existing category matches "${topicInput.trim()}"`
              : "No categories seeded yet"}
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            {topicInput.trim()
              ? "Click Discover Category above to search verified external API directories and automatically create & populate this domain."
              : "Run the backend Prisma seed script or click Discover New APIs to populate categories."}
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredCategories.map((category, idx) => {
            const cov = category.coverage;
            const totalApis = cov?.totalDiscoveredApis ?? category.apiCount;
            const verifiedCount =
              (cov?.verifiedApis ?? 0) + (cov?.partiallyVerifiedApis ?? 0);
            const freeNoKey = cov?.freeNoKeyApis ?? 0;
            const freeTier = cov?.freeTierApis ?? 0;
            const paid = cov?.paidApis ?? 0;
            const lastUpdated = cov?.lastDiscoveryUpdate ?? category.lastDiscoveryAt;

            return (
              <motion.div
                key={category.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  delay: idx * 0.03,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <div className="group relative rounded-2xl pt-3">
                  <div className="relative z-10 ml-3 h-3 w-24 rounded-t-lg border-x border-t border-white/[0.08] bg-[#1B1B1B]/90 transition-colors duration-200 group-hover:border-[#5A4CF5]/40 group-hover:bg-[#222222]" />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-2.5 z-0 h-8 rounded-t-xl border border-white/[0.06] bg-gradient-to-r from-[#2F6BFF]/15 via-[#5A4CF5]/15 to-[#5227FF]/10 opacity-75 transition-transform duration-200 group-hover:-translate-y-1 group-hover:opacity-100"
                  />
                  <div className="relative z-20 flex min-h-[224px] flex-col justify-between rounded-2xl rounded-tl-xl border border-white/[0.08] bg-[#151515]/[0.85] p-4 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.35)] transition-all duration-200 group-hover:border-[#5A4CF5]/40 group-hover:bg-[#191919]/[0.90]">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.09] bg-gradient-to-br from-[#2F6BFF]/[0.18] via-[#5A4CF5]/[0.14] to-[#5227FF]/[0.18] text-white">
                            <CategoryIcon
                              name={category.icon}
                              className="h-4 w-4 text-[#2F6BFF] transition-colors group-hover:text-white"
                            />
                          </div>
                          <div>
                            <Link
                              href={`/categories/${category.slug}`}
                              className="line-clamp-1 text-[15px] font-medium tracking-tight text-white hover:text-[#7DA8FF]"
                            >
                              {category.name}
                            </Link>
                            <p className="text-[11px] text-[#6E6E6E]">
                              Updated: {formatShortDate(lastUpdated)}
                            </p>
                          </div>
                        </div>

                        <span className="tabular-nums rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-[#B8C0D4]">
                          {formatApiCount(totalApis)}
                        </span>
                      </div>

                      <p className="line-clamp-2 text-[12.5px] leading-snug text-[#8C8C8C]">
                        {category.description ||
                          "Explore registered and discovered APIs in this domain."}
                      </p>

                      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/[0.06] bg-black/25 p-2 text-center">
                        <div>
                          <span className="block font-mono text-[12px] font-semibold text-white">
                            {verifiedCount}
                          </span>
                          <span className="text-[10px] text-[#6E6E6E]">
                            Verified
                          </span>
                        </div>
                        <div>
                          <span className="block font-mono text-[12px] font-semibold text-emerald-300">
                            {freeNoKey}
                          </span>
                          <span className="text-[10px] text-[#6E6E6E]">
                            No-Key
                          </span>
                        </div>
                        <div>
                          <span className="block font-mono text-[12px] font-semibold text-[#9BC0FF]">
                            {freeTier}
                          </span>
                          <span className="text-[10px] text-[#6E6E6E]">
                            Free Tier
                          </span>
                        </div>
                        <div>
                          <span className="block font-mono text-[12px] font-semibold text-amber-200">
                            {paid}
                          </span>
                          <span className="text-[10px] text-[#6E6E6E]">Paid</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11.5px]">
                      <div className="flex items-center gap-3">
                        <Link
                          href={`/categories/${category.slug}`}
                          className="font-medium text-[#7DA8FF] hover:text-white"
                        >
                          View All Providers
                        </Link>
                        <Link
                          href={`/categories/${category.slug}?view=recommend`}
                          className="inline-flex items-center gap-1 text-[#B8C0D4] hover:text-white"
                        >
                          <Award className="h-3 w-3 text-[#5A4CF5]" />
                          <span>Best APIs</span>
                        </Link>
                      </div>

                      <button
                        type="button"
                        disabled={refreshingSlug === category.slug}
                        onClick={(e) =>
                          void handleRefreshSingleCategory(
                            e,
                            category.slug,
                            category.name
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.09] bg-white/[0.04] px-2 py-1 text-[11px] text-white transition-colors hover:bg-white/[0.09] disabled:opacity-50"
                      >
                        {refreshingSlug === category.slug ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3 w-3" />
                        )}
                        <span>{totalApis === 0 ? "Auto-Populate" : "Discover More"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
