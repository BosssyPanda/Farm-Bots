/**
 * Frames for the block island on the demand-driven canvas. The governor draws only while something says the
 * picture changes (renderGovernor.ts), and under reduced motion it never draws for ambience, so:
 * - the island asks for one frame when it is built, or it would stay unseen until the first input;
 * - every command that changes the picture outside a frame (Tour, Reset view, the Sky popover) asks for one
 *   frame, and the frame loop then keeps going while the camera is scripted or a blend runs;
 * - work still running on the island's own clocks (tweens: Bossy's cheer, a tour's holds, the sky's blend;
 *   timeline: the win's loop, a harvest's sparkles) counts as motion, so it finishes instead of freezing.
 */
import { useEffect } from "react";
import type { CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";

interface WorkList {
  readonly items: ReadonlyArray<{ readonly dead: boolean }>;
}

/** Whether any tween or scheduled callback is still to run. */
export function hasLiveWork(...lists: readonly WorkList[]): boolean {
  return lists.some((list) => list.items.some((item) => !item.dead));
}

export interface FramedRuntime {
  cameraRequest(request: CameraRequest | null, reduced: boolean): void;
  applySky(values: SkyValues, reduced: boolean): void;
}

/** What the kit asks of the island: its latest camera request and sky (null where the page has no kit). */
export interface IslandCommands {
  readonly cameraRequest: CameraRequest | null;
  readonly sky: SkyValues | null;
  /** The stage's replay clock: a new one (a reply, or none after a run) is drawn at least once. */
  readonly clock?: object | null;
  readonly reduced: boolean;
}

export function useIslandFrames(runtime: FramedRuntime | null, invalidate: () => void, { cameraRequest, sky, clock = null, reduced }: IslandCommands): void {
  useEffect(() => {
    if (runtime !== null) invalidate();
  }, [runtime, clock, invalidate]);
  useEffect(() => {
    if (runtime === null) return;
    runtime.cameraRequest(cameraRequest, reduced);
    invalidate();
  }, [runtime, cameraRequest, reduced, invalidate]);
  useEffect(() => {
    if (runtime === null || sky === null) return;
    runtime.applySky(sky, reduced);
    invalidate();
  }, [runtime, sky, reduced, invalidate]);
}
