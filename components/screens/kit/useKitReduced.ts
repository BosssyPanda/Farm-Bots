"use client";

import { useMotionPolicy } from "@/lib/ui/motionPolicy";

/**
 * Reduced motion: the screen's `reduce` prop, or the motion policy (the in-game setting System / Reduce / Full
 * over the OS setting), so Full animates even when the OS asks for less.
 */
export function useKitReduced(reduce: boolean): boolean {
  const policy = useMotionPolicy();
  return reduce || policy === "reduce";
}
