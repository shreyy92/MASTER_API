"use client";

import { motion } from "framer-motion";

import { CommandInput } from "@/components/dashboard/CommandInput";
import { MetallicHeroLogo } from "@/components/dashboard/MetallicHeroLogo";
import { RecentActivityList } from "@/components/dashboard/RecentActivityList";
import TechText from "@/components/navigation/TechText";
import { ExploreApisSection } from "@/features/dashboard/ExploreApisSection";
import { KpiGridSection } from "@/features/dashboard/KpiGridSection";
import type { DashboardPreviewSnapshot } from "@/services/sampleDashboardService";

export interface DashboardOverviewProps {
  snapshot: DashboardPreviewSnapshot;
}

export function DashboardOverview({ snapshot }: DashboardOverviewProps) {
  return (
    <div className="space-y-8 pb-8">
      {/* Compact Central Hero */}
      <motion.section
        aria-labelledby="dashboard-hero-heading"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center pt-1 text-center"
      >
        <MetallicHeroLogo />

        <span className="mt-2 inline-flex items-center rounded-full border border-white/[0.08] bg-[#151515]/75 px-3 py-1 text-[12px] font-medium text-[#8C8C8C] backdrop-blur-md">
          Welcome back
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

        <p className="mt-1.5 max-w-[520px] text-[14.5px] leading-relaxed text-[#8C8C8C] sm:text-[15px]">
          Discover, connect and manage APIs through one unified interface.
        </p>

        <CommandInput className="mt-5" />
      </motion.section>

      {/* 4-Column KPI Grid */}
      <KpiGridSection kpis={snapshot.kpis} />

      {/* Explore APIs Folder Grid */}
      <ExploreApisSection categories={snapshot.categories} />

      {/* Recent Activity */}
      <motion.section
        aria-label="Recent activity"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        <RecentActivityList items={snapshot.recentActivity} />
      </motion.section>
    </div>
  );
}
