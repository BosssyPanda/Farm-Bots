// The Watch replay's pace (coordinator check of PR 21): every lit line holds for at least one beat of 1.1 s.
import { afterEach, describe, expect, it, vi } from "vitest";
import { WATCH_BEAT_MS, holdBeat, lastLitFrame } from "@/lib/ui/watchPace";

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

  it("finds the last lit frame, or -1 when none lights", () => {
    expect(lastLitFrame([1, 2, null])).toBe(1);
    expect(lastLitFrame([7, 7])).toBe(1);
    expect(lastLitFrame([null])).toBe(-1);
  });
});
