// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { islandFieldFor } from "@/components/world/islands/islandReplay";
import { ISLAND_FIELD } from "@/components/world/islands/base/layout";
import { FarmModel, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { parseReplayRun } from "@/lib/sim/parse";
import type { Frame, ReplayRun, StartFrame } from "@/lib/sim/types";
import { keyframeFromStart, referenceFromStart, stateOf } from "./helpers/reference";

/**
 * Backend's handoff 3 replies (fixtures/engine/run-v2/envelopes, placed and labelled by the lead): real
 * objective runs, each with its real `run.start`. FIXTURE data, read as is.
 */
const ENVELOPE_DIR = path.join(process.cwd(), "fixtures", "engine", "run-v2", "envelopes");

interface RealRun {
  readonly name: string;
  readonly plot: { readonly width: number; readonly height: number };
  readonly frames: number;
}

const REAL_RUNS: ReadonlyArray<RealRun> = [
  { name: "harvest-til-done.reference", plot: { width: 8, height: 3 }, frames: 20 },
  { name: "harvest-til-done.starter", plot: { width: 8, height: 3 }, frames: 2 },
  { name: "sweep-the-field.reference", plot: { width: 8, height: 2 }, frames: 46 },
  { name: "first-sprout.reference", plot: { width: 7, height: 1 }, frames: 7 },
  { name: "first-sprout.starter", plot: { width: 7, height: 1 }, frames: 3 },
];

function readJson(file: string): unknown {
  const parsed: unknown = JSON.parse(readFileSync(path.join(ENVELOPE_DIR, file), "utf8"));
  return parsed;
}

function realRun(name: string): ReplayRun {
  const envelope = readJson(`${name}.json`);
  if (typeof envelope !== "object" || envelope === null || !("run" in envelope)) throw new Error(`${name}: no run`);
  return parseReplayRun(envelope.run);
}

function sidecarLabel(name: string): string {
  const sidecar = readJson(`${name}.json.meta.json`);
  if (typeof sidecar !== "object" || sidecar === null || !("label" in sidecar) || typeof sidecar.label !== "string") {
    throw new Error(`${name}: the sidecar needs a label`);
  }
  return sidecar.label;
}

function endOf(run: ReplayRun): Frame {
  const end = run.frames[run.frames.length - 1];
  if (end === undefined || end.a !== "end") throw new Error("a stored replay ends with its end frame");
  return end;
}

/** The start, then action frames [0, prefix), then the end frame. */
function prefixPlusEnd(start: StartFrame, frames: ReadonlyArray<Frame>, prefix: number): FarmModel {
  const actions = frames.slice(0, -1);
  const end = frames[frames.length - 1];
  const model = new FarmModel([...actions.slice(0, prefix), end], start, { framesTruncated: prefix < actions.length });
  model.seek(prefix);
  return model;
}

describe.each(REAL_RUNS)("backend's real reply $name", ({ name, plot, frames }) => {
  const run = realRun(name);

  it("is labelled as a fixture and keeps its plot and frame count", () => {
    expect(sidecarLabel(name)).toMatch(/^fixture: real run envelope/);
    expect({ width: run.start.width, height: run.start.height }).toEqual(plot);
    expect(run.frames).toHaveLength(frames);
    expect(run.framesTruncated).toBe(false);
  });

  it("ends on the run's tick count", () => {
    expect(endOf(run).t).toBe(run.ticks);
    const model = farmModelOf(run);
    model.seek(run.frames.length - 1);
    expect(model.tick).toBe(run.ticks);
  });

  it("opens on its start frame: the start's tiles and drone, every other tile empty", () => {
    const model = farmModelOf(run);
    expect(model.index).toBe(START_INDEX);
    expect(model.plot).toEqual(plot);
    expect(stateOf(model)).toEqual(referenceFromStart(run.start, run.frames, 0));
  });

  it("matches the naive reference at every index", () => {
    const model = farmModelOf(run);
    for (let index = START_INDEX; index < run.frames.length; index += 1) {
      model.seek(index);
      expect(stateOf(model), `index ${index}`).toEqual(referenceFromStart(run.start, run.frames, index + 1));
    }
  });

  it("replays the start, any prefix of the frames, then the end frame to the end state", () => {
    const expected = keyframeFromStart(run.start, endOf(run));
    for (let prefix = 0; prefix < run.frames.length; prefix += 1) {
      expect(stateOf(prefixPlusEnd(run.start, run.frames, prefix)), `prefix ${prefix}`).toEqual(expected);
    }
  });

  it("fits the island's field socket, anchored at its north-west corner", () => {
    const field = islandFieldFor(plot);
    expect(field.plot).toEqual(plot);
    expect([field.originX, field.originZ]).toEqual([ISLAND_FIELD.originX, ISLAND_FIELD.originZ]);
  });
});

describe("harvest-til-done's start", () => {
  it("holds ripe crops planted before tick 0", () => {
    const model = farmModelOf(realRun("harvest-til-done.reference"));
    expect(model.tileAt(0, 0)).toEqual({ crop: "CARROT", plantedAt: -5, moisture: 0 });
    expect(model.tileAt(1, 0)).toEqual({ crop: "CORN", plantedAt: -6, moisture: 0 });
  });
});
