/**
 * The win moment after a passed run's last frame, as the sample plays it (look-samples commit 6362a5d,
 * shared/demo.mjs): run:win (fireworks from the barn roof; the rig pulls back to its win pose), then 0.6 s later
 * Bossy's loop-the-loop and cheer, where he stands. Reduced motion: no fireworks and no loop; the pull-back cuts
 * (camera.mjs) and Bossy cheers in place. A new run cancels a loop still waiting and lowers his arms.
 */
import { playBossyVoice } from "@/lib/audio/bossyVoice";
import type { Bossy } from "@/components/world/blocky/bossy.mjs";
import type { Rig } from "@/components/world/blocky/shared/camera.mjs";
import type { Cancelable, Emitter, Timeline } from "@/components/world/blocky/shared/util.mjs";

/** demo.mjs: run:win at t + 0.4 s, the loop at t + 1.0 s, victoryLoop(1.6, 2.6). */
export const VICTORY = Object.freeze({ delaySeconds: 0.6, loopSeconds: 1.6, loopRadius: 2.6 });

/**
 * Whether a passed reply's win moment is due: its replay stands on its last frame (a method challenge's one frame
 * included) and this clock has not won yet.
 */
export function winDue(clock: { readonly frameCount: number; readonly index: number }, passed: boolean, wonFor: unknown): boolean {
  return passed && wonFor !== clock && clock.frameCount > 0 && clock.index === clock.frameCount - 1;
}

export interface VictoryParts {
  readonly bus: Pick<Emitter, "emit">;
  readonly timeline: Pick<Timeline, "at">;
  readonly bossy: Pick<Bossy, "cheer" | "victoryLoop">;
  readonly rig: Pick<Rig, "pullBackWin">;
}

export interface Victory {
  win(reduced: boolean): void;
  /** On a new run: cancels a waiting loop, lowers the arms, and makes a loop under way end without a cheer. */
  reset(): void;
}

export function createVictory({ bus, timeline, bossy, rig }: VictoryParts): Victory {
  let pending: Cancelable | null = null;
  let serial = 0;
  const reset = (): void => {
    serial += 1;
    pending?.cancel();
    pending = null;
    bossy.cheer(false);
  };
  return {
    win(reduced) {
      reset();
      const mine = serial;
      const cheer = (): void => {
        if (serial === mine) bossy.cheer(true);
      };
      if (reduced) {
        rig.pullBackWin();
        cheer();
        playBossyVoice("win"); // reduced motion does not change the voice
        return;
      }
      bus.emit("run:win", {});
      playBossyVoice("win");
      pending = timeline.at(VICTORY.delaySeconds, () => {
        pending = null;
        bossy.victoryLoop(VICTORY.loopSeconds, VICTORY.loopRadius, cheer);
      });
    },
    reset,
  };
}
