import { useMotionPolicy } from "@/lib/ui/motionPolicy";

/**
 * Every world scene's motion switch: true when the motion policy says "reduce", that is the in-game
 * override (System / Reduce / Full) combined with the OS setting (AGENTS.md §6.3). The scenes render on
 * the client only (ssr: false), so the policy's server snapshot (full motion) is never drawn.
 */
export function useReducedMotion(): boolean {
  return useMotionPolicy() === "reduce";
}
