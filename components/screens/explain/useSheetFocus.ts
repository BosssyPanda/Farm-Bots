"use client";
import { useEffect, useRef, type RefObject } from "react";

/**
 * A sheet on the clipboard takes the focus to the Run plank when it opens and when it goes (Got it, Next, Start): the step or
 * the challenge is exactly as it was, and Enter carries on. A screen that mounts with no sheet keeps the focus where it is.
 */
export function useSheetFocus(root: RefObject<HTMLElement | null>, sheet: string | null): void {
  const before = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const was = before.current;
    before.current = sheet;
    if (was === undefined ? sheet === null : was === sheet) return;
    root.current?.querySelector<HTMLElement>('[data-kit-part="run"] button')?.focus();
  }, [root, sheet]);
}
