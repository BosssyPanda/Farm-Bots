/**
 * Motion policy (AGENTS.md 6.3): one answer, "reduce" or "full", combining the OS
 * prefers-reduced-motion setting with the in-game override (System | Reduce | Full)
 * from the settings store. The override wins; System follows the OS, live.
 *
 * Every animated component reads useMotionPolicy() (DsRoot feeds it to Motion's
 * MotionConfig) and must have a documented reduced variant.
 */
import { useSyncExternalStore } from "react";
import { selectMotionOverride, useSettingsStore, type MotionOverride } from "@/lib/stores/settings";
import { REDUCED_MOTION_QUERY } from "./prefsSchema";

export type MotionPolicy = "reduce" | "full";

export { REDUCED_MOTION_QUERY };

export function resolveMotionPolicy(override: MotionOverride, systemPrefersReduced: boolean): MotionPolicy {
  if (override === "reduce" || override === "full") return override;
  return systemPrefersReduced ? "reduce" : "full";
}

/**
 * The media query, or null where the browser has no matchMedia (jsdom, very old
 * engines). No matchMedia means the OS preference cannot be expressed, which
 * prefers-reduced-motion itself defines as "no-preference".
 */
export function reducedMotionQuery(): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return null;
  return window.matchMedia(REDUCED_MOTION_QUERY);
}

function subscribe(onChange: () => void): () => void {
  const query = reducedMotionQuery();
  if (!query) return () => undefined;
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  return reducedMotionQuery()?.matches ?? false;
}

/** Server render: no OS preference is known, so System renders full motion until hydration. */
function getServerSnapshot(): boolean {
  return false;
}

export function useSystemPrefersReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useMotionPolicy(): MotionPolicy {
  const override = useSettingsStore(selectMotionOverride);
  return resolveMotionPolicy(override, useSystemPrefersReducedMotion());
}
