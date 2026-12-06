"use client";

import {
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  GitCompare,
  LayoutGrid,
  Loader2,
  Search,
  ShieldCheck,
} from "lucide-react";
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
import { cn } from "@/lib/cn";
import {
  compareCatalogProviders,
  fetchApiCategories,
  fetchApiProviders,
  fetchCatalogEntries,
  fetchDiscoverySources,
  fetchDiscoveryStatus,
  searchCatalogEntries,
} from "@/services/backendApiService";
import type {
  ApiCategoryItem,
  ApiProviderItem,
  AuthenticationType,
  CatalogEntryItem,
  ComparisonEntryItem,
  DiscoverySourceItem,
  DiscoveryStatusSnapshot,
  PaginationMeta,
  ProviderAccessType,
} from "@/types/api";

const ACCESS_FILTERS: Array<{ value: "" | ProviderAccessType; label: string }> = [
  { value: "", label: "All Access" },
  { value: "PUBLIC_NO_KEY", label: "Public · No Key" },
  { value: "FREE_TIER", label: "Free Tier" },
  { value: "FREEMIUM", label: "Freemium" },
  { value: "PAID", label: "Paid" },
];

const AUTH_OPTIONS: Array<{ value: "" | AuthenticationType; label: string }> = [
  { value: "", label: "All Auth Methods" },
  { value: "NONE", label: "No Auth" },
  { value: "API_KEY", label: "API Key" },
  { value: "BEARER_TOKEN", label: "Bearer Token" },
  { value: "OAUTH2", label: "OAuth 2.0" },
  { value: "CUSTOM_HEADER", label: "Custom Header" },
];

export function ApiDiscoveryWorkspace() {
  const [viewMode, setViewMode] = useState<"grid" | "compare">("grid");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("");
  const [selectedAccess, setSelectedAccess] = useState<"" | ProviderAccessType>("");
  const [selectedAuth, setSelectedAuth] = useState<"" | AuthenticationType>("");
  const [sortBy, setSortBy] = useState<"accessType" | "name" | "lastVerifiedAt">(
    "accessType"
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [statusSnapshot, setStatusSnapshot] =
    useState<DiscoveryStatusSnapshot | null>(null);
  const [sources, setSources] = useState<DiscoverySourceItem[]>([]);
  const [categories, setCategories] = useState<ApiCategoryItem[]>([]);
  const [providers, setProviders] = useState<ApiProviderItem[]>([]);
  const [entries, setEntries] = useState<CatalogEntryItem[]>([]);
  const [comparisonItems, setComparisonItems] = useState<ComparisonEntryItem[]>([]);
  const [selectionPolicy, setSelectionPolicy] = useState<string>("");
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchApiCategories({ limit: 50 }),
      fetchApiProviders({ limit: 50 }),
      fetchDiscoveryStatus().catch(() => null),
      fetchDiscoverySources().catch(() => ({ items: [] })),
    ])
      .then(([catRes, provRes, statusRes, sourcesRes]) => {
        if (!active) return;
        setCategories(catRes.items);
        setProviders(provRes.items);
        if (statusRes) setStatusSnapshot(statusRes);
        setSources(sourcesRes.items);
      })
      .catch(() => {
        // Primary catalog fetch surfaces backend/DB availability error below
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage(null);

    if (viewMode === "compare") {
      compareCatalogProviders({
        search: debouncedSearch || undefined,
        category: selectedCategory || undefined,
        limit: 12,
      })
        .then((res) => {
          if (!active) return;
          setComparisonItems(res.items);
          setSelectionPolicy(res.selectionPolicy);
        })
        .catch((err) => {
          if (!active) return;
          setComparisonItems([]);
          setErrorMessage(
            err instanceof ApiClientError
              ? err.message
              : "Unable to load provider comparison from backend."
          );
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }

    const fetcher = debouncedSearch ? searchCatalogEntries : fetchCatalogEntries;
    fetcher({
      search: debouncedSearch || undefined,
      category: selectedCategory || undefined,
      provider: selectedProvider || undefined,
      accessType: selectedAccess || undefined,
      authenticationType: selectedAuth || undefined,
      sortBy,
      sortOrder,
      page,
      limit: 9,
    })
      .then((res) => {
        if (!active) return;
        setEntries(res.items);
        setPagination(res.pagination);
      })
      .catch((err) => {
        if (!active) return;
        setEntries([]);
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load API catalogue from backend."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    viewMode,
    debouncedSearch,
    selectedCategory,
    selectedProvider,
    selectedAccess,
    selectedAuth,
    sortBy,
    sortOrder,
    page,
  ]);

  const catalogStats = statusSnapshot?.catalogStats;
  const discoveryStats = statusSnapshot?.discoveryStats;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            API Discovery & Comparison
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            Search, filter, and compare verified APIs by access model,
            authentication requirement, documented limits, and source evidence.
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
            <span>Catalogue Grid</span>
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
            <span>Compare Providers</span>
          </button>
        </div>
      </div>

      {/* Real Backend Discovery Status Strip */}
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
            Paid APIs
          </p>
          <p className="mt-1 font-mono text-lg font-semibold text-amber-300">
            {catalogStats ? catalogStats.paidApis : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-3.5">
          <p className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
            Discovery Sources
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-white">
            {discoveryStats
              ? `${discoveryStats.enabledSources} active`
              : "—"}
          </p>
          <p className="truncate text-[10.5px] text-[#6E6E6E]">
            {discoveryStats?.lastDiscoveryUpdate
              ? `Updated ${discoveryStats.lastDiscoveryUpdate.slice(0, 10)}`
              : "No recent run"}
          </p>
        </GlassCard>
      </div>

      {/* Filter & Search Bar */}
      <GlassCard className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6E6E6E]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search capabilities, API names, providers, or tags..."
              aria-label="Search API catalogue"
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0E0E0E]/80 pl-10 pr-3.5 text-[13.5px] text-white placeholder-[#6E6E6E] focus:border-[#2F6BFF]/60 focus:outline-none"
            />
          </label>

          <select
            aria-label="Filter by category"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by provider"
            value={selectedProvider}
            onChange={(e) => {
              setSelectedProvider(e.target.value);
              setPage(1);
            }}
            disabled={viewMode === "compare"}
            className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none disabled:opacity-50"
          >
            <option value="">All Providers</option>
            {providers.map((prov) => (
              <option key={prov.id} value={prov.slug}>
                {prov.name}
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
            disabled={viewMode === "compare"}
            className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none disabled:opacity-50"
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
              disabled={viewMode === "compare"}
              onChange={(e) => {
                setSortBy(
                  e.target.value as "accessType" | "name" | "lastVerifiedAt"
                );
                setPage(1);
              }}
              className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none disabled:opacity-50"
            >
              <option value="accessType">Sort: Access Priority</option>
              <option value="name">Sort: Name</option>
              <option value="lastVerifiedAt">Sort: Verified Date</option>
            </select>
            <button
              type="button"
              disabled={viewMode === "compare"}
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
              aria-label="Toggle sort order"
              className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 font-mono text-[12px] text-[#8C8C8C] hover:text-white disabled:opacity-50"
            >
              {sortOrder.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Access Type Filter Pills */}
        {viewMode === "grid" ? (
          <div className="flex flex-wrap items-center gap-2">
            {ACCESS_FILTERS.map((filter) => {
              const active = selectedAccess === filter.value;
              return (
                <button
                  key={filter.label}
                  type="button"
                  onClick={() => {
                    setSelectedAccess(filter.value);
                    setPage(1);
                  }}
                  className={cn(
                    "min-h-[36px] rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                    active
                      ? "border-[#5A4CF5]/45 bg-[#5A4CF5]/18 text-white"
                      : "border-white/[0.08] bg-white/[0.02] text-[#8C8C8C] hover:text-white"
                  )}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </GlassCard>

      {/* Enabled Discovery Sources Attribution */}
      {sources.length > 0 ? (
        <GlassCard className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px] text-[#8C8C8C]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2F6BFF]" />
            <span>
              Registered Discovery Sources:{" "}
              <span className="text-white">
                {sources.map((s) => s.name).join(" · ")}
              </span>
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#6E6E6E]">
            Public catalogue shows verified/approved entries only
          </span>
        </GlassCard>
      ) : null}

      {/* Main Content */}
      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>
            {viewMode === "compare"
              ? "Comparing verified providers..."
              : "Querying MASTER_API catalogue..."}
          </span>
        </GlassCard>
      ) : errorMessage ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Catalogue Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
        </GlassCard>
      ) : viewMode === "compare" ? (
        comparisonItems.length === 0 ? (
          <GlassCard className="p-10 text-center">
            <GitCompare className="mx-auto h-8 w-8 text-[#6E6E6E]" />
            <p className="mt-3 text-[15px] font-medium text-white">
              No providers matched comparison criteria
            </p>
          </GlassCard>
        ) : (
          <GlassCard className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
              <div>
                <h2 className="text-[15px] font-semibold text-white">
                  Transparent Provider Comparison ({comparisonItems.length})
                </h2>
                <p className="mt-0.5 text-[12px] text-[#8C8C8C]">
                  {selectionPolicy}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                    <th className="py-2.5 pr-4">Priority / API</th>
                    <th className="py-2.5 pr-4">Access & Auth</th>
                    <th className="py-2.5 pr-4">Free Allowance & Limits</th>
                    <th className="py-2.5 pr-4">Coverage & Docs</th>
                    <th className="py-2.5">Verification & Missing Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {comparisonItems.map((item) => (
                    <tr key={item.id} className="align-top">
                      <td className="py-3 pr-4">
                        <p className="font-mono text-[10.5px] text-[#2F6BFF]">
                          {item.selectionTierLabel}
                        </p>
                        <Link
                          href={`/catalog/${item.slug}`}
                          className="mt-0.5 block font-semibold text-white hover:text-[#2F6BFF]"
                        >
                          {item.name}
                        </Link>
                        <span className="text-[11.5px] text-[#8C8C8C]">
                          {item.provider.name} · {item.category.name}
                        </span>
                      </td>
                      <td className="space-y-1.5 py-3 pr-4">
                        <AccessTypeBadge accessType={item.accessType} />
                        <div>
                          <AuthTypeBadge
                            authenticationType={item.authenticationType}
                          />
                        </div>
                        {item.requiresExplicitConsent ? (
                          <p className="text-[11px] text-amber-300">
                            Requires explicit developer consent
                          </p>
                        ) : null}
                      </td>
                      <td className="space-y-1 py-3 pr-4 text-[#8C8C8C]">
                        <p>
                          <span className="text-[#6E6E6E]">Free: </span>
                          {item.freeTierLimit ?? "Not documented"}
                        </p>
                        <p>
                          <span className="text-[#6E6E6E]">Rate: </span>
                          {item.rateLimit ?? "Not documented"}
                        </p>
                        <p>
                          <span className="text-[#6E6E6E]">Pricing: </span>
                          {item.pricingDescription ?? "Not documented"}
                        </p>
                      </td>
                      <td className="space-y-1 py-3 pr-4 text-[#8C8C8C]">
                        <p>
                          <span className="text-[#6E6E6E]">Regions: </span>
                          {item.supportedRegions.length > 0
                            ? item.supportedRegions.join(", ")
                            : "Unknown"}
                        </p>
                        <p>
                          <span className="text-[#6E6E6E]">Docs Quality: </span>
                          <span className="font-mono text-white">
                            {item.documentationQuality}
                          </span>
                        </p>
                        {item.documentationUrl ? (
                          <a
                            href={item.documentationUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#2F6BFF] hover:text-white"
                          >
                            <span>Official Docs</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                      </td>
                      <td className="space-y-1.5 py-3">
                        <VerificationBadge status={item.verificationStatus} />
                        {item.missingFields.length > 0 ? (
                          <p className="text-[11px] text-[#6E6E6E]">
                            Undocumented: {item.missingFields.join(", ")}
                          </p>
                        ) : (
                          <p className="text-[11px] text-emerald-300/80">
                            All core metadata documented
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </GlassCard>
        )
      ) : entries.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Compass className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="mt-3 text-[15px] font-medium text-white">
            No matching APIs found
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Adjust your search query or filters, or verify that the catalogue
            seed script has been run.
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
            <div className="flex items-center justify-between border-t border-white/[0.07] pt-4 text-[13px] text-[#8C8C8C]">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total}{" "}
                APIs)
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
    </div>
  );
}
