import { ArrowRight, ExternalLink } from "lucide-react";
import Link from "next/link";

import {
  AccessTypeBadge,
  AuthTypeBadge,
  VerificationBadge,
} from "@/components/catalog/CatalogBadges";
import { GlassCard } from "@/components/ui/GlassCard";
import type { CatalogEntryItem } from "@/types/api";

export interface CatalogApiCardProps {
  entry: CatalogEntryItem;
}

export function CatalogApiCard({ entry }: CatalogApiCardProps) {
  const verifiedLimit = entry.freeTierLimit ?? entry.rateLimit;

  return (
    <GlassCard interactive className="flex flex-col justify-between p-5">
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/catalog/${entry.slug}`}
              className="text-[16px] font-semibold tracking-tight text-white transition-colors hover:text-[#2F6BFF]"
            >
              {entry.name}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-[#8C8C8C]">
              <Link
                href={`/providers/${entry.provider.slug}`}
                className="font-medium text-white/85 hover:text-white"
              >
                {entry.provider.name}
              </Link>
              <span className="text-[#6E6E6E]">·</span>
              <Link
                href={`/categories/${entry.category.slug}`}
                className="text-[#8C8C8C] hover:text-white"
              >
                {entry.category.name}
              </Link>
            </div>
          </div>

          <VerificationBadge status={entry.verificationStatus} />
        </div>

        <p className="line-clamp-2 text-[13px] leading-relaxed text-[#8C8C8C]">
          {entry.description || "No description documented."}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <AccessTypeBadge accessType={entry.accessType} />
          <AuthTypeBadge authenticationType={entry.authenticationType} />
        </div>

        {verifiedLimit ? (
          <p className="rounded-lg border border-white/[0.06] bg-[#0E0E0E]/60 px-2.5 py-1.5 text-[11.5px] text-[#8C8C8C]">
            <span className="font-mono text-[#6E6E6E]">Limits: </span>
            {verifiedLimit}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
        {entry.documentationUrl ? (
          <a
            href={entry.documentationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[12px] text-[#8C8C8C] transition-colors hover:text-white"
          >
            <span>Docs</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-[12px] text-[#6E6E6E]">Docs unknown</span>
        )}

        <Link
          href={`/catalog/${entry.slug}`}
          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#2F6BFF] transition-colors hover:text-white"
        >
          <span>View details</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </GlassCard>
  );
}
