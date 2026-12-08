import { useSyncExternalStore } from "react";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const readReducedMotion = (): boolean => window.matchMedia(REDUCED_MOTION_QUERY).matches;

/** The scene renders on the client only (ssr: false); if it ever renders on the server, assume reduced. */
const readOnServer = (): boolean => true;

/**
 * The OS reduced-motion setting, live.
 * TODO([ui] useMotionPolicy): switch to [ui]'s useMotionPolicy() (OS setting plus the in-game
 * System / Reduce / Full override, AGENTS.md §6.3) once it ships; this local hook is the stand-in.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, readReducedMotion, readOnServer);
}
