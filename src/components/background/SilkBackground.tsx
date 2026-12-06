"use client";

import { useEffect, useRef, useState } from "react";

import Silk from "@/components/background/Silk";
import { usePageVisibility } from "@/hooks/usePageVisibility";
import { useReducedMotionPref } from "@/hooks/useReducedMotionPref";
import { useWebGL2Support } from "@/hooks/useWebGL2Support";

export interface SilkBackgroundProps {
  color?: string;
  sheenColor?: string;
  speed?: number;
  scale?: number;
  rotation?: number;
  sheen?: number;
  depth?: number;
  glow?: number;
  noiseIntensity?: number;
  mouseInteraction?: boolean;
  clickRipple?: boolean;
  intro?: boolean;
}

const MAX_DPR = 1.5;

export function SilkBackground({
  color = "#5227FF",
  sheenColor = "#ffffff",
  speed = 5,
  scale = 1,
  rotation = 0,
  sheen = 0.5,
  depth = 0.5,
  glow = 0.3,
  noiseIntensity = 1.5,
  mouseInteraction = true,
  clickRipple = true,
  intro = true,
}: SilkBackgroundProps) {
  const webgl2Supported = useWebGL2Support();
  const prefersReducedMotion = useReducedMotionPref();
  const isPageVisible = usePageVisibility();

  const [dpr, setDpr] = useState<number>(1);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateDpr = () => {
      setDpr(Math.min(window.devicePixelRatio || 1, MAX_DPR));
    };
    updateDpr();
    window.addEventListener("resize", updateDpr, { passive: true });
    return () => {
      window.removeEventListener("resize", updateDpr);
    };
  }, []);

  useEffect(() => {
    const container = wrapperRef.current;
    if (!container) return;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };

    const handleContextRestored = () => {
      setContextLost(false);
    };

    container.addEventListener("webglcontextlost", handleContextLost, true);
    container.addEventListener("webglcontextrestored", handleContextRestored, true);
    return () => {
      container.removeEventListener("webglcontextlost", handleContextLost, true);
      container.removeEventListener("webglcontextrestored", handleContextRestored, true);
    };
  }, []);

  const shouldShowFallback = webgl2Supported === false || contextLost;
  const shouldPause = !isPageVisible || prefersReducedMotion;

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0E0E0E]"
    >
      {webgl2Supported === true && !contextLost ? (
        <Silk
          color={color}
          sheenColor={sheenColor}
          speed={prefersReducedMotion ? 0 : speed}
          scale={scale}
          rotation={rotation}
          sheen={sheen}
          depth={depth}
          glow={glow}
          noiseIntensity={noiseIntensity}
          mouseInteraction={prefersReducedMotion ? false : mouseInteraction}
          clickRipple={prefersReducedMotion ? false : clickRipple}
          intro={prefersReducedMotion ? false : intro}
          paused={shouldPause}
          dpr={dpr}
          className="h-full w-full"
        />
      ) : (
        <div
          className={
            shouldShowFallback
              ? "silk-fallback-surface h-full w-full transition-opacity duration-500"
              : "h-full w-full bg-[#0E0E0E]"
          }
        />
      )}

      {/* Dark readability scrim ensuring WCAG AA foreground contrast over bright silk crests */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(85% 60% at 50% 10%, rgba(14, 14, 14, 0.38) 0%, rgba(14, 14, 14, 0.72) 56%, rgba(14, 14, 14, 0.90) 100%)",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(14, 14, 14, 0.30) 0%, rgba(14, 14, 14, 0.55) 45%, rgba(14, 14, 14, 0.85) 100%)",
        }}
      />
    </div>
  );
}
