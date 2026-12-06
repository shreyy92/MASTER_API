import { cn } from "@/lib/cn";
import type {
  AuthenticationType,
  CatalogVerificationStatus,
  ProviderAccessType,
} from "@/types/api";

const ACCESS_LABELS: Record<
  ProviderAccessType,
  { label: string; className: string }
> = {
  PUBLIC_NO_KEY: {
    label: "Public · No Key",
    className: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
  },
  FREE_TIER: {
    label: "Free Tier",
    className: "border-sky-400/25 bg-sky-400/10 text-sky-300",
  },
  FREEMIUM: {
    label: "Freemium",
    className: "border-[#5A4CF5]/35 bg-[#5A4CF5]/15 text-indigo-200",
  },
  PAID: {
    label: "Paid",
    className: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  },
  UNKNOWN: {
    label: "Access Unknown",
    className: "border-white/10 bg-white/[0.04] text-[#8C8C8C]",
  },
};

const AUTH_LABELS: Record<AuthenticationType, string> = {
  NONE: "No Auth",
  API_KEY: "API Key",
  BEARER_TOKEN: "Bearer Token",
  OAUTH2: "OAuth 2.0",
  BASIC: "Basic Auth",
  CUSTOM_HEADER: "Custom Header",
  UNKNOWN: "Auth Unknown",
};

const VERIFICATION_STYLES: Record<
  CatalogVerificationStatus,
  { label: string; className: string }
> = {
  VERIFIED: {
    label: "Verified",
    className: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  },
  PARTIALLY_VERIFIED: {
    label: "Partially Verified",
    className: "border-sky-400/25 bg-sky-400/10 text-sky-300",
  },
  STALE: {
    label: "Stale · Re-verify",
    className: "border-amber-400/25 bg-amber-400/10 text-amber-300",
  },
  UNVERIFIED: {
    label: "Unverified",
    className: "border-white/10 bg-white/[0.04] text-[#8C8C8C]",
  },
  DEPRECATED: {
    label: "Deprecated",
    className: "border-rose-400/25 bg-rose-500/10 text-rose-300",
  },
};

export function AccessTypeBadge({
  accessType,
  className,
}: {
  accessType: ProviderAccessType;
  className?: string;
}) {
  const cfg = ACCESS_LABELS[accessType];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium",
        cfg.className,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}

export function AuthTypeBadge({
  authenticationType,
  className,
}: {
  authenticationType: AuthenticationType;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-[#8C8C8C]",
        className
      )}
    >
      {AUTH_LABELS[authenticationType]}
    </span>
  );
}

export function VerificationBadge({
  status,
  className,
}: {
  status: CatalogVerificationStatus;
  className?: string;
}) {
  const cfg = VERIFICATION_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-medium",
        cfg.className,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
