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
 * Holds the replay on frame `index` for one beat (beatMs: 1.1 s, 0.35 s after the 10th lit line) when that frame lights a line,
 * lights the lines the program runs before its next action (`between`), then calls `play` and `onBeat`.
 * Returns the cancel for the waiting beat (a no-op when the frame lights none).
 */
export function holdBeat(
  frameLines: readonly (number | null)[],
  index: number,
  controls: PaceControls,
  onBeat: (index: number) => void,
  schedule: Schedule = timer,
  between: { readonly lines: readonly BetweenLine[]; readonly onLine: (at: number | null) => void } = { lines: [], onLine: () => undefined },
): () => void {
  const line = frameLines[index];
  if (line === null || line === undefined) return () => undefined;
  controls.pause();
  between.onLine(null);
  let cancel = schedule(() => {
    cancel = walkBetween(
      between.lines,
      index,
      between.onLine,
      () => {
        controls.play();
        onBeat(index);
      },
      schedule,
    );
  }, beatMs(litCount(frameLines, index)));
  return () => cancel();
}

/** A line the program runs between 2 frames of a Watch: no action of Bossy, such as the for line that is asked again. */
export interface BetweenLine {
  /** The index of the frame it follows; -1 before the first. */
  readonly after: number;
  readonly line: number;
  /** What the line did: "0 < 3 is true", "count = 2"; null for nothing to say. */
  readonly tag: string | null;
  /** The file of the line, named only in a program of several files. */
  readonly file: string | null;
}

/**
 * PENDING THE OWNER'S YES (24 December 2026): every line lights, not only the lines on which Bossy acts. Long enough to read the tag hold
 * the first 8 lines in between, every line that is new or has something to say for the first time, and the last one; a test that answers differently than the time before (the loop
 * ends, the if says no) holds a little shorter; every other line races by, so a long Watch grows by about 10 seconds only.
 */
export const BETWEEN_SLOW_LINES = 8;
export const BETWEEN_BEAT_MS = 900;
export const BETWEEN_TURN_BEAT_MS = 600;
export const BETWEEN_FAST_BEAT_MS = 120;

/** How long each line in between stays lit. */
export function betweenBeats(lines: readonly BetweenLine[]): readonly number[] {
  const seen = new Set<string>();
  const spoke = new Set<string>();
  const answers = new Map<string, string>();
  return lines.map(({ line, file, tag }, at) => {
    const place = `${file ?? ""}:${line}`;
    const answer = /(?:^| is )(true|false)$/.exec(tag ?? "")?.[1];
    const turned = answer !== undefined && answers.has(place) && answers.get(place) !== answer;
    if (answer !== undefined) answers.set(place, answer);
    const isNew = !seen.has(place) || (tag !== null && !spoke.has(place));
    seen.add(place);
    if (tag !== null) spoke.add(place);
    if (at < BETWEEN_SLOW_LINES || isNew || at === lines.length - 1) return BETWEEN_BEAT_MS;
    return turned ? BETWEEN_TURN_BEAT_MS : BETWEEN_FAST_BEAT_MS;
  });
}

/**
 * Lights the lines that follow frame `index` one after another (`onLine` gets the line's place in `lines`), then calls `done`; at
 * once when none follows. The last one stays lit until the next action lights its own line. Returns the cancel for the waiting line.
 */
export function walkBetween(lines: readonly BetweenLine[], index: number, onLine: (at: number) => void, done: () => void, schedule: Schedule = timer): () => void {
  let cancel: () => void = () => undefined;
  const beats = betweenBeats(lines);
  const light = (at: number): void => {
    if (at < 0 || lines[at]?.after !== index) {
      done();
      return;
    }
    onLine(at);
    cancel = schedule(() => light(at + 1), beats[at]);
  };
  light(lines.findIndex((entry) => entry.after === index));
  return () => cancel();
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
