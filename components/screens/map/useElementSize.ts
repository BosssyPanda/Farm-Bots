"use client";
/**
 * The content-box size of an element, from a ResizeObserver; null until the
 * browser reports a non-zero size (a display: none element never does, e.g. the
 * map below 1024 px).
 */
import { useEffect, useState, type RefObject } from "react";

export interface ElementSize {
  readonly width: number;
  readonly height: number;
}

function sizeFrom(entries: readonly ResizeObserverEntry[]): ElementSize | null {
  const box = entries.at(-1)?.contentRect;
  if (!box || box.width <= 0 || box.height <= 0) return null;
  return { width: box.width, height: box.height };
}

export function useElementSize(ref: RefObject<HTMLElement | null>): ElementSize | null {
  const [size, setSize] = useState<ElementSize | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) throw new Error("useElementSize: the element is not mounted");
    const observer = new ResizeObserver((entries) => {
      const next = sizeFrom(entries);
      setSize((previous) =>
        previous && next && previous.width === next.width && previous.height === next.height ? previous : next,
      );
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
