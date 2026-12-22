// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import { createSceneActivity } from "@/components/world/scene/sceneBridge";
import { createBeatHandler, createFrameWatch, FRAME_WATCH, middleValue, type FrameWatch } from "@/components/world/host/qualityWatch";
import { needsScene } from "@/components/world/host/blockyComposer";
import { mapIsMoving } from "@/components/world/host/useBlockyQuality";
import { RENDER_SETTINGS } from "@/components/world/host/qualitySettings";
import { QUALITY_TIERS, lowerDetectedTier, lowerTier, selectEffectiveTier, setQualityOverride, START_TIER, useQualityStore } from "@/lib/stores/quality";

/** Feeds frames `interval` ms apart until the first "down" (at most `limit` frames); returns the time and how many frames it took. */
function feedUntilDown(watch: FrameWatch, start: number, interval: number, limit = 2000): { now: number; frames: number } {
  let now = start;
  for (let k = 1; k <= limit; k += 1) {
    now += interval;
    if (watch.tick({ now, drawing: true, calm: true }) === "down") return { now, frames: k };
  }
  throw new Error("the watch never said down");
}

/** Feeds `count` frames `interval` ms apart from `start`, calm and drawing; returns the time after the last and every "down". */
function feed(watch: FrameWatch, start: number, count: number, interval: number, over: { drawing?: boolean; calm?: boolean } = {}): { now: number; downs: number } {
  let now = start;
  let downs = 0;
  for (let k = 0; k < count; k += 1) {
    now += interval;
    if (watch.tick({ now, drawing: over.drawing ?? true, calm: over.calm ?? true }) === "down") downs += 1;
  }
  return { now, downs };
}

describe("middleValue", () => {
  it("takes the middle of an odd list, the mean of the two middle ones of an even list, and ignores the order", () => {
    expect(middleValue([9, 1, 5])).toBe(5);
    expect(middleValue([4, 1, 3, 2])).toBe(2.5);
    expect(() => middleValue([])).toThrow(RangeError);
  });
});

describe("frame watch: when it says down", () => {
  it("says down once the middle value of 60 frames has stayed above 22 ms for 3 s, after the 3 s that follow an arrival", () => {
    const watch = createFrameWatch();
    watch.restart(0);
    // 40 ms frames: the arrival's 3 s are not counted, then 60 frames fill the window (2.4 s), then 3 s must pass.
    const first = feed(watch, 0, 74, 40);
    expect(first.downs).toBe(0);
    const second = feed(watch, first.now, 200, 40);
    expect(second.downs).toBe(1);
  });

  it("holds for the full 3 s: slow frames for 2.9 s after a full window are not enough", () => {
    const watch = createFrameWatch();
    watch.restart(0);
    const start = feed(watch, 0, 75, 40); // arrival grace passed, window full of 40 ms frames, slow since about 5.4 s
    expect(start.downs).toBe(0);
    const brief = feed(watch, start.now, 70, 40); // 2.8 s more
    expect(brief.downs).toBe(0);
  });

  it("never says down for a steady 60 frames per second or for 21 ms frames, however long it runs (2 minutes)", () => {
    for (const interval of [16.7, 21]) {
      const watch = createFrameWatch();
      watch.restart(0);
      const run = feed(watch, 0, Math.ceil(120_000 / interval), interval);
      expect(run.downs).toBe(0);
    }
  });

  it("looks at the middle value, not the average: a few long frames among fast ones do not count", () => {
    const watch = createFrameWatch();
    watch.restart(0);
    let now = 0;
    let downs = 0;
    for (let k = 0; k < 2000; k += 1) {
      now += k % 5 === 0 ? 90 : 16; // a fifth of the frames are 90 ms, the middle value stays 16 ms
      if (watch.tick({ now, drawing: true, calm: true }) === "down") downs += 1;
    }
    expect(downs).toBe(0);
    expect(watch.median()).toBe(16);
  });

  it("stops the hold when the middle value comes back to 22 ms or less", () => {
    const watch = createFrameWatch();
    watch.restart(0);
    const slow = feed(watch, 0, 75, 40);
    const recovered = feed(watch, slow.now, 80, 16); // the window turns fast: the hold is cancelled
    const again = feed(watch, recovered.now, 70, 40); // slow again, but 2.8 s is not 3 s
    expect(slow.downs + recovered.downs + again.downs).toBe(0);
  });

  it("takes one step at a time: after a down it counts nothing for 3 s, then needs a full window and a new 3 s hold", () => {
    const watch = createFrameWatch();
    watch.restart(0);
    const first = feedUntilDown(watch, 0, 40);
    expect(first.frames).toBeGreaterThanOrEqual(75 + 60 + 74);
    expect(first.frames).toBeLessThanOrEqual(75 + 60 + 76);
    // 3 s of grace (75 frames of 40 ms), 60 frames to fill the window, 3 s (75 frames) to hold.
    const second = feedUntilDown(watch, first.now, 40);
    expect(second.frames).toBeGreaterThanOrEqual(75 + 60 + 74);
    expect(second.frames).toBeLessThanOrEqual(75 + 60 + 76);
  });
});

describe("frame watch: what it does not count", () => {
  let watch: FrameWatch;
  beforeEach(() => {
    watch = createFrameWatch();
    watch.restart(0);
  });

  it("does not count the first 3 s after an island has arrived, however slow", () => {
    const first = feed(watch, 0, 74, 40); // 2.96 s
    expect(first.downs).toBe(0);
    expect(watch.median()).toBeNull();
  });

  it("does not count frames while nothing is due (a picture standing still, a hidden tab): the window empties", () => {
    const warm = feed(watch, 0, 140, 40);
    expect(warm.downs).toBe(0);
    expect(watch.median()).toBe(40);
    const still = feed(watch, warm.now, 300, 40, { drawing: false });
    expect(still.downs).toBe(0);
    expect(watch.median()).toBeNull();
    // The first frame after the pause has no previous frame, so the pause is no interval.
    watch.tick({ now: still.now + 10_000, drawing: true, calm: true });
    expect(watch.median()).toBeNull();
  });

  it("drops a stall of more than 1 s (a sleeping laptop) as an interval", () => {
    const warm = feed(watch, 0, 300, 16);
    watch.tick({ now: warm.now + 5_000, drawing: true, calm: true });
    expect(watch.median()).toBe(16);
  });

  it("never says down in the middle of a run or a win: slow frames while it is not calm are not counted, and it can fire only after calm frames fill a new window", () => {
    const busy = feed(watch, 0, 600, 40, { calm: false }); // 24 s of slow frames during a run
    expect(busy.downs).toBe(0);
    expect(watch.median()).toBeNull();
    const calmAgain = feed(watch, busy.now, 70, 40); // calm again: the window refills (2.4 s) and the hold starts
    expect(calmAgain.downs).toBe(0);
    const later = feed(watch, calmAgain.now, 200, 40);
    expect(later.downs).toBe(1);
  });

  it("a run that begins during the hold cancels it: the step does not land mid-run", () => {
    const hold = feed(watch, 0, 130, 40); // slow for a while, the hold is under way (not yet 3 s)
    expect(hold.downs).toBe(0);
    const run = feed(watch, hold.now, 100, 40, { calm: false });
    expect(run.downs).toBe(0);
    const after = feed(watch, run.now, 20, 40);
    expect(after.downs).toBe(0);
  });

  it("restart (an island arrived, or a step was taken) empties the window and starts the 3 s again", () => {
    const warm = feed(watch, 0, 100, 40);
    watch.restart(warm.now);
    expect(watch.median()).toBeNull();
    const after = feed(watch, warm.now, 74, 40);
    expect(after.downs).toBe(0);
    expect(watch.median()).toBeNull();
  });

  it("uses the 3 documented numbers", () => {
    expect([FRAME_WATCH.windowFrames, FRAME_WATCH.slowMs, FRAME_WATCH.holdMs, FRAME_WATCH.graceMs]).toEqual([60, 22, 3000, 3000]);
  });
});

describe("the heartbeat feeds the watch and the store takes the step", () => {
  beforeEach(() => {
    useQualityStore.setState(useQualityStore.getInitialState(), true);
  });

  it("steps high to medium to lite on slow beats, keeps going no lower, and never goes up", () => {
    const activity = createSceneActivity();
    const watch = createFrameWatch();
    watch.restart(0);
    const seen: string[] = [];
    const lowerOnce = (): void => {
      lowerDetectedTier();
      const tier = selectEffectiveTier(useQualityStore.getState());
      if (seen[seen.length - 1] !== tier) seen.push(tier);
    };
    activity.setBeat(
      createBeatHandler(watch, {
        visible: () => true,
        calm: () => true,
        lower: lowerOnce,
      }),
    );
    let now = 0;
    for (let k = 0; k < 1500; k += 1) {
      now += 40;
      activity.beat(true, now);
    }
    expect(seen).toEqual(["medium", "lite"]);
    for (let k = 0; k < 1500; k += 1) {
      now += 8;
      activity.beat(true, now);
    }
    expect(selectEffectiveTier(useQualityStore.getState())).toBe("lite");
  });

  it("counts nothing while the tab is hidden, and a beat with no frame due empties the window", () => {
    const watch = createFrameWatch();
    watch.restart(0);
    let visible = true;
    const handler = createBeatHandler(watch, { visible: () => visible, calm: () => true, lower: () => undefined });
    for (let k = 1; k <= 140; k += 1) handler(true, k * 40);
    expect(watch.median()).toBe(40);
    visible = false;
    handler(true, 9000);
    expect(watch.median()).toBeNull();
    visible = true;
    handler(false, 9040);
    expect(watch.median()).toBeNull();
  });

  it("a scene activity with no listener ignores the beat, and setBeat(null) removes it", () => {
    const activity = createSceneActivity();
    expect(() => activity.beat(true, 1)).not.toThrow();
    let beats = 0;
    activity.setBeat(() => (beats += 1));
    activity.beat(true, 1);
    activity.setBeat(null);
    activity.beat(true, 2);
    expect(beats).toBe(1);
  });
});

describe("the tiers", () => {
  beforeEach(() => {
    useQualityStore.setState(useQualityStore.getInitialState(), true);
  });

  it("a visit starts on high and lowerTier goes high, medium, lite, then null", () => {
    expect(START_TIER).toBe("high");
    expect(selectEffectiveTier(useQualityStore.getState())).toBe("high");
    expect([lowerTier("high"), lowerTier("medium"), lowerTier("lite")]).toEqual(["medium", "lite", null]);
    expect(lowerDetectedTier()).toBe("medium");
    expect(lowerDetectedTier()).toBe("lite");
    expect(lowerDetectedTier()).toBeNull();
    expect(useQualityStore.getState().detected).toBe("lite");
  });

  it("the Settings override wins, and handing it back returns to the step the watch reached", () => {
    lowerDetectedTier();
    setQualityOverride("high");
    expect(selectEffectiveTier(useQualityStore.getState())).toBe("high");
    setQualityOverride(null);
    expect(selectEffectiveTier(useQualityStore.getState())).toBe("medium");
  });

  it("high is today's picture, and each step down never costs more than the one above", () => {
    expect(RENDER_SETTINGS.high).toEqual({ maxDpr: 1.5, shadowSize: 2048, shadowEvery: 2, bloomLevels: 7, fxaa: true });
    const [lite, medium, high] = QUALITY_TIERS.map((tier) => RENDER_SETTINGS[tier]);
    for (const [lower, upper] of [
      [lite, medium],
      [medium, high],
    ] as const) {
      expect(lower!.maxDpr).toBeLessThanOrEqual(upper!.maxDpr);
      expect(lower!.shadowSize).toBeLessThanOrEqual(upper!.shadowSize);
      expect(lower!.shadowEvery).toBeGreaterThanOrEqual(upper!.shadowEvery);
      expect(lower!.bloomLevels).toBeLessThanOrEqual(upper!.bloomLevels);
      expect(Number(lower!.fxaa)).toBeLessThanOrEqual(Number(upper!.fxaa));
    }
  });
});

describe("the quality step and the world map", () => {
  it("a new composer (the step made one on the stage's empty scene) is given the shown island's scene again", () => {
    const island = {};
    const first = {};
    expect(needsScene(null, island, first)).toBe(true);
    expect(needsScene({ island, composer: first }, island, first)).toBe(false);
    expect(needsScene({ island, composer: first }, {}, first)).toBe(true);
    expect(needsScene({ island, composer: first }, island, {})).toBe(true);
  });

  it("the step never lands while the map flies, fades or reveals: not calm, so the window empties", () => {
    expect(mapIsMoving(null)).toBe(false);
    expect(mapIsMoving({ stage: "idle", blend: 1 })).toBe(false);
    expect(mapIsMoving({ stage: "idle", blend: 0 })).toBe(false);
    for (const stage of ["reveal", "out", "in", "fade-out", "fade-in"]) expect(mapIsMoving({ stage, blend: 1 })).toBe(true);
    expect(mapIsMoving({ stage: "idle", blend: 0.5 })).toBe(true);
    const watch = createFrameWatch();
    watch.restart(0);
    let stage = "out";
    let downs = 0;
    const handler = createBeatHandler(watch, { visible: () => true, calm: () => !mapIsMoving({ stage, blend: 1 }), lower: () => (downs += 1) });
    for (let k = 1; k <= 400; k += 1) handler(true, k * 40);
    expect(downs).toBe(0);
    stage = "idle";
    for (let k = 401; k <= 800; k += 1) handler(true, k * 40);
    expect(downs).toBeGreaterThanOrEqual(1);
  });
});
