/**
 * The frame watch behind the automatic light mode: when the middle value of the last 60 frame intervals stays
 * above 22 ms for 3 seconds, it says "down" once (the host then takes one step down the quality tiers,
 * lib/stores/quality.ts). It never says "up". Pure logic over timestamps, so it is tested without a browser.
 *
 * What it does not count (founder rule, 2026-12-22):
 * - the first 3 seconds after an island has arrived (shaders compile, the camera glides in) and after each step;
 * - a hidden tab, an off-screen canvas, a picture standing still on purpose (no frame was due): the window empties;
 * - any frame while a run plays, waits for its reply or a win is on: not calm, so the window empties too, which
 *   keeps a step from ever landing in the middle of a run or a win.
 */

export const FRAME_WATCH = Object.freeze({
  /** How many frame intervals the middle value is taken over. */
  windowFrames: 60,
  /** A middle value above this (22 ms, under 45 frames per second) is slow. */
  slowMs: 22,
  /** It must stay slow this long before the watch says "down". */
  holdMs: 3000,
  /** Nothing is counted this long after an island arrived or a step was taken. */
  graceMs: 3000,
  /** An interval longer than this is a stall (a sleeping laptop, a debugger), not a frame time: dropped. */
  stallMs: 1000,
});

export interface FrameTick {
  /** performance.now() of this animation frame, in ms. */
  readonly now: number;
  /** A frame was due and the page can draw it: visible tab, canvas on screen, not still on purpose. */
  readonly drawing: boolean;
  /** No run is playing or waiting and no win is on. */
  readonly calm: boolean;
}

export interface FrameWatch {
  /** Every animation frame the governor ran; "down" when the light mode should take one step. */
  tick(frame: FrameTick): "down" | null;
  /** An island has arrived (or a step was taken): counting starts again after the grace time. */
  restart(now: number): void;
  /** The tab was hidden or the canvas left the screen: forget the frames so far. */
  interrupt(): void;
  /** The middle value of the window in ms, or null until the window is full (tests and the dev page). */
  median(): number | null;
}

/** The middle value of a list (the mean of the two middle ones for an even count). */
export function middleValue(values: ReadonlyArray<number>): number {
  if (values.length === 0) throw new RangeError("no values");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? (sorted[mid] as number) : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

export function createFrameWatch(limits: typeof FRAME_WATCH = FRAME_WATCH): FrameWatch {
  let previous: number | null = null;
  let quietUntil = Number.NEGATIVE_INFINITY;
  let slowSince: number | null = null;
  let recent: number[] = [];

  const forget = (): void => {
    previous = null;
    slowSince = null;
    recent = [];
  };

  const restart = (now: number): void => {
    forget();
    quietUntil = now + limits.graceMs;
  };

  return {
    restart,
    interrupt: forget,
    median: () => (recent.length < limits.windowFrames ? null : middleValue(recent)),
    tick({ now, drawing, calm }) {
      if (!drawing) {
        forget();
        return null;
      }
      const before = previous;
      previous = now;
      if (!calm) {
        recent = [];
        slowSince = null;
        return null;
      }
      if (now < quietUntil || before === null) return null;
      const interval = now - before;
      if (interval > limits.stallMs) return null;
      recent.push(interval);
      if (recent.length > limits.windowFrames) recent.shift();
      if (recent.length < limits.windowFrames) return null;
      if (middleValue(recent) <= limits.slowMs) {
        slowSince = null;
        return null;
      }
      slowSince ??= now;
      if (now - slowSince < limits.holdMs) return null;
      restart(now);
      return "down";
    },
  };
}

export interface BeatDeps {
  /** The tab is visible. */
  readonly visible: () => boolean;
  /** No run plays or waits for its reply and no win is on. */
  readonly calm: () => boolean;
  /** Takes the one step down. */
  readonly lower: () => void;
}

/** The governor's heartbeat (sceneBridge.ts `beat`) fed into a watch: a frame counts only when one was due in a visible tab. */
export function createBeatHandler(watch: FrameWatch, deps: BeatDeps): (due: boolean, now: number) => void {
  return (due, now) => {
    if (watch.tick({ now, drawing: due && deps.visible(), calm: deps.calm() }) === "down") deps.lower();
  };
}
