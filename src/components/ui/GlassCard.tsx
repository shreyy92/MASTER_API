import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

export interface GlassCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "elevated";
  interactive?: boolean;
  children: ReactNode;
}

export function GlassCard({
  variant = "default",
  interactive = false,
  className,
  children,
  ...props
}: GlassCardProps) {
  return (
    <div
      data-cursor={interactive ? "interactive" : undefined}
      className={cn(
        "relative rounded-2xl border border-white/[0.07] transition-all duration-200",
        variant === "elevated"
          ? "bg-[#1D1D1D]/80 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
          : "bg-[#151515]/[0.72] backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.35)]",
        interactive &&
          "hover:-translate-y-0.5 hover:border-[#5A4CF5]/35 hover:bg-[#191919]/80",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
