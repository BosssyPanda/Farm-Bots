/**
 * The pace of a Watch replay (coordinator check of PR 21: the replay ran in half a second, too fast for a beginner).
 * Every frame that lights a line holds for one beat, the same 1.1 s the timed Watch gives each line, before the
 * replay plays on to the next frame; frames that light no line (the end frame) pass straight through. The player's
 * chosen speed for challenge runs is not touched: the hold pauses and resumes this replay only.
 */
export const WATCH_BEAT_MS = 1100;

/**
 * APPROVED (founder, 23 Dec 2026, "Faster after 10 lines"): in a long Watch the first 10 lit lines keep the 1.1 s beat and every
 * line after them holds for 0.35 s (77 s become about 39, 58 about 31; a Watch of 10 lines or fewer is unchanged).
 */
export const WATCH_FAST_AFTER_LINES = 10;
export const WATCH_FAST_BEAT_MS = 350;

/** How long the nth lit line (1 is the first) holds: the replay, Bossy, the lit line and the values all move on together. */
export function beatMs(litLine: number): number {
  return litLine <= WATCH_FAST_AFTER_LINES ? WATCH_BEAT_MS : WATCH_FAST_BEAT_MS;
}

/** How many frames up to and including `index` light a line: the number of the line that frame lights. */
export function litCount(frameLines: readonly (number | null)[], index: number): number {
  let count = 0;
  for (let i = 0; i <= index && i < frameLines.length; i += 1) if (frameLines[i] !== null) count += 1;
  return count;
}

export interface PaceControls {
  pause(): void;
  play(): void;
}

export type Schedule = (run: () => void, ms: number) => () => void;

const timer: Schedule = (run, ms) => {
  const id = setTimeout(run, ms);
  return () => clearTimeout(id);
};

/**
 * Holds the replay on frame `index` for one beat (beatMs: 1.1 s, 0.35 s after the 10th lit line) when that frame lights a line, then calls `play` and `onBeat`.
 * Returns the cancel for the waiting beat (a no-op when the frame lights none).
 */
export function holdBeat(frameLines: readonly (number | null)[], index: number, controls: PaceControls, onBeat: (index: number) => void, schedule: Schedule = timer): () => void {
  const line = frameLines[index];
  if (line === null || line === undefined) return () => undefined;
  controls.pause();
  return schedule(() => {
    controls.play();
    onBeat(index);
  }, beatMs(litCount(frameLines, index)));
}

/** The last frame that lights a line, or -1: Got it waits for that frame's beat. */
export function lastLitFrame(frameLines: readonly (number | null)[]): number {
  for (let i = frameLines.length - 1; i >= 0; i -= 1) if (frameLines[i] !== null) return i;
  return -1;
}

/**
 * How long a pressed Watch waits for the island to take its replay before the lines light on the timer instead
 * (coordinator check: a hidden tab, a cold load or no WebGL left the plank on Run with nothing happening).
 */
export const WATCH_TAKE_MS = 2000;

/** Whether the island has taken the Watch replay: it has reached the first frame that lights a line. */
export function replayTaken(frameLines: readonly (number | null)[], replayIndex: number | null): boolean {
  const first = frameLines.findIndex((line) => line !== null);
  return replayIndex !== null && first >= 0 && replayIndex >= first;
}

/** Calls `onFallback` after WATCH_TAKE_MS unless `taken()` says the island took the replay; returns the cancel. */
export function watchFallback(taken: () => boolean, onFallback: () => void, schedule: Schedule = timer): () => void {
  return schedule(() => {
    if (!taken()) onFallback();
  }, WATCH_TAKE_MS);
}
