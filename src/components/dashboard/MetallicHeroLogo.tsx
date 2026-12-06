"use client";

import { useEffect, useRef, useState } from "react";

import MetallicPaint from "@/components/dashboard/MetallicPaint";
import { usePageVisibility } from "@/hooks/usePageVisibility";
import { useReducedMotionPref } from "@/hooks/useReducedMotionPref";
import { useWebGL2Support } from "@/hooks/useWebGL2Support";
import { cn } from "@/lib/cn";

const MAX_DPR = 1.5;

export interface MetallicHeroLogoProps {
  className?: string;
}

export function MetallicHeroLogo({ className }: MetallicHeroLogoProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webgl2Supported = useWebGL2Support();
  const prefersReducedMotion = useReducedMotionPref();
  const isPageVisible = usePageVisibility();

  const [inView, setInView] = useState(true);
  const [contextLost, setContextLost] = useState(false);
  const [dpr, setDpr] = useState(1);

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
    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setInView(entries.some((entry) => entry.isIntersecting));
      },
      { threshold: 0.05 }
    );
    observer.observe(node);

    const handleLost = (event: Event) => {
      event.preventDefault();
      setContextLost(true);
    };
    const handleRestored = () => {
      setContextLost(false);
    };

    node.addEventListener("webglcontextlost", handleLost, true);
    node.addEventListener("webglcontextrestored", handleRestored, true);

    return () => {
      observer.disconnect();
      node.removeEventListener("webglcontextlost", handleLost, true);
      node.removeEventListener("webglcontextrestored", handleRestored, true);
    };
  }, []);

  const showStaticFallback = webgl2Supported === false || contextLost;
  const shouldPause = !isPageVisible || !inView || prefersReducedMotion;

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative flex h-[112px] w-[112px] items-center justify-center overflow-hidden bg-transparent sm:h-[132px] sm:w-[132px]",
        className
      )}
    >
      {webgl2Supported === true && !contextLost ? (
        <MetallicPaint
          imageSrc="/assets/master-api-logo.svg"
          color="#ffffff"
          backgroundColor="transparent"
          density={2}
          softness={0.1}
          dispersion={0.3}
          distortion={0.07}
          edgeBend={0.6}
          angle={70}
          speed={prefersReducedMotion ? 0 : 1}
          scale={0.6}
          rotation={0}
          mouseTilt={prefersReducedMotion ? 0 : 0.5}
          lightMode={false}
          intro={!prefersReducedMotion}
          paused={shouldPause}
          dpr={dpr}
          className="relative z-10 h-full w-full"
        />
      ) : showStaticFallback ? (
        <img
          src="/assets/master-api-logo.svg"
          alt="MASTER_API logo"
          className="relative z-10 h-[60%] w-[60%] object-contain opacity-95 drop-shadow-[0_6px_18px_rgba(82,39,255,0.35)]"
        />
      ) : (
        <div aria-hidden="true" className="relative z-10 h-[60%] w-[60%]" />
      )}
    </div>
  );
}
