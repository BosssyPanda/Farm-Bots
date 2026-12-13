// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readHandoffEnvelope } from "@/app/dev/playback/envelopes";
import { deriveState } from "@/lib/animate";
import { createDefaultFarmState } from "@/lib/persist";
import { FarmModel, START_INDEX } from "@/lib/sim/farmModel";
import { LegacyAdapterError, toDerivedState } from "@/lib/sim/legacy";
import { FREE_PLOT_START, emptyStart, type Frame } from "@/lib/sim/types";
import { FARM_HEIGHT, FARM_WIDTH, type FarmState, type Frame as V1Frame } from "@/lib/types";
import { diffDerived, toV2Frames } from "./helpers/v1Frames";

interface ParityCase {
  readonly name: string;
  readonly farmState: FarmState;
  readonly frames: ReadonlyArray<V1Frame>;
  /** The differences v1-only inputs cause, by index; an index not listed must match exactly. */
  readonly differences: Readonly<Record<number, ReadonlyArray<string>>>;
}

const V1_PLOT = { width: FARM_WIDTH, height: FARM_HEIGHT };
/**
 * The six frames v1's DemoRunner returned from lib/sampleFrames.ts. Backend deleted that file with the founder's
 * go-ahead (41679b4, "delete DemoRunner and its canned frames"); they live on here only as one legacy-adapter case.
 */
const V1_DEMO_FRAMES: ReadonlyArray<V1Frame> = [
  { tick: 1, action: { type: "move", dir: "EAST", to: [1, 0] }, drone: { x: 1, y: 0, carrying: "NONE" } },
  { tick: 3, action: { type: "plant", at: [1, 0], crop: "WHEAT" }, drone: { x: 1, y: 0, carrying: "NONE" }, watch: { planted: 1 } },
  { tick: 4, action: { type: "move", dir: "EAST", to: [2, 0] }, drone: { x: 2, y: 0, carrying: "NONE" }, watch: { planted: 1 } },
  { tick: 6, action: { type: "plant", at: [2, 0], crop: "WHEAT" }, drone: { x: 2, y: 0, carrying: "NONE" }, watch: { planted: 2 } },
  { tick: 7, action: { type: "move", dir: "EAST", to: [3, 0] }, drone: { x: 3, y: 0, carrying: "NONE" }, watch: { planted: 2 } },
  { tick: 9, action: { type: "plant", at: [3, 0], crop: "WHEAT" }, drone: { x: 3, y: 0, carrying: "NONE" }, watch: { planted: 3 } },
];

const defaultState = (): FarmState => createDefaultFarmState("first-sprout");

// The four fixtures below are copied verbatim from tests/animate.test.ts (v1, read-only).
const SEEDED_A_DIFFERENCES = ['planted["0,0"]', "resources.WHEAT", 'tileStates["0,0"]'];
const SEEDED_C_DIFFERENCES = ['planted["0,0"]', 'tileStates["0,0"]'];

const PARITY_CASES: ReadonlyArray<ParityCase> = [
  { name: "v1 DemoRunner frames (lib/sampleFrames.ts, deleted in 41679b4)", farmState: defaultState(), frames: V1_DEMO_FRAMES, differences: {} },
  {
    name: "animate test 1 (seeded tile, tick 12 and resources; carrying)",
    farmState: {
      ...defaultState(),
      tick: 12,
      resources: { WHEAT: 2 },
      tiles: [{ x: 0, y: 0, crop: "WHEAT", plantedTick: 6, ripe: true, moisture: 3 }],
    },
    frames: [
      { tick: 13, action: { type: "move", dir: "EAST", to: [1, 0] }, drone: { x: 1, y: 0, carrying: "NONE" } },
      { tick: 15, action: { type: "plant", at: [1, 0], crop: "CORN" }, drone: { x: 1, y: 0, carrying: "NONE" }, watch: { i: 0 } },
      { tick: 21, action: { type: "harvest", at: [1, 0], crop: "CORN" }, drone: { x: 1, y: 0, carrying: "CORN" }, resources: { WHEAT: 3 } },
    ],
    differences: {
      [START_INDEX]: [...SEEDED_A_DIFFERENCES, "tick"].sort(),
      0: SEEDED_A_DIFFERENCES,
      1: SEEDED_A_DIFFERENCES,
      2: ["drone.carrying", ...SEEDED_A_DIFFERENCES].sort(),
    },
  },
  {
    name: "animate test 2 (future crops stay out of the baseline)",
    farmState: defaultState(),
    frames: [
      { tick: 2, action: { type: "plant", at: [1, 0], crop: "WHEAT" }, drone: { x: 1, y: 0, carrying: "NONE" }, watch: { planted: 1 } },
    ],
    differences: {},
  },
  {
    name: "animate test 3 (seeded ripe tile; stages, action and path)",
    farmState: { ...defaultState(), tiles: [{ x: 0, y: 0, crop: "WHEAT", plantedTick: 0, ripe: true, moisture: 4 }] },
    frames: [
      { tick: 1, action: { type: "move", dir: "EAST", to: [1, 0] }, drone: { x: 1, y: 0, carrying: "NONE" } },
      { tick: 3, action: { type: "plant", at: [1, 0], crop: "CORN" }, drone: { x: 1, y: 0, carrying: "NONE" } },
    ],
    differences: { [START_INDEX]: SEEDED_C_DIFFERENCES, 0: SEEDED_C_DIFFERENCES, 1: SEEDED_C_DIFFERENCES },
  },
  {
    name: "animate test 4 (replay-planted crops age with the tick)",
    farmState: defaultState(),
    frames: [
      { tick: 1, action: { type: "plant", at: [0, 0], crop: "WHEAT" }, drone: { x: 0, y: 0, carrying: "NONE" } },
      { tick: 2, action: { type: "move", dir: "EAST", to: [1, 0] }, drone: { x: 1, y: 0, carrying: "NONE" } },
      { tick: 5, action: { type: "move", dir: "WEST", to: [0, 0] }, drone: { x: 0, y: 0, carrying: "NONE" } },
    ],
    differences: {},
  },
];

describe("legacy adapter: FarmModel state matches v1 deriveState field by field", () => {
  it.each(PARITY_CASES.map((parity) => [parity.name, parity]))("%s, at every index", (_name, parity) => {
    const model = new FarmModel(toV2Frames(parity.frames), emptyStart(V1_PLOT));
    for (let index = START_INDEX; index < parity.frames.length; index += 1) {
      model.seek(index);
      const differences = diffDerived(deriveState(parity.farmState, [...parity.frames], index), toDerivedState(model));
      expect(differences, `index ${index}`).toEqual(parity.differences[index] ?? []);
    }
  });
});

describe("legacy adapter: v2-only frames", () => {
  const frame = (t: number, a: string, x: number, y: number, extra: Partial<Frame> = {}): Frame => ({
    t,
    a,
    x,
    y,
    d: {},
    w: {},
    ...extra,
  });

  it("maps scan to v1 inspect, and the end keyframe to the action before it", () => {
    const run = readHandoffEnvelope("1-ok-mix").run;
    if (run === null) throw new Error("envelope 1 has a run");
    const model = new FarmModel(run.frames, FREE_PLOT_START);
    model.seek(14);
    expect(toDerivedState(model).lastAction).toEqual({ type: "inspect", reason: "scan", at: [0, 0] });
    model.seek(15);
    expect(toDerivedState(model).lastAction).toEqual({ type: "inspect", reason: "scan", at: [0, 0] });
    model.seek(7);
    expect(toDerivedState(model).lastAction).toEqual({ type: "harvest", at: [3, 0], crop: "NONE" });
    model.seek(9);
    expect(toDerivedState(model).lastAction).toEqual({ type: "harvest", at: [2, 0], crop: "WHEAT" });
  });

  it("gives an unknown action no v1 action, and shows a null watch as the text null", () => {
    const model = new FarmModel(
      [frame(1, "move", 1, 0), frame(2, "water", 1, 0, { w: { note: null, wet: true } })],
      FREE_PLOT_START,
    );
    model.seek(1);
    const state = toDerivedState(model);
    expect(state.lastAction).toBeNull();
    expect(state.watch).toEqual({ note: "null", wet: true });
    expect(state.path).toEqual([
      [0, 0],
      [1, 0],
    ]);
  });

  it("throws a typed error for a move it cannot name a direction for", () => {
    const model = new FarmModel([frame(1, "move", 2, 0)], FREE_PLOT_START);
    model.seek(0);
    expect(() => toDerivedState(model)).toThrow(LegacyAdapterError);
  });
});
