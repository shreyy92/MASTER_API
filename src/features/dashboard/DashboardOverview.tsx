"use client";

import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Compass,
  Loader2,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { CommandInput } from "@/components/dashboard/CommandInput";
import { MetallicHeroLogo } from "@/components/dashboard/MetallicHeroLogo";
import { RecentActivityList } from "@/components/dashboard/RecentActivityList";
import TechText from "@/components/navigation/TechText";
import { GlassCard } from "@/components/ui/GlassCard";
import { useAuth } from "@/features/auth/AuthContext";
import {
  ExploreApisSection,
  toCategoryIcon,
} from "@/features/dashboard/ExploreApisSection";
import { KpiGridSection } from "@/features/dashboard/KpiGridSection";
import { AccessGroupedResults } from "@/features/discovery/AccessGroupedResults";
import { ProviderDetailModal } from "@/features/discovery/ProviderDetailModal";
import { RecommendationPanel } from "@/features/discovery/RecommendationPanel";
import { ApiClientError } from "@/lib/apiClient";
import { cn } from "@/lib/cn";
import {
  fetchApiRecommendations,
  fetchDynamicDiscoveryCategories,
  searchDiscoveryApis,
} from "@/services/backendApiService";
import type { DashboardPreviewSnapshot } from "@/services/sampleDashboardService";
import type {
  AuthenticationType,
  DiscoverySearchResultItem,
  DynamicCategorySummaryItem,
  ProviderAccessType,
  RecommendationPayload,
  SearchSourceStatus,
} from "@/types/api";
import type { ApiCategoryFolder } from "@/types/dashboard";

export interface DashboardOverviewProps {
  snapshot: DashboardPreviewSnapshot;
}

const QUICK_ACCESS_FILTERS: Array<{
  label: string;
  accessType?: ProviderAccessType;
  noKeyOnly?: boolean;
  paidOnly?: boolean;
}> = [
  { label: "All Access Tiers" },
  { label: "Free · No Key", noKeyOnly: true },
  { label: "Free Tier", accessType: "FREE_TIER" },
  { label: "Freemium", accessType: "FREEMIUM" },
  { label: "Paid APIs", paidOnly: true },
];

export function DashboardOverview({ snapshot }: DashboardOverviewProps) {
  const { user, selectedProjectId } = useAuth();

  const [activeQuery, setActiveQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedAccessIdx, setSelectedAccessIdx] = useState(0);
  const [selectedAuth, setSelectedAuth] = useState<"" | AuthenticationType>("");
  const [includeExternal, setIncludeExternal] = useState(true);

  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [results, setResults] = useState<DiscoverySearchResultItem[]>([]);
  const [sources, setSources] = useState<SearchSourceStatus[]>([]);
  const [partialResults, setPartialResults] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [recommendation, setRecommendation] =
    useState<RecommendationPayload | null>(null);

  const [dynamicCategories, setDynamicCategories] = useState<
    DynamicCategorySummaryItem[]
  >([]);
  const [detailItem, setDetailItem] =
    useState<DiscoverySearchResultItem | null>(null);
  const [selectedForUnified, setSelectedForUnified] = useState<
    DiscoverySearchResultItem[]
  >([]);

  useEffect(() => {
    fetchDynamicDiscoveryCategories()
      .then((res) => setDynamicCategories(res.items))
      .catch(() => null);
  }, []);

  const executeLiveSearch = useCallback(
    async (opts: {
      q?: string;
      category?: string;
      accessIdx?: number;
      authType?: "" | AuthenticationType;
      includeExt?: boolean;
    }) => {
      const q = (opts.q !== undefined ? opts.q : activeQuery).trim();
      const cat = opts.category !== undefined ? opts.category : selectedCategory;
      const accessIdx =
        opts.accessIdx !== undefined ? opts.accessIdx : selectedAccessIdx;
      const auth = opts.authType !== undefined ? opts.authType : selectedAuth;
      const incExt =
        opts.includeExt !== undefined ? opts.includeExt : includeExternal;

      if (!q && !cat) {
        setHasSearched(false);
        setResults([]);
        setRecommendation(null);
        return;
      }

      const accessPreset =
        QUICK_ACCESS_FILTERS[accessIdx] ?? QUICK_ACCESS_FILTERS[0]!;
      setHasSearched(true);
      setLoading(true);
      setErrorMessage(null);

      try {
        const [res, rec] = await Promise.all([
          searchDiscoveryApis({
            q: q || undefined,
            projectId: selectedProjectId ?? undefined,
            category: cat || undefined,
            noKeyOnly: accessPreset.noKeyOnly,
            accessType: accessPreset.accessType,
            paidOnly: accessPreset.paidOnly,
            authType: auth || undefined,
            includeExternal: incExt,
            sortBy: "accessPriority",
            sortOrder: "asc",
            limit: 24,
          }),
          fetchApiRecommendations({
            q: q || undefined,
            category: cat || undefined,
            projectId: selectedProjectId ?? undefined,
            allowPaid: Boolean(accessPreset.paidOnly),
            autoDiscover: true,
            includeExternal: incExt,
            limit: 5,
          }).catch(() => null),
        ]);
        setResults(res.items);
        setSources(res.sources);
        setPartialResults(res.partialResults);
        setTotalCount(res.pagination.total);
        setRecommendation(rec);
        if (rec && rec.autoDiscoveredCount > 0) {
          fetchDynamicDiscoveryCategories()
            .then((catRes) => setDynamicCategories(catRes.items))
            .catch(() => null);
        }
      } catch (err) {
        setResults([]);
        setRecommendation(null);
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to query MASTER_API discovery service."
        );
      } finally {
        setLoading(false);
      }
    },
    [
      activeQuery,
      selectedCategory,
      selectedAccessIdx,
      selectedAuth,
      includeExternal,
      selectedProjectId,
    ]
  );

  function handleSearchSubmit(queryText: string) {
    setActiveQuery(queryText);
    setSelectedCategory("");
    void executeLiveSearch({ q: queryText, category: "" });
  }

  function handleSelectCategory(slug: string, name: string) {
    setSelectedCategory(slug);
    setActiveQuery("");
    void executeLiveSearch({ q: "", category: slug });
    void name;
  }

  function toggleSelectForUnified(item: DiscoverySearchResultItem) {
    if (!item.isVerifiedCatalog || !item.executableInGateway) return;
    setSelectedForUnified((prev) => {
      const exists = prev.some((p) => p.catalogSlug === item.catalogSlug);
      return exists
        ? prev.filter((p) => p.catalogSlug !== item.catalogSlug)
        : [...prev, item];
    });
  }

  const folderCategories: ApiCategoryFolder[] = useMemo(() => {
    const verified = dynamicCategories.filter((c) => c.apiCount > 0);
    if (verified.length === 0) return snapshot.categories;
    return verified.slice(0, 8).map((c) => ({
      id: c.slug,
      slug: c.slug,
      name: c.name,
      description:
        c.description ?? `Verified APIs and providers in ${c.name}.`,
      apiCount: c.apiCount,
      icon: toCategoryIcon(c.icon),
      accentHue: "#2F6BFF",
    }));
  }, [dynamicCategories, snapshot.categories]);

  const selectedSlugs = useMemo(
    () => selectedForUnified.map((p) => p.catalogSlug),
    [selectedForUnified]
  );

  const unifiedBuilderHref = useMemo(() => {
    const params = new URLSearchParams();
    params.set("builder", "1");
    if (selectedSlugs.length > 0) {
      params.set("providers", selectedSlugs.join(","));
    }
    params.set("topic", activeQuery || selectedCategory || "Unified API");
    return `/unified-apis?${params.toString()}`;
  }, [selectedSlugs, activeQuery, selectedCategory]);

  return (
    <div className="space-y-8 pb-20">
      {/* Compact Central Hero with Live Real Search */}
      <motion.section
        aria-labelledby="dashboard-hero-heading"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center pt-1 text-center"
      >
        <MetallicHeroLogo />

        <span className="mt-2 inline-flex items-center rounded-full border border-white/[0.08] bg-[#151515]/75 px-3 py-1 text-[12px] font-medium text-[#8C8C8C] backdrop-blur-md">
          {user ? `Welcome back, ${user.name}` : "MASTER_API Discovery Gateway"}
        </span>

        <h1 id="dashboard-hero-heading" className="sr-only">
          Your APIs. One intelligent platform.
        </h1>
        <div className="mt-1.5 h-[62px] w-full max-w-[780px] sm:h-[74px]">
          <TechText
            text="Your APIs. One intelligent platform."
            fontFamily='"Inter Tight", sans-serif'
            fontWeight={600}
            fontSize={38}
            letterSpacing={-0.03}
            align="center"
            color="#FFFFFF"
            accentColor="#5A4CF5"
            reveal="letter"
            dashLength={4}
            dashGap={2}
            strokeWidth={1.5}
            specks={15}
            selection={true}
            labels={true}
            draggable={true}
            clickKick={true}
            sweep={true}
            speed={1}
            intro="none"
            introDuration={2}
            guides={false}
          />
        </div>

        <p className="mt-1.5 max-w-[540px] text-[14.5px] leading-relaxed text-[#8C8C8C] sm:text-[15px]">
          Search verified &amp; external APIs across any topic, inspect access
          tiers and keys, and bundle compatible providers into one Unified API.
        </p>

        <CommandInput
          value={activeQuery}
          loading={loading}
          onSearch={handleSearchSubmit}
          className="mt-5"
        />
      </motion.section>

      {/* Live Search Results Experience */}
      {hasSearched ? (
        <section
          aria-label="Live API search results"
          className="space-y-4"
        >
          <GlassCard variant="elevated" className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-semibold text-white">
                  Search Results for &ldquo;{activeQuery || selectedCategory}&rdquo;{" "}
                  {!loading ? (
                    <span className="font-mono text-sm text-[#8C8C8C]">
                      ({totalCount} found)
                    </span>
                  ) : null}
                </h2>
                <p className="text-[12px] text-[#8C8C8C]">
                  Organized cleanly by access tier: Free/No-Key → Free Tier →
                  Paid → External Unverified Candidates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/discovery?q=${encodeURIComponent(activeQuery)}${
                    selectedCategory
                      ? `&category=${encodeURIComponent(selectedCategory)}`
                      : ""
                  }`}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#2F6BFF]/35 bg-[#2F6BFF]/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-[#2F6BFF]/25"
                >
                  <span>Full Comparison Matrix</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setHasSearched(false);
                    setActiveQuery("");
                    setSelectedCategory("");
                    setResults([]);
                  }}
                  className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#9E9E9E] hover:text-white"
                >
                  Reset View
                </button>
              </div>
            </div>

            {/* Filters Bar */}
            <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3">
              {QUICK_ACCESS_FILTERS.map((f, idx) => (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => {
                    setSelectedAccessIdx(idx);
                    void executeLiveSearch({ accessIdx: idx });
                  }}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                    selectedAccessIdx === idx
                      ? "border-[#5A4CF5]/55 bg-[#5A4CF5]/20 text-white"
                      : "border-white/[0.08] bg-white/[0.02] text-[#8C8C8C] hover:text-white"
                  )}
                >
                  {f.label}
                </button>
              ))}

              <select
                aria-label="Filter results by category"
                value={selectedCategory}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCategory(val);
                  void executeLiveSearch({ category: val });
                }}
                className="h-8 rounded-full border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[12px] text-white focus:outline-none"
              >
                <option value="">All Categories</option>
                {dynamicCategories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} ({c.apiCount})
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter results by auth"
                value={selectedAuth}
                onChange={(e) => {
                  const val = e.target.value as "" | AuthenticationType;
                  setSelectedAuth(val);
                  void executeLiveSearch({ authType: val });
                }}
                className="h-8 rounded-full border border-white/[0.09] bg-[#0E0E0E]/90 px-3 text-[12px] text-white focus:outline-none"
              >
                <option value="">All Auth Types</option>
                <option value="NONE">No Key (None)</option>
                <option value="API_KEY">API Key</option>
                <option value="BEARER_TOKEN">Bearer Token</option>
                <option value="OAUTH2">OAuth 2.0</option>
                <option value="CUSTOM_HEADER">Custom Header</option>
              </select>

              <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-[#B0B0B0]">
                <input
                  type="checkbox"
                  checked={includeExternal}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setIncludeExternal(next);
                    void executeLiveSearch({ includeExt: next });
                  }}
                  className="h-3.5 w-3.5 accent-[#2F6BFF]"
                />
                <span>Include External Directories</span>
              </label>
            </div>

            {/* Source Attribution */}
            {sources.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8C8C8C]">
                {partialResults ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-[#2F6BFF]" />
                )}
                {sources.map((s) => (
                  <span
                    key={s.slug}
                    className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono"
                  >
                    {s.name}: {s.status} ({s.itemCount})
                  </span>
                ))}
              </div>
            ) : null}
          </GlassCard>

          {loading ? (
            <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
              <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
              <span>
                Querying verified catalogue and external API directories...
              </span>
            </GlassCard>
          ) : errorMessage ? (
            <GlassCard className="border-rose-400/25 p-6">
              <p className="text-[14px] font-medium text-rose-200">
                Search Error
              </p>
              <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
            </GlassCard>
          ) : results.length === 0 ? (
            <GlassCard className="p-10 text-center">
              <Compass className="mx-auto h-8 w-8 text-[#6E6E6E]" />
              <p className="mt-3 text-[15px] font-medium text-white">
                No matching APIs found for &ldquo;{activeQuery || selectedCategory}&rdquo;
              </p>
              <p className="mt-1 text-[13px] text-[#8C8C8C]">
                Try clearing filters, enabling external directories, or searching
                a related keyword.
              </p>
            </GlassCard>
          ) : (
            <div className="space-y-4">
              {recommendation ? (
                <RecommendationPanel
                  recommendation={recommendation}
                  projectId={selectedProjectId ?? undefined}
                  onSelectForUnified={(catalogSlug) => {
                    const matched = results.find(
                      (r) => r.catalogSlug === catalogSlug
                    );
                    if (matched) toggleSelectForUnified(matched);
                  }}
                />
              ) : null}

              <AccessGroupedResults
                items={results}
                selectedSlugs={selectedSlugs}
                onToggleSelect={toggleSelectForUnified}
                onOpenDetails={setDetailItem}
              />
            </div>
          )}
        </section>
      ) : null}

      {/* KPI Snapshot */}
      <KpiGridSection kpis={snapshot.kpis} />

      {/* Explore APIs Live Folder Grid */}
      <ExploreApisSection
        categories={folderCategories}
        onSelectCategory={handleSelectCategory}
      />

      {/* Recent Activity */}
      <motion.section
        aria-label="Recent activity"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
      >
        <RecentActivityList items={snapshot.recentActivity} />
      </motion.section>

      {/* Sticky Multi-Select Unified API Tray */}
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] to-[#5227FF] px-4 py-2 text-xs font-semibold text-white shadow-lg"
              >
                <Boxes className="h-3.5 w-3.5" />
                <span>Create Unified API ({selectedForUnified.length})</span>
              </Link>
            </div>
          </GlassCard>
        </div>
      ) : null}

      <ProviderDetailModal
        item={detailItem}
        onClose={() => setDetailItem(null)}
        selectedForUnified={
          detailItem ? selectedSlugs.includes(detailItem.catalogSlug) : false
        }
        onToggleSelect={toggleSelectForUnified}
        onCredentialSaved={(providerSlug, credId) => {
          setResults((prev) =>
            prev.map((r) =>
              r.providerSlug === providerSlug
                ? { ...r, credentialConfigured: true, credentialId: credId }
                : r
            )
          );
          setDetailItem((prev) =>
            prev && prev.providerSlug === providerSlug
              ? { ...prev, credentialConfigured: true, credentialId: credId }
              : prev
          );
        }}
      />
    </div>
  );
}
