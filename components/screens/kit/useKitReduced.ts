"use client";

import { useReducedMotion } from "motion/react";

/** Reduced motion: the root's `reduce` prop (the in-game setting) or the OS setting. */
export function useKitReduced(reduce: boolean): boolean {
  const system = useReducedMotion();
  return reduce || system === true;
}
