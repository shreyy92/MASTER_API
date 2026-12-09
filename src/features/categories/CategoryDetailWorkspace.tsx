"use client";

import {
  ArrowLeft,
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { CatalogApiCard } from "@/components/catalog/CatalogApiCard";
import { CategoryIcon } from "@/components/catalog/CategoryIcon";
import { GlassCard } from "@/components/ui/GlassCard";
import { RecommendationPanel } from "@/features/discovery/RecommendationPanel";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  fetchApiRecommendations,
  fetchCategoryApis,
  fetchCategoryBySlug,
  refreshCategoryDiscovery,
} from "@/services/backendApiService";
import type {
  ApiCategoryItem,
  CatalogEntryItem,
  PaginationMeta,
  ProviderAccessType,
  RecommendationPayload,
} from "@/types/api";

const ACCESS_FILTERS: Array<{ value: "" | ProviderAccessType; label: string }> = [
  { value: "", label: "All" },
  { value: "PUBLIC_NO_KEY", label: "Public · No Key" },
  { value: "FREE_TIER", label: "Free Tier" },
  { value: "FREEMIUM", label: "Freemium" },
  { value: "PAID", label: "Paid" },
];

export function CategoryDetailWorkspace({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const initialView =
    searchParams.get("view") === "recommend" ? "recommend" : "all";

  const [category, setCategory] = useState<ApiCategoryItem | null>(null);
  const [entries, setEntries] = useState<CatalogEntryItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 0,
  });

  const [viewMode, setViewMode] = useState<"all" | "recommend">(initialView);
  const [recommendation, setRecommendation] =
    useState<RecommendationPayload | null>(null);
  const [loadingRec, setLoadingRec] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [accessFilter, setAccessFilter] = useState<"" | ProviderAccessType>("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadCategoryAndApis = useCallback(
    async (autoPopulate = false) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const cat = await fetchCategoryBySlug(slug, { autoPopulate });
        const apisRes = await fetchCategoryApis(slug, {
          search: debouncedSearch || undefined,
          accessType: accessFilter || undefined,
          page,
          limit: 9,
        });
        setCategory(cat);
        setEntries(apisRes.items);
        setPagination(apisRes.pagination);
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load category details."
        );
      } finally {
        setLoading(false);
      }
    },
    [slug, debouncedSearch, accessFilter, page]
  );

  useEffect(() => {
    void loadCategoryAndApis(true);
  }, [loadCategoryAndApis]);

  const loadRecommendations = useCallback(async () => {
    setLoadingRec(true);
    try {
      const rec = await fetchApiRecommendations({
        category: slug,
        q: debouncedSearch || category?.name || slug,
        autoDiscover: true,
        includeExternal: true,
        limit: 5,
      });
      setRecommendation(rec);
    } catch {
      setRecommendation(null);
    } finally {
      setLoadingRec(false);
    }
  }, [slug, debouncedSearch, category?.name]);

  useEffect(() => {
    if (viewMode === "recommend") {
      void loadRecommendations();
    }
  }, [viewMode, loadRecommendations]);

  async function handleRefreshCategory() {
    setRefreshing(true);
    setRefreshNotice(null);
    try {
      const res = await refreshCategoryDiscovery(slug);
      const added = res.refresh.ingestion?.addedCount ?? 0;
      const checked = res.refresh.urlValidation.checkedCount;
      setRefreshNotice(
        added > 0
          ? `Discovered and persisted +${added} new validated APIs (${checked} existing URLs re-checked).`
          : `Refreshed "${res.category.name}": ${checked} URL checks completed, no duplicate entries added.`
      );
      await loadCategoryAndApis(false);
      if (viewMode === "recommend") {
        await loadRecommendations();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Category refresh failed."
      );
    } finally {
      setRefreshing(false);
    }
  }

  const cov = category?.coverage;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/categories"
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#8C8C8C] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Categories</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => void handleRefreshCategory()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2F6BFF]/25 disabled:opacity-50"
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Refresh Category</span>
          </button>

          <Link
            href={`/discovery?q=${encodeURIComponent(category?.name || slug)}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#5A4CF5]/45 bg-[#5A4CF5]/18 px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[#5A4CF5]/28"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Discover New APIs</span>
          </Link>
        </div>
      </div>

      {refreshNotice ? (
        <GlassCard className="border-emerald-400/25 bg-emerald-500/[0.06] p-3.5 text-[13px] text-emerald-200">
          {refreshNotice}
        </GlassCard>
      ) : null}

      {loading && !category ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>
            Loading category coverage & auto-populating external APIs if empty...
          </span>
        </GlassCard>
      ) : errorMessage && !category ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Category Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
        </GlassCard>
      ) : category ? (
        <>
          <GlassCard className="space-y-4 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/[0.10] bg-gradient-to-br from-[#2F6BFF]/20 to-[#5227FF]/20">
                  <CategoryIcon
                    name={category.icon}
                    className="h-5 w-5 text-[#2F6BFF]"
                  />
                </div>
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-white">
                    {category.name}
                  </h1>
                  <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
                    {category.description || "Registered APIs in this category."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0E0E0E]/60 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("all")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    viewMode === "all"
                      ? "bg-[#2F6BFF]/25 text-white"
                      : "text-[#8C8C8C] hover:text-white"
                  )}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>View All Providers ({category.apiCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("recommend")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                    viewMode === "recommend"
                      ? "bg-[#5A4CF5]/25 text-white"
                      : "text-[#8C8C8C] hover:text-white"
                  )}
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>Best Recommended APIs</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                <span className="block font-mono text-[16px] font-semibold text-white">
                  {cov?.totalDiscoveredApis ?? category.apiCount}
                </span>
                <span className="text-[11px] text-[#6E6E6E]">Total APIs</span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                <span className="block font-mono text-[16px] font-semibold text-white">
                  {(cov?.verifiedApis ?? 0) + (cov?.partiallyVerifiedApis ?? 0)}
                </span>
                <span className="text-[11px] text-[#6E6E6E]">
                  Verified / Checked
                </span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                <span className="block font-mono text-[16px] font-semibold text-emerald-300">
                  {cov?.freeNoKeyApis ?? 0}
                </span>
                <span className="text-[11px] text-[#6E6E6E]">
                  Free · No Key
                </span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                <span className="block font-mono text-[16px] font-semibold text-[#9BC0FF]">
                  {cov?.freeTierApis ?? 0}
                </span>
                <span className="text-[11px] text-[#6E6E6E]">
                  Free Tier / Freemium
                </span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                <span className="block font-mono text-[16px] font-semibold text-amber-200">
                  {cov?.paidApis ?? 0}
                </span>
                <span className="text-[11px] text-[#6E6E6E]">Paid APIs</span>
              </div>
              <div className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                <span className="block truncate font-mono text-[12px] font-medium text-[#B8C0D4]">
                  {cov?.lastDiscoveryUpdate
                    ? new Date(cov.lastDiscoveryUpdate).toLocaleDateString()
                    : "Pending"}
                </span>
                <span className="text-[11px] text-[#6E6E6E]">Last Updated</span>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="flex flex-wrap items-center justify-between gap-3 p-4">
            <label className="relative flex min-w-[240px] flex-1 items-center">
              <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6E6E6E]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={`Filter APIs in ${category.name}...`}
                className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 pl-10 pr-3 text-[13px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
              />
            </label>

            {viewMode === "all" ? (
              <div className="flex flex-wrap items-center gap-2">
                {ACCESS_FILTERS.map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => {
                      setAccessFilter(f.value);
                      setPage(1);
                    }}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                      accessFilter === f.value
                        ? "border-[#5A4CF5]/45 bg-[#5A4CF5]/18 text-white"
                        : "border-white/[0.08] text-[#8C8C8C] hover:text-white"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ) : null}
          </GlassCard>

          {viewMode === "recommend" ? (
            <RecommendationPanel
              recommendation={recommendation}
              loading={loadingRec}
            />
          ) : loading ? (
            <GlassCard className="flex items-center gap-3 p-6 text-[13.5px] text-[#8C8C8C]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
              <span>Updating results...</span>
            </GlassCard>
          ) : entries.length === 0 ? (
            <GlassCard className="p-8 text-center">
              <p className="text-[15px] font-medium text-white">
                No APIs registered for this filter
              </p>
              <p className="mt-1 text-[13px] text-[#8C8C8C]">
                Click Refresh Category above to discover & validate external APIs
                for this domain.
              </p>
            </GlassCard>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {entries.map((entry) => (
                  <CatalogApiCard key={entry.id} entry={entry} />
                ))}
              </div>

              {pagination.totalPages > 1 ? (
                <div className="flex items-center justify-between pt-2 text-[13px] text-[#8C8C8C]">
                  <span>
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={pagination.page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/[0.08] px-3 text-white disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/[0.08] px-3 text-white disabled:opacity-40"
                    >
                      <span>Next</span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </>
          )}

          {category.recentUpdates && category.recentUpdates.length > 0 ? (
            <GlassCard className="p-5">
              <div className="flex items-center gap-2 text-[13px] font-medium text-white">
                <Clock className="h-4 w-4 text-[#7DA8FF]" />
                <span>Recent Discovery & URL Validation History</span>
              </div>
              <div className="mt-3 space-y-2">
                {category.recentUpdates.slice(0, 5).map((upd) => (
                  <div
                    key={upd.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2 text-[12px]"
                  >
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#9BC0FF]">
                        {upd.eventType}
                      </span>
                      <span className="text-[#D0D5E3]">{upd.summary}</span>
                    </div>
                    <span className="text-[#6E6E6E]">
                      {upd.sourceName} · {new Date(upd.checkedAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
