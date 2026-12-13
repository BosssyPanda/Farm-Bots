"use client";
/**
 * Applies the player's text size (settings store, 100-150 %) as the root font
 * size while a new screen is mounted, and removes it on unmount, so v1's page at
 * / never sees it. Every rem in the design system scales with it. A layout
 * effect, so a client-side move between screens never paints at the old size.
 */
import { useLayoutEffect } from "react";
import { selectTextScale, useSettingsStore } from "@/lib/stores/settings";

export function TextScaleSync(): null {
  const percent = useSettingsStore(selectTextScale);
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("font-size", `${percent}%`);
    return () => {
      root.style.removeProperty("font-size");
    };
  }, [percent]);
  return null;
}
