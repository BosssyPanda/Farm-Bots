// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readHandoffEnvelope, type HandoffEnvelopeName } from "@/app/dev/playback/envelopes";
import { FarmModel, START_INDEX } from "@/lib/sim/farmModel";
import {
  MAX_FRAME_DT_MS,
  PLAYBACK_MS_PER_FRAME,
  PLAYBACK_SPEEDS,
  PlaybackController,
  type PlaybackSnapshot,
  type PlaybackSpeed,
  type Seekable,
} from "@/lib/sim/playbackController";
import { FREE_PLOT_START } from "@/lib/sim/types";

function modelOf(name: HandoffEnvelopeName): FarmModel {
  const run = readHandoffEnvelope(name).run;
  if (run === null) throw new Error(`${name} has no run`);
  return new FarmModel(run.frames, FREE_PLOT_START);
}

/** A Seekable with no farm behind it, for timing tests. */
class Counter implements Seekable {
  index = START_INDEX;

  constructor(readonly frameCount: number) {}

  seek(index: number): void {
    this.index = index;
  }
}

/** Plays `totalMs` of wall time in steps of `stepMs` and returns the frames advanced. */
function playFor(controller: PlaybackController, totalMs: number, stepMs: number): number {
  let advanced = 0;
  const steps = Math.round(totalMs / stepMs);
  for (let i = 0; i < steps; i += 1) advanced += controller.advance(stepMs);
  return advanced;
}

describe("PlaybackController: the clock", () => {
  it("plays one frame per 150 ms at 1x, the v1 rate (app/page.tsx PLAYBACK_MS)", () => {
    expect(PLAYBACK_MS_PER_FRAME).toBe(150);
    expect(PLAYBACK_SPEEDS).toEqual([0.5, 1, 2, 4, 8]);
    const model = modelOf("1-ok-mix");
    const controller = new PlaybackController(model);
    controller.play();
    expect(controller.advance(149)).toBe(0);
    expect(controller.frameIndex).toBe(START_INDEX);
    expect(controller.advance(1)).toBe(1);
    expect(controller.frameIndex).toBe(0);
    expect(model.index).toBe(0);
  });

  it.each(PLAYBACK_SPEEDS.map((speed) => [speed]))(
    "advances by elapsed time, not by calls: the same frames at 30, 60 and 144 Hz at %sx",
    (speed) => {
      const frames = [30, 60, 144].map((hz) => {
        const controller = new PlaybackController(new Counter(100_000), { speed });
        controller.play();
        return playFor(controller, 3_000, 1_000 / hz);
      });
      expect(frames).toEqual([1, 1, 1].map(() => (3_000 * speed) / PLAYBACK_MS_PER_FRAME));
    },
  );

  it("counts at most MAX_FRAME_DT_MS of one long gap (a hidden tab)", () => {
    const controller = new PlaybackController(new Counter(100));
    controller.play();
    expect(controller.advance(10_000)).toBe(Math.floor(MAX_FRAME_DT_MS / PLAYBACK_MS_PER_FRAME));
  });

  it("keeps partial progress across a speed change", () => {
    const controller = new PlaybackController(new Counter(100));
    controller.play();
    expect(controller.advance(75)).toBe(0);
    controller.setSpeed(2);
    expect(controller.advance(37.5)).toBe(1);
  });

  it("stops at the last frame and pauses there", () => {
    const controller = new PlaybackController(modelOf("1-ok-mix"), { speed: 8 });
    controller.play();
    playFor(controller, 5_000, 16);
    expect(controller.frameIndex).toBe(15);
    expect(controller.playing).toBe(false);
    expect(controller.advance(100)).toBe(0);
  });

  it("spends one frame's time on each frame whatever its tick: envelope 5's 399-tick jump", () => {
    const model = modelOf("5-frames-truncated");
    const controller = new PlaybackController(model);
    controller.seek(4997);
    controller.play();
    controller.advance(PLAYBACK_MS_PER_FRAME);
    expect([controller.frameIndex, model.tick]).toEqual([4998, 2486]);
    controller.advance(PLAYBACK_MS_PER_FRAME);
    expect([controller.frameIndex, model.tick]).toEqual([4999, 2885]);
    expect(controller.playing).toBe(false);
  });
});

describe("PlaybackController: controls", () => {
  it("restarts from the plot start when play is pressed at the end", () => {
    const model = modelOf("1-ok-mix");
    const controller = new PlaybackController(model);
    controller.skipToEnd();
    expect([controller.frameIndex, controller.playing]).toEqual([15, false]);
    controller.play();
    expect([controller.frameIndex, model.index, controller.playing]).toEqual([START_INDEX, START_INDEX, true]);
  });

  it("steps one frame, pausing, and stops at both ends without throwing", () => {
    const controller = new PlaybackController(modelOf("1-ok-mix"));
    controller.play();
    controller.step(1);
    expect([controller.frameIndex, controller.playing]).toEqual([0, false]);
    controller.step(-1);
    controller.step(-1);
    expect(controller.frameIndex).toBe(START_INDEX);
    controller.skipToEnd();
    controller.step(1);
    expect(controller.frameIndex).toBe(15);
  });

  it("keeps playing after a seek and restarts the frame clock", () => {
    const controller = new PlaybackController(new Counter(100));
    controller.play();
    controller.advance(100);
    controller.seek(5);
    expect(controller.advance(100)).toBe(0);
    expect(controller.advance(50)).toBe(1);
    expect([controller.frameIndex, controller.playing]).toEqual([6, true]);
  });

  it("cannot play a target with no frames", () => {
    const controller = new PlaybackController(new Counter(0));
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.play();
    expect([controller.frameIndex, controller.playing]).toEqual([START_INDEX, false]);
    expect(listener).not.toHaveBeenCalled();
  });

  it("rejects bad input with errors, never a silent clamp", () => {
    const controller = new PlaybackController(modelOf("1-ok-mix"));
    expect(() => controller.seek(1.5)).toThrow(RangeError);
    expect(() => controller.seek(16)).toThrow(RangeError);
    expect(() => controller.seek(-2)).toThrow(RangeError);
    expect(() => controller.advance(-1)).toThrow(RangeError);
    expect(() => controller.advance(Number.NaN)).toThrow(RangeError);
    expect(() => controller.setSpeed(3 as PlaybackSpeed)).toThrow(RangeError);
  });
});

describe("PlaybackController: ports and notifications", () => {
  it("uses an injected playback budget (the M1 step 10 port) instead of the v1 rate", () => {
    const budget = vi.fn((frameCount: number) => 20_000 / frameCount);
    const controller = new PlaybackController(new Counter(100), { budget });
    controller.play();
    expect(controller.advance(199)).toBe(0);
    expect(controller.advance(1)).toBe(1);
    expect(budget).toHaveBeenCalledWith(100);
  });

  it("throws when the budget gives an unusable frame time", () => {
    const controller = new PlaybackController(new Counter(100), { budget: () => 0 });
    controller.play();
    expect(() => controller.advance(16)).toThrow(RangeError);
  });

  it("tells subscribers what changed and why: user actions versus the clock", () => {
    const controller = new PlaybackController(new Counter(10));
    const seen: PlaybackSnapshot[] = [];
    const unsubscribe = controller.subscribe((snapshot) => seen.push(snapshot));
    controller.play();
    controller.advance(PLAYBACK_MS_PER_FRAME);
    controller.setSpeed(4);
    controller.pause();
    unsubscribe();
    controller.play();
    expect(seen.map(({ frameIndex, playing, speed, cause }) => [frameIndex, playing, speed, cause])).toEqual([
      [START_INDEX, true, 1, "user"],
      [0, true, 1, "clock"],
      [0, true, 4, "user"],
      [0, false, 4, "user"],
    ]);
    expect(seen[0].frameCount).toBe(10);
  });
});
