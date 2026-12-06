"use client";

import { MotionConfig } from "framer-motion";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import { SilkBackground } from "@/components/background/SilkBackground";
import { SideNavRail } from "@/components/navigation/SideNavRail";
import { TopNavBar } from "@/components/navigation/TopNavBar";
import { GlowCursorLayer } from "@/components/ui/GlowCursorLayer";
import { AuthProvider } from "@/features/auth/AuthContext";

const AUTH_ROUTES = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

export interface AppShellProps {
  children: ReactNode;
}

function AppShellFrame({ children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAuthRoute = AUTH_ROUTES.has(pathname);

  return (
    <div className="relative min-h-screen w-full bg-[#0E0E0E] text-white">
      {/* React Bits Silk WebGL2 animated background + readability scrim */}
      <SilkBackground
        color="#5227FF"
        sheenColor="#ffffff"
        speed={5}
        scale={1}
        rotation={0}
        sheen={0.5}
        depth={0.5}
        glow={0.3}
        noiseIntensity={1.5}
        mouseInteraction={true}
        clickRipple={true}
        intro={true}
      />

      {/* Supplied React Bits GlowCursor (fine-pointer & motion-safe only) */}
      <GlowCursorLayer />

      {isAuthRoute ? (
        <main className="relative z-10 flex min-h-screen w-full items-center justify-center px-4 py-10">
          {children}
        </main>
      ) : (
        <div className="relative z-10 flex min-h-screen w-full">
          <SideNavRail
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
          />

          <div className="flex min-w-0 flex-1 flex-col">
            <TopNavBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />

            <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({ children }: AppShellProps) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <AppShellFrame>{children}</AppShellFrame>
      </AuthProvider>
    </MotionConfig>
  );
}
