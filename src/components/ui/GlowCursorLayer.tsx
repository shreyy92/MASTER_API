"use client";

import GlowCursor from "@/components/ui/GlowCursor";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { usePageVisibility } from "@/hooks/usePageVisibility";
import { useReducedMotionPref } from "@/hooks/useReducedMotionPref";

const MAX_DPR = 1.5;

export function GlowCursorLayer() {
  const isFinePointer = useMediaQuery("(pointer: fine) and (hover: hover)", false);
  const prefersReducedMotion = useReducedMotionPref();
  const isPageVisible = usePageVisibility();

  if (!isFinePointer || prefersReducedMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      <GlowCursor
        color="#2F6BFF"
        secondaryColor="#5227FF"
        intensity={1.15}
        trailWidth={3}
        linger={1.2}
        glow={1.0}
        hotspot={0.7}
        followSpeed={0.65}
        clickBurst={true}
        quality="high"
        theme="dark"
        maxDevicePixelRatio={MAX_DPR}
        enabled={isPageVisible}
      />
    </div>
  );
}
