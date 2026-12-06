"use client";

import { useEffect, useState } from "react";

export function useWebGL2Support(): boolean | null {
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") {
      setSupported(false);
      return;
    }

    try {
      const probeCanvas = document.createElement("canvas");
      const gl = probeCanvas.getContext("webgl2", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
      });
      if (!gl) {
        setSupported(false);
        return;
      }
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      setSupported(true);
    } catch {
      setSupported(false);
    }
  }, []);

  return supported;
}
