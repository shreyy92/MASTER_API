"use client";

import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { CatalogApiCard } from "@/components/catalog/CatalogApiCard";
import { CategoryIcon } from "@/components/catalog/CategoryIcon";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  fetchCategoryApis,
  fetchCategoryBySlug,
} from "@/services/backendApiService";
import type {
  ApiCategoryItem,
  CatalogEntryItem,
  PaginationMeta,
  ProviderAccessType,
} from "@/types/api";

const ACCESS_FILTERS: Array<{ value: "" | ProviderAccessType; label: string }> = [
  { value: "", label: "All" },
  { value: "PUBLIC_NO_KEY", label: "Public · No Key" },
  { value: "FREE_TIER", label: "Free Tier" },
  { value: "FREEMIUM", label: "Freemium" },
  { value: "PAID", label: "Paid" },
];

export function CategoryDetailWorkspace({ slug }: { slug: string }) {
  const [category, setCategory] = useState<ApiCategoryItem | null>(null);
  const [entries, setEntries] = useState<CatalogEntryItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 9,
    total: 0,
    totalPages: 0,
  });

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [accessFilter, setAccessFilter] = useState<"" | ProviderAccessType>("");
  const [page, setPage] = useState(1);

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
    setLoading(true);
    setErrorMessage(null);

    Promise.all([
      fetchCategoryBySlug(slug),
      fetchCategoryApis(slug, {
        search: debouncedSearch || undefined,
        accessType: accessFilter || undefined,
        page,
        limit: 9,
      }),
    ])
      .then(([cat, apisRes]) => {
        if (!active) return;
        setCategory(cat);
        setEntries(apisRes.items);
        setPagination(apisRes.pagination);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load category details."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, debouncedSearch, accessFilter, page]);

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
      </div>

      {loading && !category ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading category...</span>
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
          <GlassCard className="flex flex-wrap items-center justify-between gap-4 p-6">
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

            <div className="rounded-xl border border-white/[0.08] bg-[#0E0E0E]/60 px-4 py-2 text-right">
              <span className="block font-mono text-[18px] font-semibold text-white">
                {category.apiCount}
              </span>
              <span className="text-[11px] uppercase tracking-wider text-[#6E6E6E]">
                Catalogue APIs
              </span>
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
          </GlassCard>

          {loading ? (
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
                This category currently has no matching catalogue entries.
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
        </>
      ) : null}
    </div>
  );
}
