/**
 * A stable function that always calls the latest `handler`: what React's useEffectEvent does, which the App
 * Router's React does not export (Next 15.5 vendors a 19.2 canary in next/dist/compiled/react; the installed
 * React that Vitest uses has it, so only the page broke). Call the result from effects and event handlers,
 * never during render. The handler is swapped in an insertion effect, before any layout effect or effect runs.
 */
import { useCallback, useInsertionEffect, useRef } from "react";

export function useLatestCallback<A extends readonly unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  const latest = useRef(handler);
  useInsertionEffect(() => {
    latest.current = handler;
  });
  return useCallback((...args: A): R => latest.current(...args), []);
}
