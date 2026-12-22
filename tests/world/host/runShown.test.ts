// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRunShownTracker } from "@/components/world/host/runShown";
import { isRunShown, SHOWN_MAX_SECONDS } from "@/lib/stores/runShown";
import splitHarvest from "@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json";
import { farmModelOf, START_INDEX, type FarmModel } from "@/lib/sim/farmModel";
import { parseReplayRun } from "@/lib/sim/parse";

/** Backend's real split-the-harvest reply (FIXTURE: a method challenge, one frame). */
const oneFrame = (): FarmModel => farmModelOf(parseReplayRun(splitHarvest.run));

describe("the run has been shown: the replay at its end and the stage not busy", () => {
  it("waits for the last frame, then for the stage's motion", () => {
    const clock = oneFrame();
    const tracker = createRunShownTracker();
    expect(clock.index).toBe(START_INDEX);
    expect(tracker.update(clock, false, false, 0)).toBe(false);
    clock.seek(0);
    expect(tracker.update(clock, true, false, 1)).toBe(false);
    expect(isRunShown(clock)).toBe(false);
    expect(tracker.update(clock, false, false, 1.4)).toBe(true);
    expect(isRunShown(clock)).toBe(true);
  });

  it("gives up waiting for a stage that stays busy after SHOWN_MAX_SECONDS", () => {
    const clock = oneFrame();
    clock.seek(0);
    const tracker = createRunShownTracker();
    expect(tracker.update(clock, true, false, 10)).toBe(false);
    expect(tracker.update(clock, true, false, 10 + SHOWN_MAX_SECONDS - 0.1)).toBe(false);
    expect(tracker.update(clock, true, false, 10 + SHOWN_MAX_SECONDS)).toBe(true);
  });

  it("does not wait under reduced motion, and a new clock starts unshown", () => {
    const first = oneFrame();
    first.seek(0);
    const tracker = createRunShownTracker();
    expect(tracker.update(first, true, true, 0)).toBe(true);
    const second = oneFrame();
    expect(tracker.update(second, false, false, 1)).toBe(false);
    expect(isRunShown(second)).toBe(false);
  });
});

describe("waitForShownRun", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("finishes the replay when the island says shown, or after the page's own bound when no island does", async () => {
    const { waitForShownRun } = await import("@/components/screens/kitIsland/useKitRun");
    const { attachPlayback, usePlaybackStore, playPlayback, advancePlayback, detachPlayback } = await import("@/lib/stores/playback");
    const { markRunShown } = await import("@/lib/stores/runShown");
    const finish = vi.fn();
    const stop = waitForShownRun(finish);
    const clock = oneFrame();
    attachPlayback(clock);
    playPlayback();
    advancePlayback(200);
    expect(usePlaybackStore.getState().frameIndex).toBe(0);
    expect(finish).not.toHaveBeenCalled();
    markRunShown(clock);
    expect(finish).toHaveBeenCalledTimes(1);
    const other = oneFrame();
    attachPlayback(other);
    playPlayback();
    advancePlayback(200);
    vi.advanceTimersByTime((SHOWN_MAX_SECONDS + 0.4) * 1000);
    expect(finish).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(200);
    expect(finish).toHaveBeenCalledTimes(2);
    stop();
    detachPlayback();
  });
});
