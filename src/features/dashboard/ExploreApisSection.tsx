"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { FolderCategoryCard } from "@/components/dashboard/FolderCategoryCard";
import type { ApiCategoryFolder, CategoryIconName } from "@/types/dashboard";

export interface ExploreApisSectionProps {
  categories: ApiCategoryFolder[];
  onSelectCategory?: (slug: string, name: string) => void;
}

const VALID_FOLDER_ICONS = new Set<CategoryIconName>([
  "brain-circuit",
  "cloud-sun",
  "map-pin",
  "bar-chart-3",
  "server-cog",
  "message-square",
  "clapperboard",
  "shield-check",
]);

export function toCategoryIcon(icon: string): CategoryIconName {
  return VALID_FOLDER_ICONS.has(icon as CategoryIconName)
    ? (icon as CategoryIconName)
    : "bar-chart-3";
}

export function ExploreApisSection({
  categories,
  onSelectCategory,
}: ExploreApisSectionProps) {
  return (
    <section aria-labelledby="explore-apis-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="explore-apis-heading"
            className="text-[20px] font-semibold tracking-tight text-white"
          >
            Explore APIs by Category
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#8C8C8C]">
            Select any category to inspect verified providers, access tiers,
            documentation, and keys.
          </p>
        </div>

        <Link
          href="/discovery"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#8C8C8C] transition-colors hover:text-white"
        >
          <span>Open Full Discovery</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {categories.map((category, idx) => (
          <motion.div
            key={category.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.28,
              delay: 0.08 + Math.min(idx, 6) * 0.03,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={(e) => {
              if (!onSelectCategory) return;
              e.preventDefault();
              onSelectCategory(category.slug, category.name);
            }}
          >
            <FolderCategoryCard category={category} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
