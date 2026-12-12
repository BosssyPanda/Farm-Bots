"use client";
/**
 * Loads the player's saved preferences into the settings store when the first new screen
 * mounts, and saves every change from then on (lib/ui/prefsSync.ts). After hydration, so the
 * server render and the first client render agree; the pre-paint script has already applied
 * the text size and motion, so nothing visibly changes.
 */
import { useLayoutEffect } from "react";
import { connectPrefs } from "@/lib/ui/prefsSync";

export function PrefsSync(): null {
  useLayoutEffect(() => connectPrefs(), []);
  return null;
}
