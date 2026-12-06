import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { GlassCard } from "@/components/ui/GlassCard";

export interface AuthCardLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCardLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthCardLayoutProps) {
  return (
    <div className="w-full max-w-[440px] space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] font-medium text-[#8C8C8C] transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Overview</span>
        </Link>
        <div className="flex items-center gap-2">
          <img
            src="/assets/master-api-logo.svg"
            alt=""
            aria-hidden="true"
            className="h-5 w-5 object-contain"
          />
          <span className="text-[13px] font-semibold tracking-tight text-white">
            MASTER_API
          </span>
        </div>
      </div>

      <GlassCard variant="elevated" className="p-6 sm:p-7">
        <div className="mb-6">
          <h1 className="text-[22px] font-semibold tracking-tight text-white">
            {title}
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#8C8C8C]">
            {subtitle}
          </p>
        </div>

        {children}

        {footer ? (
          <div className="mt-6 border-t border-white/[0.07] pt-4 text-center text-[13px] text-[#8C8C8C]">
            {footer}
          </div>
        ) : null}
      </GlassCard>
    </div>
  );
}
