/**
 * When the island has shown a run (design.md change 7): the replay is on its last frame and the stage has no motion
 * left to play, at most SHOWN_MAX_SECONDS after the last frame. Under reduced motion nothing plays, so the last frame
 * is the moment. Pure state over the host's clock; the host asks once per drawn frame, after the stage has synced.
 */
import { markRunShown, SHOWN_MAX_SECONDS } from "@/lib/stores/runShown";
import type { ReplayClock } from "./replayDriver";

export interface RunShownTracker {
  /** True once this clock's run has been shown; marks the store the first time. */
  update(clock: ReplayClock, stageBusy: boolean, reduced: boolean, now: number): boolean;
}

export function createRunShownTracker(): RunShownTracker {
  let tracked: ReplayClock | null = null;
  let shown = false;
  let endedAt: number | null = null;
  return {
    update(clock, stageBusy, reduced, now) {
      if (clock !== tracked) {
        tracked = clock;
        shown = false;
        endedAt = null;
      }
      if (shown) return true;
      const onLast = clock.frameCount > 0 && clock.index === clock.frameCount - 1;
      if (!onLast) {
        endedAt = null;
        return false;
      }
      endedAt ??= now;
      if (reduced || !stageBusy || now - endedAt >= SHOWN_MAX_SECONDS) {
        shown = true;
        markRunShown(clock);
      }
      return shown;
    },
  };
}
