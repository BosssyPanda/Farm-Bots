// The Watch replay's pace (coordinator check of PR 21): every lit line holds for at least one beat of 1.1 s.
import { afterEach, describe, expect, it, vi } from "vitest";
import { BETWEEN_BEAT_MS, BETWEEN_FAST_BEAT_MS, BETWEEN_TURN_BEAT_MS, betweenBeats, WATCH_BEAT_MS, WATCH_FAST_BEAT_MS, WATCH_TAKE_MS, beatMs, litCount, holdBeat, lastLitFrame, replayTaken, walkBetween, watchFallback, type BetweenLine } from "@/lib/ui/watchPace";

afterEach(() => {
  vi.useRealTimers();
});

describe("the Watch replay's beat", () => {
  it("holds a lit frame for 1.1 s before playing on, and lets an unlit frame pass", () => {
    vi.useFakeTimers();
    const controls = { pause: vi.fn(), play: vi.fn() };
    const onBeat = vi.fn();
    holdBeat([2, null], 0, controls, onBeat);
    expect(controls.pause).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(WATCH_BEAT_MS - 1);
    expect(controls.play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(controls.play).toHaveBeenCalledTimes(1);
    expect(onBeat).toHaveBeenCalledWith(0);
    holdBeat([2, null], 1, controls, onBeat);
    expect(controls.pause).toHaveBeenCalledTimes(1);
  });

  it("a cancelled beat never plays on (the player left the step)", () => {
    vi.useFakeTimers();
    const controls = { pause: vi.fn(), play: vi.fn() };
    const cancel = holdBeat([1], 0, controls, () => undefined);
    cancel();
    vi.advanceTimersByTime(WATCH_BEAT_MS * 2);
    expect(controls.play).not.toHaveBeenCalled();
  });

  it("a 2-line Watch takes at least 2.2 s from Run to Got it", () => {
    vi.useFakeTimers();
    const frameLines = [1, 2, null];
    let index = 0;
    let beat = -1;
    const start = Date.now();
    const controls = { pause: () => undefined, play: () => (index += 1) };
    // Each frame the replay reaches gets its hold; playing on moves to the next frame at once (the fastest replay).
    while (index < frameLines.length - 1 || beat < lastLitFrame(frameLines)) {
      const at = index;
      holdBeat(frameLines, at, controls, (done) => (beat = done));
      vi.advanceTimersByTime(WATCH_BEAT_MS);
      if (index === at && frameLines[at] === null) break;
    }
    expect(beat).toBe(lastLitFrame(frameLines));
    expect(Date.now() - start).toBeGreaterThanOrEqual(2 * WATCH_BEAT_MS);
  });

  it("holds 1.1 s for each of the first 10 lit lines and 0.35 s for every line after (founder, 23 Dec 2026)", () => {
    expect([1, 5, 10].map(beatMs)).toEqual([1100, 1100, 1100]);
    expect([11, 12, 80].map(beatMs)).toEqual([350, 350, 350]);
    expect(WATCH_FAST_BEAT_MS).toBe(350);
    // 70 lit frames: 10 x 1.1 s + 60 x 0.35 s = 32 s, where it was 77 s
    const lines = Array.from({ length: 70 }, (_, i) => i + 1);
    const total = lines.reduce((sum, _, i) => sum + beatMs(litCount(lines, i)), 0);
    expect(total).toBe(10 * 1100 + 60 * 350);
    // A 10-line Watch is as it was
    const short = lines.slice(0, 10);
    expect(short.reduce((sum, _, i) => sum + beatMs(litCount(short, i)), 0)).toBe(10 * WATCH_BEAT_MS);
  });

  it("counts a frame that lights no line as part of the previous line, not as a new one", () => {
    expect(litCount([1, null, null, 2, null], 4)).toBe(2);
    const frames = [...Array.from({ length: 10 }, (_, i) => i + 1), null, 11];
    vi.useFakeTimers();
    const controls = { pause: vi.fn(), play: vi.fn() };
    holdBeat(frames, 11, controls, () => undefined);
    vi.advanceTimersByTime(WATCH_FAST_BEAT_MS);
    expect(controls.play).toHaveBeenCalledTimes(1);
  });

  it("finds the last lit frame, or -1 when none lights", () => {
    expect(lastLitFrame([1, 2, null])).toBe(1);
    expect(lastLitFrame([7, 7])).toBe(1);
    expect(lastLitFrame([null])).toBe(-1);
  });
});

describe("when the island does not take the Watch replay (a hidden tab, a cold load, no WebGL)", () => {
  it("counts the replay as taken only once it reaches its first lit frame", () => {
    expect(replayTaken([1, 2, null], null)).toBe(false);
    expect(replayTaken([1, 2, null], -1)).toBe(false);
    expect(replayTaken([1, 2, null], 0)).toBe(true);
    expect(replayTaken([null, 3], 0)).toBe(false);
    expect(replayTaken([null, 3], 1)).toBe(true);
  });

  it("falls back to the timed lines 2 s after Run when the island has not taken it", () => {
    vi.useFakeTimers();
    const onFallback = vi.fn();
    watchFallback(() => false, onFallback);
    vi.advanceTimersByTime(WATCH_TAKE_MS - 1);
    expect(onFallback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onFallback).toHaveBeenCalledTimes(1);
  });

  it("keeps the replay when the island takes it in time, whether the check or the cancel sees it", () => {
    vi.useFakeTimers();
    const onFallback = vi.fn();
    watchFallback(() => true, onFallback);
    const cancel = watchFallback(() => false, onFallback);
    cancel();
    vi.advanceTimersByTime(WATCH_TAKE_MS * 2);
    expect(onFallback).not.toHaveBeenCalled();
  });
});

describe("the lines between 2 actions of Bossy", () => {
  const line = (after: number, at: number, tag: string | null = null): BetweenLine => ({ after, line: at, tag, file: null });
  // The Loop Repeats: the for line and the watch line come before the plant (frame 0), and again after the move (frame 1).
  const LINES = [line(-1, 1, "0 < 3 is true"), line(-1, 2), line(1, 1, "1 < 3 is true"), line(1, 2), line(3, 1, "2 < 3 is true")];

  it("light one after another, each long enough to read its tag, and only then the replay plays on", () => {
    vi.useFakeTimers();
    const controls = { pause: vi.fn(), play: vi.fn() };
    const onLine = vi.fn();
    const onBeat = vi.fn();
    holdBeat([3, 4, 3, 4, null], 1, controls, onBeat, undefined, { lines: LINES, onLine });
    // The action's own line first.
    expect(onLine.mock.calls).toEqual([[null]]);
    vi.advanceTimersByTime(WATCH_BEAT_MS);
    expect(onLine.mock.calls).toEqual([[null], [2]]);
    expect(controls.play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(BETWEEN_BEAT_MS);
    expect(onLine.mock.calls).toEqual([[null], [2], [3]]);
    vi.advanceTimersByTime(BETWEEN_BEAT_MS);
    // The last one stays lit while Bossy sets off: the light never jumps back.
    expect(onLine.mock.calls).toEqual([[null], [2], [3]]);
    expect(controls.play).toHaveBeenCalledTimes(1);
    expect(onBeat).toHaveBeenCalledWith(1);
  });

  it("before the first action they light first; a frame that none follows plays on at once", () => {
    vi.useFakeTimers();
    const onLine = vi.fn();
    const done = vi.fn();
    walkBetween(LINES, -1, onLine, done);
    expect(onLine).toHaveBeenLastCalledWith(0);
    vi.advanceTimersByTime(BETWEEN_BEAT_MS * 2);
    expect(onLine).toHaveBeenLastCalledWith(1);
    expect(done).toHaveBeenCalledTimes(1);
    onLine.mockClear();
    walkBetween(LINES, 0, onLine, done);
    expect(onLine).not.toHaveBeenCalled();
    expect(done).toHaveBeenCalledTimes(2);
  });

  it("a cancel stops them where they are (a sheet opened, the player left)", () => {
    vi.useFakeTimers();
    const onLine = vi.fn();
    const done = vi.fn();
    const cancel = walkBetween(LINES, -1, onLine, done);
    vi.advanceTimersByTime(BETWEEN_BEAT_MS);
    cancel();
    vi.advanceTimersByTime(BETWEEN_BEAT_MS * 5);
    expect(onLine.mock.calls).toEqual([[0], [1]]);
    expect(done).not.toHaveBeenCalled();
  });

  it("after the first 8, lines the player has seen race by: a Watch with 80 of them grows by 17 s, not by 72", () => {
    vi.useFakeTimers();
    const many = Array.from({ length: 80 }, (_, i) => line(0, (i % 4) + 1));
    const done = vi.fn();
    walkBetween(many, 0, () => undefined, done);
    // The first 8 and the last one hold.
    const all = 9 * BETWEEN_BEAT_MS + 71 * BETWEEN_FAST_BEAT_MS;
    vi.advanceTimersByTime(all - 1);
    expect(done).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(done).toHaveBeenCalledTimes(1);
    expect(all).toBe(16_620);
  });

  it("the moment a loop ends or an if changes its answer never races by, nor does a new line", () => {
    const tagged = (at: number, tag: string | null): BetweenLine => ({ ...line(0, at), tag });
    const loop = Array.from({ length: 12 }, (_, i) => tagged((i % 2) + 1, i % 2 === 0 ? `${i / 2} < 6 is true` : null));
    const beats = betweenBeats([...loop, tagged(1, "6 < 6 is false"), tagged(9, "sum = 4"), tagged(1, "0 < 6 is true"), tagged(2, null), tagged(2, null)]);
    // A call line lights before its method, and again with the value: that second time it speaks for the first time.
    const called = betweenBeats([...loop, tagged(5, null), tagged(7, "gives back 3"), tagged(5, "a = 3"), tagged(5, "a = 4"), tagged(1, "1 < 6 is true")]);
    expect(called.slice(12)).toEqual([BETWEEN_BEAT_MS, BETWEEN_BEAT_MS, BETWEEN_BEAT_MS, BETWEEN_FAST_BEAT_MS, BETWEEN_BEAT_MS]);
    expect(beats.slice(8)).toEqual([BETWEEN_FAST_BEAT_MS, BETWEEN_FAST_BEAT_MS, BETWEEN_FAST_BEAT_MS, BETWEEN_FAST_BEAT_MS, BETWEEN_TURN_BEAT_MS, BETWEEN_BEAT_MS, BETWEEN_TURN_BEAT_MS, BETWEEN_FAST_BEAT_MS, BETWEEN_BEAT_MS]);
  });
});
