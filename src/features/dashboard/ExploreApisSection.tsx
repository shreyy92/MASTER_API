"use client";

import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { FolderCategoryCard } from "@/components/dashboard/FolderCategoryCard";
import type { ApiCategoryFolder } from "@/types/dashboard";

export interface ExploreApisSectionProps {
  categories: ApiCategoryFolder[];
}

export function ExploreApisSection({ categories }: ExploreApisSectionProps) {
  return (
    <section aria-labelledby="explore-apis-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="explore-apis-heading"
            className="text-[20px] font-semibold tracking-tight text-white"
          >
            Explore APIs
          </h2>
          <p className="mt-0.5 text-[13.5px] text-[#8C8C8C]">
            Browse curated API folders across core developer domains.
          </p>
        </div>

        <Link
          href="/discovery"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#8C8C8C] transition-colors hover:text-white"
        >
          <span>View full catalog</span>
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
              delay: 0.14 + idx * 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <FolderCategoryCard category={category} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
