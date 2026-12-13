// @vitest-environment node
import { describe, expect, it } from "vitest";
import firstSprout from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import { createReplayDriver, type ReplayTile, type ReplayWorld } from "@/components/world/host/replayDriver";
import { farmModelOf, START_INDEX, type FarmModel } from "@/lib/sim/farmModel";
import { parseReplayRun } from "@/lib/sim/parse";
import type { PlotSize } from "@/lib/sim/types";

/** Backend's real first-sprout reply (FIXTURE: the reference solution, 7 frames on a 7 x 1 plot). */
const sproutRun = (): FarmModel => farmModelOf(parseReplayRun(firstSprout.run));
/** One frame each 0.15 s, the playback store's pace at speed 1. */
const STEP = 0.15;

interface Recorded {
  readonly calls: string[];
  plot: PlotSize | null;
  stages: number[];
  drone: ReplayTile | null;
  readonly flights: number[];
}

/** A world that records every call and keeps the tile stages and Bossy's tile the calls leave. */
function recordingWorld(): { readonly world: ReplayWorld; readonly seen: Recorded } {
  const seen: Recorded = { calls: [], plot: null, stages: [], drone: null, flights: [] };
  const at = (tile: ReplayTile): number => tile.y * (seen.plot?.width ?? 0) + tile.x;
  const fill = (stageAt: (x: number, y: number) => number): void => {
    const width = seen.plot?.width ?? 0;
    seen.stages = seen.stages.map((_, index) => stageAt(index % width, Math.floor(index / width)));
  };
  const world: ReplayWorld = {
    start(plot, stageAt, drone, running) {
      seen.calls.push(`start ${plot.width}x${plot.height} at ${drone.x},${drone.y}${running ? " running" : ""}`);
      seen.plot = plot;
      seen.stages = Array.from({ length: plot.width * plot.height }, () => 0);
      fill(stageAt);
      seen.drone = drone;
    },
    plant(tile) {
      seen.calls.push(`plant ${tile.x},${tile.y}`);
      seen.stages[at(tile)] = 1;
    },
    grow(tile, stage) {
      seen.calls.push(`grow ${tile.x},${tile.y} ${stage}`);
      seen.stages[at(tile)] = stage;
    },
    harvest(tile) {
      seen.calls.push(`harvest ${tile.x},${tile.y}`);
      seen.stages[at(tile)] = 0;
    },
    set(stageAt) {
      seen.calls.push("set");
      fill(stageAt);
    },
    fly(tile, seconds) {
      seen.calls.push(`fly ${tile.x},${tile.y}`);
      seen.flights.push(seconds);
      seen.drone = tile;
    },
    place(tile) {
      seen.calls.push(`place ${tile.x},${tile.y}`);
      seen.drone = tile;
    },
    dip() {
      seen.calls.push("dip");
    },
  };
  return { world, seen };
}

/** Plays the whole run one frame per drawn frame, as the playback store moves the clock. */
function playThrough(driver: ReturnType<typeof createReplayDriver>, model: FarmModel, from: number, reduced = false): number {
  let now = from;
  driver.sync(model, now, reduced);
  for (let index = 0; index < model.frameCount; index += 1) {
    model.seek(index);
    now += STEP;
    driver.sync(model, now, reduced);
  }
  return now;
}

describe("the block island's replay driver on first-sprout's real frames", () => {
  it("starts on the 7 x 1 plot, then plants WHEAT on (1,0), (2,0) and (3,0) and leaves Bossy on (3,0)", () => {
    const { world, seen } = recordingWorld();
    playThrough(createReplayDriver(world), sproutRun(), 0);
    expect(seen.calls[0]).toBe("start 7x1 at 0,0 running");
    expect(seen.calls.filter((call) => call.startsWith("plant"))).toEqual(["plant 1,0", "plant 2,0", "plant 3,0"]);
    expect(seen.calls.filter((call) => call.startsWith("fly"))).toEqual(["fly 1,0", "fly 2,0", "fly 3,0"]);
    expect(seen.calls.filter((call) => call === "dip")).toHaveLength(3);
    expect(seen.calls.some((call) => call.startsWith("harvest"))).toBe(false);
    expect(seen.stages.map((stage) => stage > 0)).toEqual([false, true, true, true, false, false, false]);
    expect(seen.drone).toEqual({ x: 3, y: 0 });
    for (const seconds of seen.flights) expect(seconds).toBeCloseTo(STEP, 5);
  });

  it("resets the field and Bossy to a second run's start, then plays it again", () => {
    const { world, seen } = recordingWorld();
    const driver = createReplayDriver(world);
    const now = playThrough(driver, sproutRun(), 0);
    seen.calls.length = 0;
    const again = sproutRun();
    driver.sync(again, now, false);
    expect(seen.calls).toEqual(["start 7x1 at 0,0 running"]);
    expect(seen.stages.every((stage) => stage === 0)).toBe(true);
    expect(seen.drone).toEqual({ x: 0, y: 0 });
    playThrough(driver, again, now);
    expect(seen.calls.filter((call) => call.startsWith("plant"))).toEqual(["plant 1,0", "plant 2,0", "plant 3,0"]);
    expect(seen.drone).toEqual({ x: 3, y: 0 });
  });

  it("lands each frame at once under reduced motion: no flights, no pops", () => {
    const { world, seen } = recordingWorld();
    playThrough(createReplayDriver(world), sproutRun(), 0, true);
    expect(seen.calls.some((call) => call.startsWith("fly") || call.startsWith("plant") || call === "dip")).toBe(false);
    expect(seen.calls.at(-1)).toBe("place 3,0");
    expect(seen.stages.map((stage) => stage > 0)).toEqual([false, true, true, true, false, false, false]);
  });

  it("lands on the frame at once when the clock jumps back, and ignores frames it has already shown", () => {
    const { world, seen } = recordingWorld();
    const driver = createReplayDriver(world);
    const model = sproutRun();
    const now = playThrough(driver, model, 0);
    const before = seen.calls.length;
    driver.sync(model, now + STEP, false);
    expect(seen.calls).toHaveLength(before);
    model.seek(START_INDEX);
    driver.sync(model, now + STEP, false);
    expect(seen.calls.slice(before)).toEqual(["set", "place 0,0"]);
    expect(seen.stages.every((stage) => stage === 0)).toBe(true);
  });
});
