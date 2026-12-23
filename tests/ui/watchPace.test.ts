// The Watch replay's pace (coordinator check of PR 21): every lit line holds for at least one beat of 1.1 s.
import { afterEach, describe, expect, it, vi } from "vitest";
import { WATCH_BEAT_MS, WATCH_FAST_BEAT_MS, WATCH_TAKE_MS, beatMs, litCount, holdBeat, lastLitFrame, replayTaken, watchFallback } from "@/lib/ui/watchPace";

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
