"use client";

import {
  AlertTriangle,
  Boxes,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  GitCompare,
  History,
  KeyRound,
  LayoutGrid,
  Loader2,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  AccessTypeBadge,
  AuthTypeBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import {
  DiscoveryComparisonMatrix,
  ProviderKeyGuideModal,
} from "@/features/discovery/DiscoveryComparisonMatrix";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  fetchDiscoverySearches,
  fetchDiscoveryStatus,
  fetchDynamicDiscoveryCategories,
  searchDiscoveryApis,
} from "@/services/backendApiService";
import type {
  AuthenticationType,
  DiscoverySearchResultItem,
  DiscoverySearchesPayload,
  DiscoveryStatusSnapshot,
  DynamicCategorySummaryItem,
  PaginationMeta,
  ProviderAccessType,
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
  const [viewMode, setViewMode] = useState<"grid" | "compare">("grid");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedAccess, setSelectedAccess] = useState<"" | ProviderAccessType>("");
  const [selectedAuth, setSelectedAuth] = useState<"" | AuthenticationType>("");
  const [noKeyOnly, setNoKeyOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [includeExternal, setIncludeExternal] = useState(true);
  const [sortBy, setSortBy] = useState<"relevance" | "accessType" | "name">(
    "relevance"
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
    ]).then(([statusRes, catRes, searchesRes]) => {
      if (!active) return;
      if (statusRes) setStatusSnapshot(statusRes);
      setDynamicCategories(catRes.items);
      if (searchesRes) setSearchesMeta(searchesRes);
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

    searchDiscoveryApis({
      q: debouncedQuery || undefined,
      category: selectedCategory || undefined,
      accessType: selectedAccess || undefined,
      noKeyOnly: noKeyOnly ? true : undefined,
      authType: selectedAuth || undefined,
      verifiedOnly: verifiedOnly ? true : undefined,
      includeExternal,
      sortBy,
      sortOrder,
      page,
      limit: viewMode === "compare" ? 20 : 12,
    })
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setPagination(res.pagination);
        setSourceStatuses(res.sources);
        setPartialResults(res.partialResults);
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
    selectedCategory,
    selectedAccess,
    noKeyOnly,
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
                  e.target.value as "relevance" | "accessType" | "name"
                );
                setPage(1);
              }}
              className="h-10 flex-1 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
            >
              <option value="relevance">Sort: Relevance & Free Priority</option>
              <option value="accessType">Sort: Access Priority</option>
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
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => {
              const isSelected = selectedSlugs.includes(item.catalogSlug);
              const canSelect =
                item.isVerifiedCatalog && item.executableInGateway;

              return (
                <GlassCard
                  key={item.id}
                  interactive={canSelect}
                  className={cn(
                    "flex flex-col justify-between p-5",
                    isSelected &&
                      "border-[#5A4CF5]/70 bg-[#5A4CF5]/[0.07] ring-1 ring-[#5A4CF5]/40"
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-[15px] font-semibold text-white">
                            {item.apiName}
                          </h3>
                        </div>
                        <p className="text-[12px] text-[#8C8C8C]">
                          {item.providerName} · {item.categoryName}
                        </p>
                      </div>

                      {item.isVerifiedCatalog ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                          <ShieldAlert className="h-3 w-3" />
                          External Unverified
                        </span>
                      )}
                    </div>

                    <p className="line-clamp-2 text-[12.5px] leading-relaxed text-[#A5A5A5]">
                      {item.description}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      <AccessTypeBadge accessType={item.accessType} />
                      <AuthTypeBadge
                        authenticationType={item.authenticationType}
                      />
                      {item.executableInGateway ? (
                        <span className="inline-flex items-center rounded-full border border-[#2F6BFF]/30 bg-[#2F6BFF]/10 px-2 py-0.5 font-mono text-[10px] text-blue-200">
                          Executable Adapter
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-2.5 text-[11.5px]">
                      <p className="truncate text-[#B8B8B8]">
                        <span className="text-[#6E6E6E]">Free Quota: </span>
                        {item.freeTierQuota}
                      </p>
                      <p className="truncate text-[#B8B8B8]">
                        <span className="text-[#6E6E6E]">Rate Limit: </span>
                        {item.rateLimits}
                      </p>
                      <p className="truncate text-[#B8B8B8]">
                        <span className="text-[#6E6E6E]">Paid Plans: </span>
                        {item.paidPlans}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setGuideItem(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11.5px] font-medium text-white hover:border-[#2F6BFF]/40"
                      >
                        <KeyRound className="h-3 w-3 text-[#2F6BFF]" />
                        <span>Key & Details</span>
                      </button>

                      {item.isVerifiedCatalog ? (
                        <Link
                          href={`/catalog/${encodeURIComponent(item.catalogSlug)}`}
                          className="text-[11.5px] text-[#8C8C8C] hover:text-white"
                        >
                          Catalogue Spec
                        </Link>
                      ) : item.officialDocumentation ? (
                        <a
                          href={item.officialDocumentation}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11.5px] text-[#2F6BFF] hover:text-white"
                        >
                          <span>Official Docs</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={!canSelect}
                      onClick={() => toggleSelectForUnified(item)}
                      title={
                        canSelect
                          ? "Select provider for Unified API"
                          : "Only verified gateway-executable catalogue providers can be bundled"
                      }
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-medium transition-colors",
                        !canSelect
                          ? "cursor-not-allowed border border-white/[0.05] text-[#555555]"
                          : isSelected
                            ? "bg-[#5227FF] text-white"
                            : "border border-[#5A4CF5]/40 bg-[#5A4CF5]/15 text-indigo-100 hover:bg-[#5A4CF5]/30"
                      )}
                    >
                      {isSelected ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Selected</span>
                        </>
                      ) : (
                        <>
                          <Boxes className="h-3.5 w-3.5" />
                          <span>{canSelect ? "Select" : "Directory Only"}</span>
                        </>
                      )}
                    </button>
                  </div>
                </GlassCard>
              );
            })}
          </div>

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

      <ProviderKeyGuideModal
        item={guideItem}
        onClose={() => setGuideItem(null)}
      />
    </div>
  );
}
