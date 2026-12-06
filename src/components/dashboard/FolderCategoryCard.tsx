"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  BrainCircuit,
  Clapperboard,
  CloudSun,
  MapPin,
  MessageSquare,
  ServerCog,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import type { ComponentType } from "react";

import { formatApiCount } from "@/lib/format";
import type { ApiCategoryFolder, CategoryIconName } from "@/types/dashboard";

const CATEGORY_ICONS: Record<
  CategoryIconName,
  ComponentType<{ className?: string }>
> = {
  "brain-circuit": BrainCircuit,
  "cloud-sun": CloudSun,
  "map-pin": MapPin,
  "bar-chart-3": BarChart3,
  "server-cog": ServerCog,
  "message-square": MessageSquare,
  clapperboard: Clapperboard,
  "shield-check": ShieldCheck,
};

export interface FolderCategoryCardProps {
  category: ApiCategoryFolder;
}

export function FolderCategoryCard({ category }: FolderCategoryCardProps) {
  const Icon = CATEGORY_ICONS[category.icon];

  return (
    <Link
      href={`/categories?selected=${category.slug}`}
      data-cursor="interactive"
      className="group relative block pt-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]/60 rounded-2xl"
    >
      {/* Top-left architectural folder tab lip */}
      <div className="relative z-10 ml-3 h-3 w-24 rounded-t-lg border-x border-t border-white/[0.08] bg-[#1B1B1B]/90 transition-colors duration-200 group-hover:border-[#5A4CF5]/40 group-hover:bg-[#222222]" />

      {/* Subtle peeking inner document sheet */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-2.5 z-0 h-8 rounded-t-xl border border-white/[0.06] bg-gradient-to-r from-[#2F6BFF]/15 via-[#5A4CF5]/15 to-[#5227FF]/10 opacity-75 transition-transform duration-200 group-hover:-translate-y-1 group-hover:opacity-100"
      />

      {/* Main frosted folder body */}
      <div className="relative z-20 flex h-[146px] flex-col justify-between rounded-2xl rounded-tl-xl border border-white/[0.08] bg-[#151515]/[0.82] p-4 backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.35)] transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-[#5A4CF5]/40 group-hover:bg-[#191919]/[0.88]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.09] bg-gradient-to-br from-[#2F6BFF]/[0.18] via-[#5A4CF5]/[0.14] to-[#5227FF]/[0.18] text-white transition-transform duration-200 group-hover:scale-105">
            <Icon className="h-4 w-4 text-[#2F6BFF] transition-colors group-hover:text-white" />
          </div>

          <span className="tabular-nums rounded-full border border-white/[0.07] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-[#8C8C8C]">
            {formatApiCount(category.apiCount)}
          </span>
        </div>

        <div className="space-y-1">
          <h3 className="text-[15px] font-medium tracking-tight text-white">
            {category.name}
          </h3>
          <p className="line-clamp-2 text-[12.5px] leading-snug text-[#8C8C8C]">
            {category.description}
          </p>
        </div>
      </div>
    </Link>
  );
}
