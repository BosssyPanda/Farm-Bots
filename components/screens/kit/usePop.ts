"use client";

import { useEffect, useRef, type RefObject } from "react";

const POP_MS = 260;
const POP_SCALE = 1.12;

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
    if (typeof node.animate !== "function") return;
    node.animate(
      [
        { transform: "scale(1)", easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        { transform: `scale(${POP_SCALE})`, offset: 0.4, easing: "cubic-bezier(0.4, 0, 0.6, 1)" },
        { transform: "scale(1)" },
      ],
      { duration: POP_MS },
    );
  }, [value, reduced, onlyGrowth]);
  return ref;
}
