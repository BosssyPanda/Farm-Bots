"use client";

import { useEffect, useRef, type RefObject } from "react";
import { pop } from "./kitMotion";

/**
 * The sample's short scale pop for a counter (shared/ui.js popEl). Plays when `value` changes to a number
 * (when `onlyGrowth`, only when it grows); never on the first render, never when `reduced`.
 */
export function usePop<T extends HTMLElement>(value: number | null, reduced: boolean, onlyGrowth: boolean): RefObject<T | null> {
  const ref = useRef<T | null>(null);
  const previous = useRef<number | null>(value);
  useEffect(() => {
    const before = previous.current;
    previous.current = value;
    const node = ref.current;
    if (reduced || node === null || value === null || before === value) return;
    if (onlyGrowth && (before === null || value < before)) return;
    return pop(node);
  }, [value, reduced, onlyGrowth]);
  return ref;
}
