import {
  Activity,
  ArrowRight,
  Gauge,
  KeyRound,
  Server,
} from "lucide-react";
import Link from "next/link";
import type { ComponentType } from "react";

import { MiniSparkline } from "@/components/dashboard/MiniSparkline";
import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { KpiMetricItem } from "@/types/dashboard";

const KPI_ICONS: Record<
  KpiMetricItem["icon"],
  ComponentType<{ className?: string }>
> = {
  activity: Activity,
  "key-round": KeyRound,
  server: Server,
  gauge: Gauge,
};

export interface MetricKpiCardProps {
  metric: KpiMetricItem;
}

export function MetricKpiCard({ metric }: MetricKpiCardProps) {
  const Icon = KPI_ICONS[metric.icon];

  return (
    <GlassCard interactive className="flex flex-col justify-between p-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13.5px] font-medium text-[#8C8C8C]">
          {metric.title}
        </span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#2F6BFF]">
          <Icon className="h-4 w-4" />
        </div>
      </div>

      {/* Primary Metric */}
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="tabular-nums text-[26px] font-semibold tracking-tight text-white">
            {metric.value}
          </div>
          {metric.trend ? (
            <span className="mt-1 inline-flex items-center rounded-md bg-emerald-400/10 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
              {metric.trend}
            </span>
          ) : null}
        </div>

        {metric.sparkline ? (
          <MiniSparkline
            points={metric.sparkline}
            className="h-8 w-24 shrink-0"
          />
        ) : null}
      </div>

      {/* Footer slot */}
      <div className="mt-4 border-t border-white/[0.06] pt-3">
        {typeof metric.progressPercent === "number" ? (
          <div className="space-y-2">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF]"
                style={{ width: `${Math.min(100, Math.max(0, metric.progressPercent))}%` }}
              />
            </div>
            <p className="text-[12px] text-[#6E6E6E]">{metric.subtitle}</p>
          </div>
        ) : metric.statusIndicator ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusBadge
              tone={metric.statusIndicator.tone}
              label={metric.statusIndicator.label}
              mono={false}
            />
          </div>
        ) : metric.actionLabel && metric.actionHref ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] text-[#6E6E6E]">{metric.subtitle}</span>
            <Link
              href={metric.actionHref}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12px] font-medium text-[#2F6BFF] transition-colors hover:text-white"
            >
              <span>{metric.actionLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <p className="text-[12px] text-[#6E6E6E]">{metric.subtitle}</p>
        )}
      </div>
    </GlassCard>
  );
}
