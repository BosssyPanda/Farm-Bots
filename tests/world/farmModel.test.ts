// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readHandoffEnvelope, type HandoffEnvelopeName } from "@/app/dev/playback/envelopes";
import { FarmModel, FarmModelError, openReplay, SNAPSHOT_INTERVAL, START_INDEX } from "@/lib/sim/farmModel";
import { EMPTY_TILE, FREE_PLOT, FREE_PLOT_START, emptyStart, type Frame, type RunPart } from "@/lib/sim/types";
import { keyframeState, referenceReplay, seekTargets, stateOf } from "./helpers/reference";

function runOf(name: HandoffEnvelopeName): RunPart {
  const run = readHandoffEnvelope(name).run;
  if (run === null) throw new Error(`${name} has no run`);
  return run;
}

/** Replays action frames [0, prefix) and then the end frame. */
function prefixPlusEnd(run: RunPart, prefix: number): FarmModel {
  const actions = run.frames.slice(0, -1);
  const end = run.frames[run.frames.length - 1];
  const model = new FarmModel([...actions.slice(0, prefix), end], FREE_PLOT_START);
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

const frame = (t: number, a: string, x: number, y: number, extra: Partial<Frame> = {}): Frame => ({
  t,
  a,
  x,
  y,
  d: {},
  w: {},
  ...extra,
});

describe("FarmModel: the replay oracle (empty plot + action prefix + end frame = end keyframe)", () => {
  const small: HandoffEnvelopeName[] = ["1-ok-mix", "2-watch-heavy", "3-runtime-error", "4-time-limit"];

  it.each(small)("holds for every prefix of %s", (name) => {
    const run = runOf(name);
    const end = run.frames[run.frames.length - 1];
    const expected = keyframeState(end, FREE_PLOT);
    for (let prefix = 0; prefix < run.frames.length; prefix += 1) {
      expect(stateOf(prefixPlusEnd(run, prefix)), `${name} prefix ${prefix}`).toEqual(expected);
    }
  });

  it("holds for prefixes 0, 1, half and all of envelope 5 (5,000 frames, truncated)", () => {
    const run = runOf("5-frames-truncated");
    const actions = run.frames.length - 1;
    const expected = keyframeState(run.frames[actions], FREE_PLOT);
    for (const prefix of [0, 1, Math.floor(actions / 2), actions]) {
      expect(stateOf(prefixPlusEnd(run, prefix)), `prefix ${prefix}`).toEqual(expected);
    }
  });

  it("keeps watches in first-watched order, the end frame's order", () => {
    const run = runOf("2-watch-heavy");
    const endOrder = Object.keys(run.frames[run.frames.length - 1].w);
    for (let prefix = 0; prefix < run.frames.length; prefix += 1) {
      const names = prefixPlusEnd(run, prefix).view().watches.map(([name]) => name);
      expect(names, `prefix ${prefix}`).toEqual(endOrder);
    }
  });
});

describe("FarmModel: replay state", () => {
  it("starts at the plot start of rule 1: empty tiles, drone (0, 0), tick 0, no watches", () => {
    const model = new FarmModel(runOf("1-ok-mix").frames, FREE_PLOT_START);
    const view = model.view();
    expect(view.index).toBe(START_INDEX);
    expect(view.tick).toBe(0);
    expect(view.drone).toEqual({ x: 0, y: 0 });
    expect(view.action).toBeNull();
    expect(view.tiles).toHaveLength(96);
    expect(view.tiles.every((tile) => tile.crop === "NONE" && tile.plantedAt === -1 && tile.moisture === 0)).toBe(
      true,
    );
    expect(view.watches).toEqual([]);
  });

  it.each(["1-ok-mix", "2-watch-heavy", "3-runtime-error", "4-time-limit"] as const)(
    "matches a naive reference replay at every index of %s",
    (name) => {
      const run = runOf(name);
      const model = new FarmModel(run.frames, FREE_PLOT_START);
      for (let index = START_INDEX; index < run.frames.length; index += 1) {
        model.seek(index);
        expect(stateOf(model), `${name} index ${index}`).toEqual(referenceReplay(run.frames, index + 1, FREE_PLOT));
      }
    },
  );

  it("matches the reference replay after far seeks across envelope 5", () => {
    const run = runOf("5-frames-truncated");
    const model = new FarmModel(run.frames, FREE_PLOT_START);
    const targets = [4999, 0, 63, 64, 65, 127, 128, 2500, 4998, START_INDEX, ...seekTargets(40, 5000, 7)];
    for (const index of targets) {
      model.seek(index);
      expect(stateOf(model), `index ${index}`).toEqual(referenceReplay(run.frames, index + 1, FREE_PLOT));
    }
  });

  it("names the crop a single-tile frame replaced, and each frame's action", () => {
    const model = new FarmModel(runOf("1-ok-mix").frames, FREE_PLOT_START);
    expect(model.replacedCrop(0)).toBe("NONE");
    expect(model.replacedCrop(7)).toBeNull();
    expect(model.replacedCrop(9)).toBe("WHEAT");
    expect(model.replacedCrop(15)).toBeNull();
    expect(model.action(9)).toBe("harvest");
    expect(model.action(START_INDEX)).toBeNull();
  });
});

describe("FarmModel: seeking cost", () => {
  it("replays at most 64 frames per seek across envelope 5 (asserted counter)", () => {
    const run = runOf("5-frames-truncated");
    const model = new FarmModel(run.frames, FREE_PLOT_START);
    const forward = Array.from({ length: 5001 }, (_, i) => i - 1);
    const backward = [...forward].reverse();
    const jumps = [4999, START_INDEX, 4999, 63, 64, 4930, 5, ...seekTargets(500, 5000, 42)];
    let worst = 0;
    for (const index of [...forward, ...backward, ...jumps]) {
      model.seek(index);
      expect(model.index).toBe(index);
      expect(model.lastSeekReplayed, `seek to ${index}`).toBeLessThanOrEqual(64);
      worst = Math.max(worst, model.lastSeekReplayed);
    }
    expect(worst).toBe(SNAPSHOT_INTERVAL - 1);
  });

  it("steps forward by replaying one frame", () => {
    const model = new FarmModel(runOf("5-frames-truncated").frames, FREE_PLOT_START);
    model.seek(100);
    model.seek(101);
    expect(model.lastSeekReplayed).toBe(1);
  });
});

describe("FarmModel: frames are replayed one by one, never tick by tick", () => {
  it("follows envelope 5's 399-tick jump at the truncation cut", () => {
    const model = new FarmModel(runOf("5-frames-truncated").frames, FREE_PLOT_START);
    model.seek(4998);
    expect(model.tick).toBe(2486);
    expect(model.view().drone).toEqual({ x: 7, y: 1 });
    model.seek(4999);
    expect(model.tick).toBe(2885);
    expect(model.view().drone).toEqual({ x: 11, y: 0 });
    expect(model.cropAt(11, 0)).toBe("WHEAT");
  });

  it("takes each frame's t as given: zero-tick scans, repeated ticks and gaps", () => {
    const frames = [frame(0, "scan", 0, 0), frame(0, "scan", 0, 0), frame(1, "move", 1, 0), frame(401, "end", 1, 0)];
    const model = new FarmModel(frames, FREE_PLOT_START);
    const ticks = frames.map((_, index) => {
      model.seek(index);
      return model.tick;
    });
    expect(ticks).toEqual([0, 0, 1, 401]);
  });

  it("replays an unknown action (water) as a plain delta", () => {
    const wet = { crop: "NONE", plantedAt: -1, moisture: 40 } as const;
    const frames = [
      frame(1, "move", 1, 0),
      frame(2, "water", 1, 0, { d: { "1,0": wet }, w: { wet: true } }),
      frame(2, "end", 1, 0, { d: { "1,0": wet }, w: { wet: true } }),
    ];
    const model = new FarmModel(frames, FREE_PLOT_START);
    model.seek(1);
    expect(model.action(1)).toBe("water");
    expect(model.view().drone).toEqual({ x: 1, y: 0 });
    expect(model.tileAt(1, 0)).toEqual(wet);
    expect(model.view().watches).toEqual([["wet", true]]);
    expect(model.tick).toBe(2);
  });
});

describe("openReplay", () => {
  it("gives envelope 6 (run null) a typed no-frames state without throwing", () => {
    const envelope = readHandoffEnvelope("6-gate-error");
    expect(openReplay(envelope.run, FREE_PLOT_START)).toEqual({ kind: "no-frames", reason: "run-null" });
  });

  it("gives a run whose frames array is empty a typed no-frames state", () => {
    const run = { ...runOf("1-ok-mix"), frames: [], frameCount: 16, framesTruncated: true };
    expect(openReplay(run, FREE_PLOT_START)).toEqual({ kind: "no-frames", reason: "frames-empty" });
  });

  it("opens a model for a run with frames", () => {
    const replay = openReplay(runOf("1-ok-mix"), FREE_PLOT_START);
    expect(replay.kind).toBe("frames");
    if (replay.kind === "frames") expect(replay.model.frameCount).toBe(16);
  });
});

describe("FarmModel: typed errors for frames outside the contract", () => {
  it("rejects a bad plot, positions off the plot, bad tile keys and falling ticks", () => {
    expect(errorCode(() => new FarmModel([], emptyStart({ width: 0, height: 8 })))).toBe("bad-plot");
    expect(errorCode(() => new FarmModel([frame(1, "move", 12, 0)], FREE_PLOT_START))).toBe("off-plot");
    expect(errorCode(() => new FarmModel([frame(1, "plant", 0, 0, { d: { "0,8": EMPTY_TILE } })], FREE_PLOT_START))).toBe(
      "off-plot",
    );
    const badKey = { "x,0": EMPTY_TILE } as unknown as Frame["d"];
    expect(errorCode(() => new FarmModel([frame(1, "plant", 0, 0, { d: badKey })], FREE_PLOT_START))).toBe("bad-tile-key");
    expect(errorCode(() => new FarmModel([frame(5, "move", 1, 0), frame(4, "move", 2, 0)], FREE_PLOT_START))).toBe(
      "tick-decreased",
    );
  });

  it("rejects seeks outside [-1, frameCount - 1] and non-integers", () => {
    const model = new FarmModel(runOf("1-ok-mix").frames, FREE_PLOT_START);
    expect(errorCode(() => model.seek(16))).toBe("bad-index");
    expect(errorCode(() => model.seek(-2))).toBe("bad-index");
    expect(errorCode(() => model.seek(1.5))).toBe("bad-index");
  });
});
