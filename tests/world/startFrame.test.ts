// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readHandoffEnvelope, type HandoffEnvelopeName } from "@/app/dev/playback/envelopes";
import { growth } from "@/lib/sim/crops";
import { FarmModel, FarmModelError, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { ReplayParseError, parseStartFrame } from "@/lib/sim/parse";
import { EMPTY_TILE, FREE_PLOT_START, emptyStart, type Frame, type RunPart, type StartFrame } from "@/lib/sim/types";
import { HAND_MADE_REMOVED_BY, handMadeSidecar, readHandMadeRun } from "./helpers/handMade";
import { keyframeFromStart, referenceFromStart, stateOf } from "./helpers/reference";

const RIPE_START = "start-frame/ripe-start.json";

function runOf(name: HandoffEnvelopeName): RunPart {
  const run = readHandoffEnvelope(name).run;
  if (run === null) throw new Error(`${name} has no run`);
  return run;
}

/** Replays action frames [0, prefix) and then the end frame, from `start`. */
function prefixPlusEnd(start: StartFrame, frames: ReadonlyArray<Frame>, prefix: number): FarmModel {
  const actions = frames.slice(0, -1);
  const end = frames[frames.length - 1];
  const model = new FarmModel([...actions.slice(0, prefix), end], start, { framesTruncated: prefix < actions.length });
  model.seek(prefix);
  return model;
}

function errorCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error: unknown) {
    if (error instanceof FarmModelError) return error.code;
    throw error;
  }
  throw new Error("expected a FarmModelError");
}

const withStart = (changes: Partial<StartFrame>): StartFrame => ({ ...FREE_PLOT_START, ...changes });

describe("the free-plot start", () => {
  it("is 12 x 8, every tile empty, the drone at (0, 0), no shelf and no ledger", () => {
    expect(FREE_PLOT_START).toEqual({ width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null });
    expect(emptyStart({ width: 5, height: 3 })).toEqual({ width: 5, height: 3, x: 0, y: 0, d: {}, shelf: null, ledger: null });
  });
});

describe("FarmModel from a start frame: start + any action prefix + the end frame = the end state", () => {
  const small: HandoffEnvelopeName[] = ["1-ok-mix", "2-watch-heavy", "3-runtime-error", "4-time-limit"];

  it.each(small)("holds for every prefix of %s from the free-plot start", (name) => {
    const { frames } = runOf(name);
    const expected = keyframeFromStart(FREE_PLOT_START, frames[frames.length - 1]);
    for (let prefix = 0; prefix < frames.length; prefix += 1) {
      expect(stateOf(prefixPlusEnd(FREE_PLOT_START, frames, prefix)), `${name} prefix ${prefix}`).toEqual(expected);
    }
  });

  it("holds for every prefix of the hand-made start whose crops were planted before tick 0", () => {
    const run = readHandMadeRun(RIPE_START);
    const expected = keyframeFromStart(run.start, run.frames[run.frames.length - 1]);
    for (let prefix = 0; prefix < run.frames.length; prefix += 1) {
      expect(stateOf(prefixPlusEnd(run.start, run.frames, prefix)), `prefix ${prefix}`).toEqual(expected);
    }
  });

  it("matches the naive reference at every index of the hand-made run", () => {
    const run = readHandMadeRun(RIPE_START);
    const model = farmModelOf(run);
    for (let index = START_INDEX; index < run.frames.length; index += 1) {
      model.seek(index);
      expect(stateOf(model), `index ${index}`).toEqual(referenceFromStart(run.start, run.frames, index + 1));
    }
  });
});

describe("FarmModel at the start index", () => {
  it("shows the start's tiles, drone and plot; tiles it does not list are empty", () => {
    const run = readHandMadeRun(RIPE_START);
    const model = farmModelOf(run);
    expect(model.plot).toEqual({ width: 5, height: 3 });
    expect(model.index).toBe(START_INDEX);
    expect(model.tick).toBe(0);
    expect([model.droneX, model.droneY]).toEqual([run.start.x, run.start.y]);
    expect(model.tileAt(1, 0)).toEqual({ crop: "WHEAT", plantedAt: -4, moisture: 0 });
    expect(model.tileAt(0, 2)).toEqual({ crop: "CARROT", plantedAt: -5, moisture: 0 });
    expect(model.tileAt(3, 1)).toEqual(EMPTY_TILE);
    expect(growth(model.tileAt(1, 0), model.tick)).toBe(1);
    expect(model.shelf).toBeNull();
    expect(model.ledger).toBeNull();
  });

  it("opens the drone where the start puts it", () => {
    const model = new FarmModel([], withStart({ x: 3, y: 2 }));
    expect([model.droneX, model.droneY]).toEqual([3, 2]);
  });
});

describe("FarmModel refuses a start outside the contract with a typed FarmModelError", () => {
  it("names a d key off the plot, a bad key, a drone off the plot and a plot without positive sides", () => {
    expect(errorCode(() => new FarmModel([], withStart({ d: { "12,0": { crop: "WHEAT", plantedAt: -4, moisture: 0 } } })))).toBe("off-plot");
    expect(errorCode(() => new FarmModel([], withStart({ d: { "0,8": EMPTY_TILE } })))).toBe("off-plot");
    const badKey = { "1;2": EMPTY_TILE } as unknown as StartFrame["d"];
    expect(errorCode(() => new FarmModel([], withStart({ d: badKey })))).toBe("bad-tile-key");
    expect(errorCode(() => new FarmModel([], withStart({ x: 12 })))).toBe("off-plot");
    expect(errorCode(() => new FarmModel([], withStart({ width: 0 })))).toBe("bad-plot");
  });

  it("names the start in the message", () => {
    expect(() => new FarmModel([], withStart({ d: { "12,0": EMPTY_TILE } }))).toThrow(/start's tile \(12, 0\) is off the 12x8 plot/);
  });
});

describe("parseStartFrame", () => {
  it("reads the hand-made fixture, whose sidecar labels it as hand-made", () => {
    const sidecar = handMadeSidecar(RIPE_START);
    expect(sidecar.label.startsWith("fixture: hand-made")).toBe(true);
    expect(sidecar.removedBy).toBe(HAND_MADE_REMOVED_BY);
    expect(readHandMadeRun(RIPE_START).start.d["4,0"]).toEqual({ crop: "PUMPKIN", plantedAt: -3, moisture: 0 });
  });

  it("names the first bad field", () => {
    const good = { width: 5, height: 3, x: 0, y: 0, d: {}, shelf: null, ledger: null };
    expect(() => parseStartFrame({ ...good, width: 0 })).toThrow(new ReplayParseError("run.start.width", "expected an integer of at least 1"));
    expect(() => parseStartFrame({ ...good, shelf: [1, "2"] })).toThrow(new ReplayParseError("run.start.shelf[1]", "expected a number"));
    expect(() => parseStartFrame({ ...good, d: { "1,0": { crop: "RICE", plantedAt: 0, moisture: 0 } } })).toThrow(ReplayParseError);
  });
});
