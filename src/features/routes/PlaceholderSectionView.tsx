import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/GlassCard";
import { StatusBadge } from "@/components/ui/StatusBadge";

export interface PlaceholderSectionViewProps {
  title: string;
  description: string;
  stageNote: string;
}

export function PlaceholderSectionView({
  title,
  description,
  stageNote,
}: PlaceholderSectionViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <StatusBadge tone="info" label="Stage 2 Shell Route" mono={false} />
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[#8C8C8C]">
            {description}
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#151515]/75 px-3.5 py-2 text-[13px] font-medium text-white transition-colors hover:border-[#5A4CF5]/40"
        >
          <ArrowLeft className="h-4 w-4 text-[#8C8C8C]" />
          <span>Back to Overview</span>
        </Link>
      </div>

      <GlassCard className="p-6">
        <h2 className="text-[15px] font-semibold text-white">
          Frontend Foundation Placeholder
        </h2>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-[#8C8C8C]">
          {stageNote}
        </p>
      </GlassCard>
    </div>
  );
}
