"use client";

import { motion } from "framer-motion";
import { Layers, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { CategoryIcon } from "@/components/catalog/CategoryIcon";
import { GlassCard } from "@/components/ui/GlassCard";
import { ApiClientError } from "@/lib/apiClient";
import { formatApiCount } from "@/lib/format";
import { fetchApiCategories } from "@/services/backendApiService";
import type { ApiCategoryItem } from "@/types/api";

export function CategoriesWorkspace() {
  const [categories, setCategories] = useState<ApiCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchApiCategories({ limit: 50 })
      .then((res) => {
        if (!active) return;
        setCategories(res.items);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load categories from backend."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Categories
        </h1>
        <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
          Explore verified APIs organized across the eight core MASTER_API
          domain folders.
        </p>
      </div>

      {loading ? (
        <GlassCard className="flex items-center gap-3 p-8 text-[13.5px] text-[#8C8C8C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          <span>Loading API categories...</span>
        </GlassCard>
      ) : errorMessage ? (
        <GlassCard className="border-rose-400/20 p-6">
          <p className="text-[14px] font-medium text-rose-200">
            Categories Unavailable
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">{errorMessage}</p>
        </GlassCard>
      ) : categories.length === 0 ? (
        <GlassCard className="p-10 text-center">
          <Layers className="mx-auto h-8 w-8 text-[#6E6E6E]" />
          <p className="mt-3 text-[15px] font-medium text-white">
            No categories seeded yet
          </p>
          <p className="mt-1 text-[13px] text-[#8C8C8C]">
            Run the backend Prisma seed script to populate the eight initial
            categories.
          </p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {categories.map((category, idx) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.25,
                delay: idx * 0.04,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              <Link
                href={`/categories/${category.slug}`}
                data-cursor="interactive"
                className="group relative block rounded-2xl pt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]/60"
              >
                <div className="relative z-10 ml-3 h-3 w-24 rounded-t-lg border-x border-t border-white/[0.08] bg-[#1B1B1B]/90 transition-colors duration-200 group-hover:border-[#5A4CF5]/40 group-hover:bg-[#222222]" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-4 top-2.5 z-0 h-8 rounded-t-xl border border-white/[0.06] bg-gradient-to-r from-[#2F6BFF]/15 via-[#5A4CF5]/15 to-[#5227FF]/10 opacity-75 transition-transform duration-200 group-hover:-translate-y-1 group-hover:opacity-100"
                />
                <div className="relative z-20 flex h-[152px] flex-col justify-between rounded-2xl rounded-tl-xl border border-white/[0.08] bg-[#151515]/[0.82] p-4 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.35)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#5A4CF5]/40 group-hover:bg-[#191919]/[0.88]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.09] bg-gradient-to-br from-[#2F6BFF]/[0.18] via-[#5A4CF5]/[0.14] to-[#5227FF]/[0.18] text-white">
                      <CategoryIcon
                        name={category.icon}
                        className="h-4 w-4 text-[#2F6BFF] transition-colors group-hover:text-white"
                      />
                    </div>
                    <span className="tabular-nums rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-[#8C8C8C]">
                      {formatApiCount(category.apiCount)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h2 className="line-clamp-1 text-[15px] font-medium tracking-tight text-white">
                      {category.name}
                    </h2>
                    <p className="line-clamp-2 text-[12.5px] leading-snug text-[#8C8C8C]">
                      {category.description || "Explore registered APIs in this category."}
                    </p>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
