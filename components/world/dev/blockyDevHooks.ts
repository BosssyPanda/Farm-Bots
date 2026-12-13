/**
 * The world-only dev page's handle for pictures and checks (/dev/world/blocky): set the kit's reserve, cut to a
 * pose, start the scripted run and step the world in the demo's fixed steps, then draw. Dev pages only; it plays
 * the look sample's demo run, never player code.
 */
import type { PoseName } from "@/components/world/blocky/shared/camera.mjs";
import type { BlockyRuntime } from "@/components/world/host/blockyRuntime";

/** The kit's right-hand reserve (lead, 2026-12-13): the open card 416 + 16 + 8 px, the folded tab 48 + 16 px. */
export const KIT_RESERVE = Object.freeze({ open: 440, folded: 64 });
/** demo.mjs `skip`: the world advances in steps of 1/30 s. */
const STEP_SECONDS = 1 / 30;
/** demo.mjs: the win comes 0.4 s after the last harvest, and the run ends 9.4 s after it (`length`). */
const WIN_BEFORE_END_SECONDS = 9.0;
/** Shadows refresh every other frame, so two drawn frames show every step's shadows. */
const SETTLE_FRAMES = 2;

export interface BlockyDevHooks {
  readonly ready: true;
  /** The world clock, in seconds since the island started. */
  readonly time: number;
  setReserve(px: number): void;
  pose(name: PoseName): boolean;
  /** Starts the scripted run (loading its code first); resolves with its win moment in seconds from the start. */
  run(): Promise<number>;
  /** Advances the world by `seconds` in the demo's steps, then resolves once two frames are drawn. */
  step(seconds: number): Promise<void>;
}

declare global {
  interface Window {
    __blocky?: BlockyDevHooks;
  }
}

function afterFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const next = (left: number): void => {
      if (left <= 0) resolve();
      else requestAnimationFrame(() => next(left - 1));
    };
    next(count);
  });
}

export function createBlockyDevHooks(runtime: BlockyRuntime, onReserve: (px: number) => void, invalidate: (frames?: number) => void): BlockyDevHooks {
  return {
    ready: true,
    get time() {
      return runtime.time.t;
    },
    setReserve(px) {
      onReserve(px);
      runtime.rig.setSideReserve(px);
    },
    pose: (name) => runtime.pose(name),
    async run() {
      const demo = await runtime.demo();
      demo.run();
      return demo.length - WIN_BEFORE_END_SECONDS;
    },
    step(seconds) {
      for (let done = 0; done < seconds; done += STEP_SECONDS) runtime.tick(STEP_SECONDS);
      invalidate(SETTLE_FRAMES);
      return afterFrames(SETTLE_FRAMES + 1);
    },
  };
}
