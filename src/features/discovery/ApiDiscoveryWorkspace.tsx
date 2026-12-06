"use client";

import { ChevronLeft, ChevronRight, Compass, Loader2, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { CatalogApiCard } from "@/components/catalog/CatalogApiCard";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  fetchApiCategories,
  fetchApiProviders,
  fetchCatalogEntries,
  searchCatalogEntries,
} from "@/services/backendApiService";
import type {
  ApiCategoryItem,
  ApiProviderItem,
  CatalogEntryItem,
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

export function ApiDiscoveryWorkspace() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("");
  const [selectedAccess, setSelectedAccess] = useState<"" | ProviderAccessType>("");
  const [sortBy, setSortBy] = useState<"accessType" | "name" | "lastVerifiedAt">(
    "accessType"
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<ApiCategoryItem[]>([]);
  const [providers, setProviders] = useState<ApiProviderItem[]>([]);
  const [entries, setEntries] = useState<CatalogEntryItem[]>([]);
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
    ])
      .then(([catRes, provRes]) => {
        if (!active) return;
        setCategories(catRes.items);
        setProviders(provRes.items);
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

    const fetcher = debouncedSearch ? searchCatalogEntries : fetchCatalogEntries;
    fetcher({
      search: debouncedSearch || undefined,
      category: selectedCategory || undefined,
      provider: selectedProvider || undefined,
      accessType: selectedAccess || undefined,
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
    debouncedSearch,
    selectedCategory,
    selectedProvider,
    selectedAccess,
    sortBy,
    sortOrder,
    page,
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          API Discovery
        </h1>
        <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
          Search and filter verified APIs across registered providers, access
          tiers, and documentation limits.
        </p>
      </div>

      {/* Filter & Search Bar */}
      <GlassCard className="space-y-4 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.5fr_1fr_1fr_auto]">
          <label className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#6E6E6E]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by API name, provider, category, or tag..."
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
            className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
          >
            <option value="">All Providers</option>
            {providers.map((prov) => (
              <option key={prov.id} value={prov.slug}>
                {prov.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(
                  e.target.value as "accessType" | "name" | "lastVerifiedAt"
                );
                setPage(1);
              }}
              className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[13px] text-white focus:border-[#2F6BFF]/60 focus:outline-none"
            >
              <option value="accessType">Sort: Access Priority</option>
              <option value="name">Sort: Name</option>
              <option value="lastVerifiedAt">Sort: Verified Date</option>
            </select>
            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
              }
              aria-label="Toggle sort order"
              className="h-11 rounded-xl border border-white/[0.09] bg-[#0E0E0E]/90 px-3 font-mono text-[12px] text-[#8C8C8C] hover:text-white"
            >
              {sortOrder.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Access Type Filter Pills */}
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
      </GlassCard>

      {/* Results */}
      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Querying MASTER_API catalogue...</span>
        </GlassCard>
      ) : errorMessage ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Catalogue Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
        </GlassCard>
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
