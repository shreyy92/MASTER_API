"use client";

import {
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LogIn,
  LogOut,
  Menu,
  Search,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { ROUTE_BREADCRUMBS } from "@/constants/navigation";
import { useAuth } from "@/features/auth/AuthContext";
import { cn } from "@/lib/cn";

export interface TopNavBarProps {
  onOpenMobileMenu: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "MA";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function TopNavBar({ onOpenMobileMenu }: TopNavBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    user,
    projects,
    selectedProjectId,
    setSelectedProjectId,
    logout,
  } = useAuth();

  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const currentBreadcrumb =
    ROUTE_BREADCRUMBS[pathname] ??
    (pathname.startsWith("/categories/")
      ? `Categories / ${pathname.replace("/categories/", "")}`
      : pathname.startsWith("/providers/")
        ? `Providers / ${pathname.replace("/providers/", "")}`
        : pathname.startsWith("/catalog/")
          ? `Catalogue / ${pathname.replace("/catalog/", "")}`
          : "Workspace");
  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/[0.07] bg-[#151515]/[0.68] px-4 backdrop-blur-xl sm:px-6">
      {/* Left: Mobile toggle + Back/Forward + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#8C8C8C] transition-colors hover:text-white md:hidden"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            onClick={() => router.back()}
            aria-label="Go back"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.02] text-[#8C8C8C] transition-colors hover:border-white/[0.14] hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => router.forward()}
            aria-label="Go forward"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.06] bg-white/[0.02] text-[#8C8C8C] transition-colors hover:border-white/[0.14] hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 items-center gap-2 text-[13px]"
        >
          <span className="hidden text-[#6E6E6E] sm:inline">MASTER_API</span>
          <span className="hidden text-[#6E6E6E] sm:inline">/</span>
          <span className="truncate font-medium text-white">
            {currentBreadcrumb}
          </span>
        </nav>
      </div>

      {/* Center: Search Anything */}
      <div className="hidden max-w-md flex-1 md:block">
        <label className="relative flex items-center">
          <Search className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#6E6E6E]" />
          <input
            type="search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Search Anything..."
            aria-label="Search Anything"
            className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#0E0E0E]/65 pl-9 pr-14 text-[13px] text-white placeholder-[#6E6E6E] transition-colors focus:border-[#2F6BFF]/55 focus:outline-none"
          />
          <kbd className="pointer-events-none absolute right-2.5 rounded-md border border-white/[0.08] bg-[#1D1D1D] px-1.5 py-0.5 font-mono text-[10px] text-[#8C8C8C]">
            ⌘K
          </kbd>
        </label>
      </div>

      {/* Right: Project Selector + Notifications + Avatar / Auth */}
      <div className="relative flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Project Selector */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setProjectMenuOpen((prev) => !prev);
              setNotificationsOpen(false);
              setProfileMenuOpen(false);
            }}
            aria-expanded={projectMenuOpen}
            aria-label="Select project"
            className="flex h-10 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/[0.08] bg-[#1D1D1D]/75 px-2.5 text-[12.5px] font-medium text-white transition-colors hover:border-[#5A4CF5]/35 sm:h-9 sm:gap-2 sm:px-3"
          >
            <span className="h-2 w-2 shrink-0 rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#5227FF]" />
            <span className="max-w-[84px] truncate sm:max-w-[140px]">
              {selectedProject ? selectedProject.name : "No Project"}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8C8C8C]" />
          </button>

          {projectMenuOpen ? (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-60 rounded-xl border border-white/[0.09] bg-[#1D1D1D]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            >
              <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-[#6E6E6E]">
                {user ? "Your Projects" : "Authentication Required"}
              </div>
              {user && projects.length > 0 ? (
                projects.map((project) => {
                  const active = project.id === selectedProject?.id;
                  return (
                    <button
                      key={project.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setSelectedProjectId(project.id);
                        setProjectMenuOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                        active
                          ? "bg-[#2F6BFF]/15 text-white"
                          : "text-[#8C8C8C] hover:bg-white/[0.05] hover:text-white"
                      )}
                    >
                      <span className="truncate">{project.name}</span>
                      <span className="font-mono text-[10px] text-[#6E6E6E]">
                        {project.apiKeyCount} keys
                      </span>
                    </button>
                  );
                })
              ) : (
                <p className="px-2.5 py-2 text-[12px] text-[#8C8C8C]">
                  {user
                    ? "No projects yet."
                    : "Sign in to load and switch your projects."}
                </p>
              )}
              <div className="mt-1 border-t border-white/[0.07] pt-1">
                <Link
                  href={user ? "/projects" : "/login"}
                  onClick={() => setProjectMenuOpen(false)}
                  className="block rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-[#2F6BFF] hover:bg-white/[0.04]"
                >
                  {user ? "Manage projects →" : "Sign in →"}
                </Link>
              </div>
            </div>
          ) : null}
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotificationsOpen((prev) => !prev);
              setProjectMenuOpen(false);
              setProfileMenuOpen(false);
            }}
            aria-expanded={notificationsOpen}
            aria-label="Notifications"
            className="relative flex h-11 w-11 items-center justify-center rounded-xl border border-white/[0.08] bg-[#1D1D1D]/65 text-[#8C8C8C] transition-colors hover:border-[#5A4CF5]/35 hover:text-white sm:h-9 sm:w-9"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#2F6BFF]" />
          </button>

          {notificationsOpen ? (
            <div className="absolute right-0 mt-2 w-72 rounded-xl border border-white/[0.09] bg-[#1D1D1D]/95 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-white">
                  Notifications
                </span>
                <span className="font-mono text-[10px] text-[#6E6E6E]">
                  Stage 4
                </span>
              </div>
              <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5 text-[12px] leading-relaxed text-[#8C8C8C]">
                Provider telemetry alerts will appear here in subsequent
                execution stages.
              </p>
            </div>
          ) : null}
        </div>

        {/* Authenticated User Avatar / Profile Menu */}
        {user ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen((prev) => !prev);
                setProjectMenuOpen(false);
                setNotificationsOpen(false);
              }}
              aria-expanded={profileMenuOpen}
              aria-label="User profile menu"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#5A4CF5]/40 bg-gradient-to-br from-[#2F6BFF]/30 to-[#5227FF]/30 text-xs font-semibold text-white transition-transform hover:scale-105 sm:h-9 sm:w-9"
            >
              {getInitials(user.name)}
            </button>

            {profileMenuOpen ? (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-white/[0.09] bg-[#1D1D1D]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.6)] backdrop-blur-xl"
              >
                <div className="border-b border-white/[0.07] px-2.5 py-2">
                  <p className="truncate text-[13px] font-semibold text-white">
                    {user.name}
                  </p>
                  <p className="truncate text-[11.5px] text-[#8C8C8C]">
                    {user.email}
                  </p>
                </div>
                <Link
                  href="/keys"
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[#8C8C8C] hover:bg-white/[0.05] hover:text-white"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>API Keys</span>
                </Link>
                <Link
                  href="/settings"
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] text-[#8C8C8C] hover:bg-white/[0.05] hover:text-white"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Account & Password</span>
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setProfileMenuOpen(false);
                    await logout();
                    router.push("/login");
                  }}
                  className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-white/[0.07] px-2.5 py-2 text-left text-[13px] text-rose-300 hover:bg-rose-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log out</span>
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          <Link
            href="/login"
            className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-3 text-[12.5px] font-medium text-white shadow-[0_6px_18px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 sm:h-9"
          >
            <LogIn className="h-3.5 w-3.5 shrink-0" />
            <span>Sign in</span>
          </Link>
        )}
      </div>
    </header>
  );
}
