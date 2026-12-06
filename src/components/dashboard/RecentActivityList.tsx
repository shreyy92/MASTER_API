"use client";

import { useState } from "react";

import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { cn } from "@/lib/cn";
import { formatLatency } from "@/lib/format";
import type { ActivityEventItem } from "@/types/dashboard";

export interface RecentActivityListProps {
  items: ActivityEventItem[];
}

type ActivityFilter = "all" | "request" | "key";

export function RecentActivityList({ items }: RecentActivityListProps) {
  const [filter, setFilter] = useState<ActivityFilter>("all");

  const filteredItems = items.filter((item) => {
    if (filter === "all") return true;
    return item.category === filter;
  });

  return (
    <GlassCard className="overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-[16px] font-semibold tracking-tight text-white">
            Recent Activity
          </h2>
          <span className="rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[#6E6E6E]">
            Sample Telemetry
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Filter recent activity"
          className="inline-flex rounded-xl border border-white/[0.07] bg-[#0E0E0E]/65 p-1"
        >
          {(
            [
              { id: "all", label: "All" },
              { id: "request", label: "Requests" },
              { id: "key", label: "Key Events" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "min-h-[44px] rounded-lg px-3 py-2 text-[12px] font-medium transition-colors sm:min-h-0 sm:px-2.5 sm:py-1",
                  active
                    ? "bg-[#1D1D1D] text-white"
                    : "text-[#6E6E6E] hover:text-[#8C8C8C]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Activity Rows */}
      <div className="divide-y divide-white/[0.06]">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="flex flex-col gap-2.5 px-5 py-3.5 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <StatusBadge
                tone={item.status}
                label={item.statusCodeLabel}
                pulse={item.status === "pending"}
                className="shrink-0"
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {item.method ? (
                    <span className="font-mono text-[11px] font-medium text-[#2F6BFF]">
                      {item.method}
                    </span>
                  ) : null}
                  <span className="truncate font-mono text-[13px] text-white">
                    {item.target}
                  </span>
                </div>
                <p className="mt-0.5 text-[12px] text-[#8C8C8C]">
                  {item.provider}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 sm:justify-end">
              <span className="rounded-md border border-white/[0.06] bg-white/[0.02] px-2 py-0.5 font-mono text-[11px] text-[#8C8C8C]">
                {item.keyMask}
              </span>

              <span className="w-16 text-right font-mono tabular-nums text-[12.5px] text-[#8C8C8C]">
                {formatLatency(item.responseTimeMs)}
              </span>

              <time
                dateTime={item.isoTimestamp}
                title={item.isoTimestamp}
                className="w-16 text-right text-[12px] text-[#6E6E6E]"
              >
                {item.relativeTime}
              </time>
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}
