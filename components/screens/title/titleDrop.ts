/**
 * The title's name falls in once per page load (owner's pick "Drop", 23 Dec 2026): 12 giant block letters drop and Bossy lands
 * on the last one. Whether it falls is decided here, from facts only: the motion setting, the window width, whether it
 * already fell in this page load, and whether the 3D scene was late. Everywhere else the name just stands there (the still
 * picture with the name). Plain module: no CSS, no three.js (the title screen imports it statically).
 */
import type { MotionPolicy } from "@/lib/ui/motionPolicy";

/** The 3D scene has not started after this long: the still picture with the name stays for good, no fall. */
export const DROP_GIVE_UP_MS = 4000;
/** Below this width the page shows the narrow-window layout: the name just stands there. */
export const DROP_MIN_WIDTH_PX = 1024;

let fell = false;

/** The letters fell in this page load (or started to): a later visit to the title inside the game shows the name standing. */
export function markDropped(): void {
  fell = true;
}

export function hasDropped(): boolean {
  return fell;
}

/** Tests only: a new page load. */
export function resetDropForTests(): void {
  fell = false;
}

export interface DropFacts {
  readonly policy: MotionPolicy;
  readonly width: number;
  readonly late: boolean;
}

/** True when the letters fall now: full motion, a laptop-size window, the first time this page load, and the scene started in time. */
export function dropWanted({ policy, width, late }: DropFacts): boolean {
  return policy === "full" && width >= DROP_MIN_WIDTH_PX && !late && !fell;
}
