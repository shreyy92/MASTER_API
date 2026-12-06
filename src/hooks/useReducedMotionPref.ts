"use client";

import { useMediaQuery } from "@/hooks/useMediaQuery";

export function useReducedMotionPref(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)", false);
}
