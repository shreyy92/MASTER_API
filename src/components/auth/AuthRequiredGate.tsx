"use client";

import { Lock, LogIn, UserPlus } from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/GlassCard";

export interface AuthRequiredGateProps {
  title: string;
  description: string;
}

export function AuthRequiredGate({
  title,
  description,
}: AuthRequiredGateProps) {
  return (
    <GlassCard className="mx-auto max-w-xl p-7 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#5A4CF5]/35 bg-[#5A4CF5]/15 text-[#5A4CF5]">
        <Lock className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-[19px] font-semibold tracking-tight text-white">
        {title}
      </h2>
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#8C8C8C]">
        {description}
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/login"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-5 py-2.5 text-[13.5px] font-medium text-white shadow-[0_8px_24px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95"
        >
          <LogIn className="h-4 w-4" />
          <span>Sign in</span>
        </Link>
        <Link
          href="/register"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/[0.10] bg-white/[0.03] px-5 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:border-[#5A4CF5]/40 hover:bg-white/[0.06]"
        >
          <UserPlus className="h-4 w-4 text-[#8C8C8C]" />
          <span>Create account</span>
        </Link>
      </div>
    </GlassCard>
  );
}
