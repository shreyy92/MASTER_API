"use client";

import {
  AlertTriangle,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Compass,
  GitCompare,
  History,
  LayoutGrid,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import { AccessGroupedResults } from "@/features/discovery/AccessGroupedResults";
import { DiscoveryComparisonMatrix } from "@/features/discovery/DiscoveryComparisonMatrix";
import { ProviderDetailModal } from "@/features/discovery/ProviderDetailModal";
import { RecommendationPanel } from "@/features/discovery/RecommendationPanel";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  fetchApiRecommendations,
  fetchDiscoverySearches,
  fetchDiscoveryStatus,
  fetchDiscoveryUpdates,
  fetchDynamicDiscoveryCategories,
  refreshDiscoveryBatch,
  searchDiscoveryApis,
} from "@/services/backendApiService";
import type {
  AuthenticationType,
  DiscoverySearchResultItem,
  DiscoverySearchesPayload,
  DiscoveryStatusSnapshot,
  DiscoveryUpdatesPayload,
  DynamicCategorySummaryItem,
  PaginationMeta,
  ProviderAccessType,
  RecommendationPayload,
  SearchSourceStatus,
} from "@/types/api";

const ACCESS_FILTERS: Array<{ label: string; value: "" | ProviderAccessType }> = [
  { label: "All Access Tiers", value: "" },
  { label: "Public · No Key", value: "PUBLIC_NO_KEY" },
  { label: "Free Tier", value: "FREE_TIER" },
  { label: "Freemium", value: "FREEMIUM" },
  { label: "Paid", value: "PAID" },
];

const AUTH_OPTIONS: Array<{ label: string; value: "" | AuthenticationType }> = [
  { label: "All Auth Methods", value: "" },
  { label: "None (No Key)", value: "NONE" },
  { label: "API Key", value: "API_KEY" },
  { label: "Bearer Token", value: "BEARER_TOKEN" },
  { label: "OAuth 2.0", value: "OAUTH2" },
  { label: "Custom Header", value: "CUSTOM_HEADER" },
];

export function EnhancedDiscoveryWorkspace() {
  const { selectedProjectId } = useAuth();
  const [viewMode, setViewMode] = useState<"grid" | "compare">("grid");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedAccess, setSelectedAccess] = useState<"" | ProviderAccessType>("");
  const [selectedAuth, setSelectedAuth] = useState<"" | AuthenticationType>("");
  const [noKeyOnly, setNoKeyOnly] = useState(false);
  const [freeOnly, setFreeOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [includeExternal, setIncludeExternal] = useState(true);
  const [sortBy, setSortBy] = useState<"accessPriority" | "relevance" | "name">(
    "accessPriority"
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [statusSnapshot, setStatusSnapshot] =
    useState<DiscoveryStatusSnapshot | null>(null);
  const [searchesMeta, setSearchesMeta] =
    useState<DiscoverySearchesPayload | null>(null);
  const [dynamicCategories, setDynamicCategories] = useState<
    DynamicCategorySummaryItem[]
  >([]);

  const [items, setItems] = useState<DiscoverySearchResultItem[]>([]);
  const [sourceStatuses, setSourceStatuses] = useState<SearchSourceStatus[]>([]);
  const [partialResults, setPartialResults] = useState(false);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedForUnified, setSelectedForUnified] = useState<
    DiscoverySearchResultItem[]
  >([]);
  const [guideItem, setGuideItem] = useState<DiscoverySearchResultItem | null>(
    null
  );
  const [recommendation, setRecommendation] =
    useState<RecommendationPayload | null>(null);
  const [recentUpdates, setRecentUpdates] =
    useState<DiscoveryUpdatesPayload | null>(null);
  const [refreshingBatch, setRefreshingBatch] = useState(false);
  const [refreshStatusMessage, setRefreshStatusMessage] = useState<
    string | null
  >(null);

  // Initialize from URL ?q= and ?category= when navigating from Overview or Category cards
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qParam = params.get("q");
    const catParam = params.get("category");
    if (qParam) {
      setSearchInput(qParam);
      setDebouncedQuery(qParam.trim());
    }
    if (catParam) {
      setSelectedCategory(catParam);
    }
  }, []);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
      setPage(1);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Load initial discovery status, categories, and suggested/recent topics
  useEffect(() => {
    let active = true;
    Promise.all([
      fetchDiscoveryStatus().catch(() => null),
      fetchDynamicDiscoveryCategories().catch(() => ({ items: [] })),
      fetchDiscoverySearches().catch(() => null),
      fetchDiscoveryUpdates({ limit: 8 }).catch(() => null),
    ]).then(([statusRes, catRes, searchesRes, updatesRes]) => {
      if (!active) return;
      if (statusRes) setStatusSnapshot(statusRes);
      setDynamicCategories(catRes.items);
      if (searchesRes) setSearchesMeta(searchesRes);
      if (updatesRes) setRecentUpdates(updatesRes);
    });
    return () => {
      active = false;
    };
  }, []);

  // Run multi-source intelligent search
  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    const shouldRecommend = Boolean(debouncedQuery || selectedCategory);

    Promise.all([
      searchDiscoveryApis({
        q: debouncedQuery || undefined,
        projectId: selectedProjectId ?? undefined,
        category: selectedCategory || undefined,
        accessType: selectedAccess || undefined,
        noKeyOnly: noKeyOnly ? true : undefined,
        freeOnly: freeOnly ? true : undefined,
        authType: selectedAuth || undefined,
        verifiedOnly: verifiedOnly ? true : undefined,
        includeExternal,
        sortBy,
        sortOrder,
        page,
        limit: viewMode === "compare" ? 20 : 18,
      }),
      shouldRecommend
        ? fetchApiRecommendations({
            q: debouncedQuery || undefined,
            category: selectedCategory || undefined,
            projectId: selectedProjectId ?? undefined,
            allowPaid: selectedAccess === "PAID",
            autoDiscover: true,
            includeExternal,
            limit: 5,
          }).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([res, rec]) => {
        if (!active) return;
        setItems(res.items);
        setPagination(res.pagination);
        setSourceStatuses(res.sources);
        setPartialResults(res.partialResults);
        setRecommendation(rec);
        if (rec && rec.autoDiscoveredCount > 0) {
          fetchDiscoveryUpdates({ limit: 8 })
            .then((u) => {
              if (active) setRecentUpdates(u);
            })
            .catch(() => null);
          fetchDynamicDiscoveryCategories()
            .then((catRes) => {
              if (active) setDynamicCategories(catRes.items);
            })
            .catch(() => null);
        }
        if (debouncedQuery) {
          fetchDiscoverySearches()
            .then((meta) => {
              if (active) setSearchesMeta(meta);
            })
            .catch(() => null);
        }
      })
      .catch((err) => {
        if (!active) return;
        setItems([]);
        setRecommendation(null);
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to query API Discovery Engine."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    debouncedQuery,
    selectedProjectId,
    selectedCategory,
    selectedAccess,
    noKeyOnly,
    freeOnly,
    selectedAuth,
    verifiedOnly,
    includeExternal,
    sortBy,
    sortOrder,
    page,
    viewMode,
  ]);

  const selectedSlugs = useMemo(
    () => selectedForUnified.map((i) => i.catalogSlug),
    [selectedForUnified]
  );

  function toggleSelectForUnified(item: DiscoverySearchResultItem) {
    if (!item.isVerifiedCatalog || !item.executableInGateway) return;
    setSelectedForUnified((prev) => {
      const exists = prev.some((p) => p.catalogSlug === item.catalogSlug);
      if (exists) {
        return prev.filter((p) => p.catalogSlug !== item.catalogSlug);
      }
      return [...prev, item];
    });
  }

  const unifiedBuilderHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set("builder", "1");
    if (selectedSlugs.length > 0) {
      params.set("providers", selectedSlugs.join(","));
    }
    const topicGuess =
      debouncedQuery || selectedForUnified[0]?.categoryName || "Unified API";
    params.set("topic", topicGuess);
    return `/unified-apis?${params.toString()}`;
  }, [selectedSlugs, debouncedQuery, selectedForUnified]);

  const catalogStats = statusSnapshot?.catalogStats;
  const discoveryStats = statusSnapshot?.discoveryStats;

  return (
    <div className="space-y-6 pb-20">
      {/* Header & View Switch */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Intelligent API Discovery & Comparison
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Search across verified MASTER_API catalogue providers and external
            directories, inspect free-to-paid limits and official key signup
            guides, and bundle providers into a Unified API.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshingBatch}
            onClick={() => {
              setRefreshingBatch(true);
              setRefreshStatusMessage(null);
              refreshDiscoveryBatch({
                maxCategories: 4,
                minApisPerCategory: 3,
                verifyUrls: true,
                ensureExpansionCategories: true,
              })
                .then(async (batch) => {
                  setRefreshStatusMessage(
                    `Discovery sync complete: +${batch.totalAddedApis} new APIs across ${batch.categoriesProcessed} categories (${batch.totalUpdatedApis} re-validated).`
                  );
                  const [statusRes, catRes, updRes] = await Promise.all([
                    fetchDiscoveryStatus().catch(() => null),
                    fetchDynamicDiscoveryCategories().catch(() => ({ items: [] })),
                    fetchDiscoveryUpdates({ limit: 8 }).catch(() => null),
                  ]);
                  if (statusRes) setStatusSnapshot(statusRes);
                  setDynamicCategories(catRes.items);
                  if (updRes) setRecentUpdates(updRes);
                })
                .catch(() => {
                  setRefreshStatusMessage("Catalogue refresh encountered an error.");
                })
                .finally(() => setRefreshingBatch(false));
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2F6BFF]/35 bg-[#2F6BFF]/15 px-3 text-[12.5px] font-medium text-white transition-colors hover:bg-[#2F6BFF]/25 disabled:opacity-50"
          >
            {refreshingBatch ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            <span>Refresh Discovery</span>
          </button>

          <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#151515]/80 p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                viewMode === "grid"
                  ? "bg-gradient-to-r from-[#2F6BFF]/30 to-[#5227FF]/30 text-white"
                  : "text-[#8C8C8C] hover:text-white"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Discovery Results</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compare")}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                viewMode === "compare"
                  ? "bg-gradient-to-r from-[#2F6BFF]/30 to-[#5227FF]/30 text-white"
                  : "text-[#8C8C8C] hover:text-white"
              )}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>Comparison Matrix</span>
            </button>
          </div>
        </div>
      </div>

      {refreshStatusMessage ? (
        <GlassCard className="border-emerald-400/25 bg-emerald-500/[0.06] p-3 text-[12.5px] text-emerald-200">
          {refreshStatusMessage}
        </GlassCard>
      ) : null}

      {/* Status KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Verified APIs
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-white">
            {catalogStats ? catalogStats.verifiedApis : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Providers
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-white">
            {catalogStats ? catalogStats.totalProviders : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Public · No Key
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-emerald-300">
            {catalogStats ? catalogStats.publicNoKeyApis : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Free / Freemium
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-sky-300">
            {catalogStats ? catalogStats.freeTierApis : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Paid Plans
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-amber-300">
            {catalogStats ? catalogStats.paidApis : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Active Sources
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-white">
            {discoveryStats
              ? `${discoveryStats.enabledSources} sources`
              : "—"}
          </p>
        </GlassCard>
      </div>

      {/* Search Bar & Suggested/Recent Topics */}
      <GlassCard variant="elevated" className="space-y-4 p-5">
        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-4 h-5 w-5 text-[#2F6BFF]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search any API domain or topic (e.g. Weather API, AI API, Payment API, Maps, WhatsApp, Cryptocurrency)..."
            aria-label="Search API discovery"
            className="h-12 w-full rounded-xl border border-white/[0.12] bg-[#0B0B0E]/90 pl-12 pr-28 text-[14.5px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/70 focus:outline-none"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="absolute right-3 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#9E9E9E] hover:text-white"
            >
              Clear
            </button>
          ) : null}
        </div>

        {/* Suggested & Recent Topics */}
        {searchesMeta ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                <Sparkles className="h-3 w-3 text-[#5A4CF5]" />
                Topics:
              </span>
              {searchesMeta.suggestedTopics.slice(0, 8).map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setSearchInput(topic)}
                  className={cn(
                    "rounded-full border px-2.5 py-1 text-[11.5px] transition-colors",
                    searchInput.toLowerCase() === topic.toLowerCase()
                      ? "border-[#2F6BFF]/50 bg-[#2F6BFF]/20 text-white"
                      : "border-white/[0.08] bg-white/[0.03] text-[#A0A0A0] hover:border-white/20 hover:text-white"
                  )}
                >
                  {topic}
                </button>
              ))}
            </div>

            {searchesMeta.recentSearches.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                  <History className="h-3 w-3 text-[#2F6BFF]" />
                  Recent:
                </span>
                {searchesMeta.recentSearches.slice(0, 5).map((r) => (
                  <button
                    key={r.query}
                    type="button"
                    onClick={() => setSearchInput(r.query)}
                    className="rounded-full border border-white/[0.06] bg-white/[0.02] px-2.5 py-0.5 font-mono text-[11px] text-[#8C8C8C] hover:text-white"
                  >
                    {r.query} ({r.resultCount})
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Filter Controls */}
        <div className="grid grid-cols-1 gap-3 border-t border-white/[0.07] pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
          >
            <option value="">All Categories (Dynamic)</option>
            {dynamicCategories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name} ({cat.apiCount})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by authentication"
            value={selectedAuth}
            onChange={(e) => {
              setSelectedAuth(e.target.value as "" | AuthenticationType);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
          >
            {AUTH_OPTIONS.map((opt) => (
              <option key={opt.label} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(
                  e.target.value as "accessPriority" | "relevance" | "name"
                );
                setPage(1);
              }}
              className="h-10 flex-1 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
            >
              <option value="accessPriority">Sort: Free / No-Key Priority</option>
              <option value="relevance">Sort: Search Relevance</option>
              <option value="name">Sort: API Name</option>
            </select>
            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
              className="h-10 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 font-mono text-xs text-[#8C8C8C] hover:text-white"
            >
              {sortOrder.toUpperCase()}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#B0B0B0]">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={noKeyOnly}
                onChange={(e) => {
                  setNoKeyOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 accent-[#2F6BFF]"
              />
              <span>No Key Only</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={freeOnly}
                onChange={(e) => {
                  setFreeOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 accent-[#2F6BFF]"
              />
              <span>Free Only</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setVerifiedOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 accent-[#5227FF]"
              />
              <span>Verified Only</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeExternal}
                onChange={(e) => {
                  setIncludeExternal(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 accent-[#2F6BFF]"
              />
              <span>External Directories</span>
            </label>
          </div>
        </div>

        {/* Access Tier Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {ACCESS_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => {
                setSelectedAccess(f.value);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                selectedAccess === f.value
                  ? "border-[#5A4CF5]/50 bg-[#5A4CF5]/20 text-white"
                  : "border-white/[0.08] bg-white/[0.02] text-[#8C8C8C] hover:text-white"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Multi-Source Status & Partial Degradation Banner */}
      {sourceStatuses.length > 0 ? (
        <GlassCard
          className={cn(
            "flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px]",
            partialResults
              ? "border-amber-400/25 bg-amber-500/[0.04]"
              : ""
          )}
        >
          <div className="flex flex-wrap items-center gap-2">
            {partialResults ? (
              <AlertTriangle className="h-4 w-4 text-amber-300" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-[#2F6BFF]" />
            )}
            <span className="text-[#9E9E9E]">Sources queried:</span>
            {sourceStatuses.map((s) => (
              <span
                key={s.slug}
                className={cn(
                  "rounded-md border px-2 py-0.5 font-mono text-[10.5px]",
                  s.status === "error"
                    ? "border-amber-400/30 bg-amber-500/10 text-amber-200"
                    : "border-white/10 bg-white/[0.03] text-[#C7C7C7]"
                )}
              >
                {s.name}: {s.status} ({s.itemCount})
              </span>
            ))}
          </div>
          {partialResults ? (
            <span className="text-[11px] text-amber-300">
              One or more external directories timed out; showing verified catalogue & available sources.
            </span>
          ) : null}
        </GlassCard>
      ) : null}

      {/* Main Results View */}
      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>
            Searching verified catalogue & discovery directories...
          </span>
        </GlassCard>
      ) : errorMessage ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Discovery Search Error
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
        </GlassCard>
      ) : viewMode === "compare" ? (
        <DiscoveryComparisonMatrix
          items={items}
          selectedSlugs={selectedSlugs}
          onToggleSelect={toggleSelectForUnified}
          onOpenGuide={setGuideItem}
        />
      ) : items.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Compass className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="mt-3 text-[15px] font-medium text-white">
            No APIs matched your search query
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Try a broader keyword (e.g. &ldquo;Weather&rdquo;, &ldquo;AI&rdquo;,
            &ldquo;Payments&rdquo;) or enable external public directories.
          </p>
        </GlassCard>
      ) : (
        <>
          {recommendation && (debouncedQuery || selectedCategory) ? (
            <RecommendationPanel
              recommendation={recommendation}
              projectId={selectedProjectId ?? undefined}
              onSelectForUnified={(catalogSlug) => {
                const found = items.find((i) => i.catalogSlug === catalogSlug);
                if (found) toggleSelectForUnified(found);
              }}
            />
          ) : null}

          <AccessGroupedResults
            items={items}
            selectedSlugs={selectedSlugs}
            onToggleSelect={toggleSelectForUnified}
            onOpenDetails={setGuideItem}
          />

          {recentUpdates && recentUpdates.updates.length > 0 ? (
            <GlassCard className="p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#9BC0FF]">
                  Recently Discovered & Validated Providers
                </span>
                <span className="text-[11px] text-[#6E6E6E]">
                  PostgreSQL Catalogue Audit Trail
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
                {recentUpdates.updates.slice(0, 6).map((upd) => (
                  <div
                    key={upd.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/25 px-3 py-2 text-[11.5px]"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-white">
                        {upd.catalogEntry?.name ?? upd.provider?.name ?? "Provider"}
                      </span>
                      <p className="truncate text-[#8C8C8C]">{upd.summary}</p>
                    </div>
                    <span className="shrink-0 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-[#B8C0D4]">
                      {upd.catalogEntry?.verificationStatus ?? upd.eventType}
                    </span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : null}

          {pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between border-t border-white/[0.07] pt-4 text-[13px] text-[#8C8C8C]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
                results)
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

      {/* Multi-Select Unified API Tray */}
      {selectedForUnified.length > 0 ? (
        <div className="fixed inset-x-4 bottom-4 z-40 mx-auto max-w-4xl">
          <GlassCard
            variant="elevated"
            className="flex flex-wrap items-center justify-between gap-3 border-[#5A4CF5]/50 bg-[#12121A]/95 p-4 shadow-[0_12px_40px_rgba(82,39,255,0.28)]"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-white">
                {selectedForUnified.length} provider(s) selected:
              </span>
              {selectedForUnified.map((item) => (
                <span
                  key={item.catalogSlug}
                  className="inline-flex items-center gap-1 rounded-full border border-[#2F6BFF]/40 bg-[#2F6BFF]/15 px-2.5 py-0.5 text-xs text-white"
                >
                  <span>{item.providerName}</span>
                  <button
                    type="button"
                    onClick={() => toggleSelectForUnified(item)}
                    aria-label={`Remove ${item.providerName}`}
                    className="text-[#9E9E9E] hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedForUnified([])}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#9E9E9E] hover:text-white"
              >
                Clear
              </button>
              <Link
                href={unifiedBuilderHref}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-4 py-2 text-xs font-semibold text-white shadow-lg hover:opacity-95"
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>Create Unified API ({selectedForUnified.length})</span>
              </Link>
            </div>
          </GlassCard>
        </div>
      ) : null}

      <ProviderDetailModal
        item={guideItem}
        onClose={() => setGuideItem(null)}
        selectedForUnified={
          guideItem ? selectedSlugs.includes(guideItem.catalogSlug) : false
        }
        onToggleSelect={toggleSelectForUnified}
        onCredentialSaved={(providerSlug, credId) => {
          setItems((prev) =>
            prev.map((r) =>
              r.providerSlug === providerSlug
                ? { ...r, credentialConfigured: true, credentialId: credId }
                : r
            )
          );
          setGuideItem((prev) =>
            prev && prev.providerSlug === providerSlug
              ? { ...prev, credentialConfigured: true, credentialId: credId }
              : prev
          );
        }}
      />
    </div>
  );
}
