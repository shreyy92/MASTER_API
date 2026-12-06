import { cn } from "@/lib/cn";
import type { ActivityStatus } from "@/types/dashboard";

export interface StatusBadgeProps {
  tone: ActivityStatus;
  label: string;
  pulse?: boolean;
  mono?: boolean;
  className?: string;
}

const TONE_STYLES: Record<
  ActivityStatus,
  { wrapper: string; dot: string }
> = {
  success: {
    wrapper: "bg-emerald-400/10 text-emerald-300 border-emerald-400/20",
    dot: "bg-emerald-400",
  },
  error: {
    wrapper: "bg-rose-400/10 text-rose-300 border-rose-400/20",
    dot: "bg-rose-400",
  },
  pending: {
    wrapper: "bg-amber-400/10 text-amber-300 border-amber-400/20",
    dot: "bg-amber-400",
  },
  info: {
    wrapper: "bg-[#2F6BFF]/[0.12] text-blue-300 border-[#2F6BFF]/25",
    dot: "bg-[#2F6BFF]",
  },
};

export function StatusBadge({
  tone,
  label,
  pulse = false,
  mono = true,
  className,
}: StatusBadgeProps) {
  const styles = TONE_STYLES[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide",
        mono && "font-mono",
        styles.wrapper,
        className
      )}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {pulse ? (
          <span
            className={cn(
              "absolute inline-flex h-full w-full animate-ping rounded-full opacity-70",
              styles.dot
            )}
          />
        ) : null}
        <span
          className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", styles.dot)}
        />
      </span>
      <span>{label}</span>
    </span>
  );
}
