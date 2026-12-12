"use client";
/**
 * Applies the player's text size (settings store, 100-150 %) as the root font size, and the
 * motion policy as <html data-motion>, while a new screen is mounted, and removes both on
 * unmount, so v1's page at / never sees them (lib/ui/rootPrefs.ts). The root layout's
 * pre-paint script sets the same two from the saved preferences before hydration. A layout
 * effect, so a client-side move between screens never paints at the old size.
 */
import { useLayoutEffect } from "react";
import { applyRootPrefs } from "@/lib/ui/rootPrefs";

export function TextScaleSync(): null {
  useLayoutEffect(() => applyRootPrefs(), []);
  return null;
}
