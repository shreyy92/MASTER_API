"use client";

import { motion } from "framer-motion";
import {
  Activity,
  BookOpen,
  Boxes,
  Compass,
  FolderKanban,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Settings,
  ShieldCheck,
  Terminal,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentType } from "react";

import TechText from "@/components/navigation/TechText";
import { NAVIGATION_ITEMS } from "@/constants/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { cn } from "@/lib/cn";
import type { NavIconName, NavItem } from "@/types/dashboard";

const NAV_ICONS: Record<NavIconName, ComponentType<{ className?: string }>> = {
  "layout-dashboard": LayoutDashboard,
  "folder-kanban": FolderKanban,
  compass: Compass,
  boxes: Boxes,
  layers: Layers,
  "key-round": KeyRound,
  "shield-check": ShieldCheck,
  terminal: Terminal,
  activity: Activity,
  history: History,
  "book-open": BookOpen,
  settings: Settings,
};

export interface SideNavRailProps {
  compact?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.12] bg-[#1D1D1D] shadow-[0_0_20px_rgba(82,39,255,0.22)]">
        <img
          src="/assets/master-api-logo.svg"
          alt=""
          aria-hidden="true"
          className="h-5 w-5 object-contain opacity-95"
        />
      </div>
      <div className="flex min-w-0 flex-col">
        <div className="h-8 w-[132px] sm:w-[144px]">
          <TechText
            text="MASTER_API"
            fontFamily='"Inter Tight", sans-serif'
            fontWeight={600}
            fontSize={18}
            letterSpacing={-0.03}
            align="left"
            color="#FFFFFF"
            accentColor="#5A4CF5"
            reveal="letter"
            dashLength={3}
            dashGap={2}
            strokeWidth={1.25}
            specks={8}
            selection={true}
            labels={false}
            draggable={false}
            clickKick={true}
            sweep={true}
            speed={0.85}
            intro="none"
            guides={false}
          />
        </div>
        <span className="pl-[7px] font-mono text-[10px] tracking-wider text-[#6E6E6E]">
          ROUTING OS
        </span>
      </div>
    </div>
  );
}

function NavList({
  items,
  pathname,
  compact,
  onNavigate,
}: {
  items: NavItem[];
  pathname: string;
  compact: boolean;
  onNavigate?: () => void;
}) {
  return (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = NAV_ICONS[item.icon];
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <li key={item.id}>
            <Link
              href={item.href}
              onClick={onNavigate}
              title={compact ? item.label : undefined}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "group relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]/60 md:min-h-0",
                compact && "justify-center px-2",
                isActive
                  ? "text-white"
                  : "text-[#8C8C8C] hover:bg-white/[0.04] hover:text-white"
              )}
            >
              {isActive ? (
                <motion.span
                  layoutId="side-nav-active-pill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl border border-[#5A4CF5]/30 bg-gradient-to-r from-[#2F6BFF]/[0.14] via-[#5A4CF5]/10 to-transparent"
                />
              ) : null}
              {isActive ? (
                <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-gradient-to-b from-[#2F6BFF] to-[#5227FF]" />
              ) : null}
              <Icon
                className={cn(
                  "relative z-10 h-[17px] w-[17px] shrink-0 transition-colors",
                  isActive
                    ? "text-[#2F6BFF]"
                    : "text-[#6E6E6E] group-hover:text-white"
                )}
              />
              {!compact ? (
                <span className="relative z-10 truncate">{item.label}</span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MA";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function SideNavRail({
  compact = false,
  mobileOpen = false,
  onCloseMobile,
}: SideNavRailProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const primaryItems = NAVIGATION_ITEMS.filter((item) => item.group === "primary");
  const secondaryItems = NAVIGATION_ITEMS.filter(
    (item) => item.group === "secondary"
  );

  const railContent = (isCompact: boolean, isMobileDrawer: boolean) => (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <div className="space-y-6">
        <div
          className={cn(
            "flex items-center justify-between px-1.5",
            isCompact && "justify-center px-0"
          )}
        >
          {isCompact ? (
            <Link
              href="/"
              aria-label="MASTER_API Overview"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.12] bg-[#1D1D1D]"
            >
              <img
                src="/assets/master-api-logo.svg"
                alt=""
                aria-hidden="true"
                className="h-5 w-5 object-contain opacity-95"
              />
            </Link>
          ) : (
            <Link href="/" onClick={isMobileDrawer ? onCloseMobile : undefined}>
              <BrandMark />
            </Link>
          )}
          {isMobileDrawer && onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#8C8C8C] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        <nav aria-label="Primary navigation" className="space-y-6">
          <NavList
            items={primaryItems}
            pathname={pathname}
            compact={isCompact}
            onNavigate={isMobileDrawer ? onCloseMobile : undefined}
          />

          <div className="border-t border-white/[0.06] pt-4">
            <NavList
              items={secondaryItems}
              pathname={pathname}
              compact={isCompact}
              onNavigate={isMobileDrawer ? onCloseMobile : undefined}
            />
          </div>
        </nav>
      </div>

      {/* Bottom User Profile */}
      <div
        className={cn(
          "mt-4 rounded-xl border border-white/[0.07] bg-white/[0.025] p-2.5",
          isCompact && "flex justify-center p-2"
        )}
      >
        {user ? (
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/settings"
              onClick={isMobileDrawer ? onCloseMobile : undefined}
              className="flex min-w-0 flex-1 items-center gap-2.5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#5A4CF5]/40 bg-gradient-to-br from-[#2F6BFF]/30 to-[#5227FF]/30 text-xs font-semibold text-white">
                {getInitials(user.name)}
              </div>
              {!isCompact ? (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-white">
                    {user.name}
                  </p>
                  <p className="truncate text-[11px] text-[#6E6E6E]">
                    {user.email}
                  </p>
                </div>
              ) : null}
            </Link>
            {!isCompact ? (
              <button
                type="button"
                aria-label="Log out"
                title="Log out"
                onClick={async () => {
                  await logout();
                  if (isMobileDrawer && onCloseMobile) onCloseMobile();
                  router.push("/login");
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6E6E6E] transition-colors hover:bg-white/[0.05] hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : (
          <Link
            href="/login"
            onClick={isMobileDrawer ? onCloseMobile : undefined}
            className={cn(
              "flex items-center gap-2.5 text-[13px] font-medium text-[#8C8C8C] transition-colors hover:text-white",
              isCompact && "justify-center"
            )}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.04] text-[#8C8C8C]">
              <LogIn className="h-4 w-4" />
            </div>
            {!isCompact ? (
              <span className="truncate">
                {loading ? "Checking session..." : "Sign in"}
              </span>
            ) : null}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop (240px) & Tablet (72px) persistent rail */}
      <aside
        className={cn(
          "hidden shrink-0 border-r border-white/[0.07] bg-[#151515]/[0.72] backdrop-blur-xl md:block",
          compact ? "md:w-[72px]" : "md:w-[72px] xl:w-[240px]"
        )}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">
          {/* Tablet compact view */}
          <div className="h-full xl:hidden">{railContent(true, false)}</div>
          {/* Desktop full 240px view */}
          <div className="hidden h-full xl:block">
            {railContent(compact, false)}
          </div>
        </div>
      </aside>

      {/* Mobile slide-over glass drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            onClick={onCloseMobile}
            aria-hidden="true"
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
          />
          <aside
            aria-label="Mobile navigation drawer"
            className="relative z-10 h-full w-[260px] border-r border-white/[0.09] bg-[#151515]/95 backdrop-blur-2xl"
          >
            {railContent(false, true)}
          </aside>
        </div>
      ) : null}
    </>
  );
}
