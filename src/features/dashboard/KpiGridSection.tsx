"use client";

import { motion } from "framer-motion";

import { MetricKpiCard } from "@/components/dashboard/MetricKpiCard";
import type { KpiMetricItem } from "@/types/dashboard";

export interface KpiGridSectionProps {
  kpis: KpiMetricItem[];
}

export function KpiGridSection({ kpis }: KpiGridSectionProps) {
  return (
    <section aria-label="Platform telemetry overview" className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-medium uppercase tracking-wider text-[#6E6E6E]">
          Platform Snapshot
        </span>
        <span className="font-mono text-[11px] text-[#6E6E6E]">
          Sample Preview Data
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi, idx) => (
          <motion.div
            key={kpi.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.28,
              delay: 0.08 + idx * 0.05,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            <MetricKpiCard metric={kpi} />
          </motion.div>
        ))}
      </div>
    </section>
  );
}
