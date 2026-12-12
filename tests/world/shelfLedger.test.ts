// @vitest-environment node
import { describe, expect, it } from "vitest";
import { FarmModel, FarmModelError, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { ReplayParseError, parseRunPart } from "@/lib/sim/parse";
import type { EndFrame, Frame, ReplayRun, StartFrame } from "@/lib/sim/types";
import { HAND_MADE_REMOVED_BY, handMadeSidecar, readHandMadeRun } from "./helpers/handMade";

const BUBBLE_PASS = "shelf-ledger/bubble-pass.json";
const BUBBLE_PASS_TRUNCATED = "shelf-ledger/bubble-pass-truncated.json";
const SORTED_ONCE = [1, 4, 2, 5, 8];

function errorCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error: unknown) {
    if (error instanceof FarmModelError) return error.code;
    throw error;
  }
  throw new Error("expected a FarmModelError");
}

function endOf(run: ReplayRun): EndFrame {
  const end = run.frames[run.frames.length - 1];
  if (end.a !== "end") throw new Error("the run must close with an end frame");
  const shelf: unknown = "shelf" in end ? end.shelf : undefined;
  if (shelf !== null && !Array.isArray(shelf)) throw new Error("the end frame must carry its shelf");
  return { t: end.t, a: "end", x: end.x, y: end.y, d: end.d, w: end.w, shelf };
}

/** The hand-made pass with its end frame's shelf replaced. */
function withEndShelf(run: ReplayRun, shelf: ReadonlyArray<number> | null): ReadonlyArray<Frame> {
  return [...run.frames.slice(0, -1), { ...endOf(run), shelf }];
}

/** A shelf or ledger operation, built loosely on purpose: some cases are malformed frames the model must refuse. */
const op = (a: string, i: number, j?: number): Frame => ({ t: 1, a, x: 0, y: 0, d: {}, w: {}, i, ...(j === undefined ? {} : { j }) }) as unknown as Frame;

describe("shelf and ledger fixtures", () => {
  it("are labelled hand-made from backend's relayed design, with sidecars that match their bytes", () => {
    for (const name of [BUBBLE_PASS, BUBBLE_PASS_TRUNCATED]) {
      const sidecar = handMadeSidecar(name);
      expect(sidecar.label.startsWith("fixture: hand-made from backend's relayed shelf and ledger frame design")).toBe(true);
      expect(sidecar.removedBy).toBe(HAND_MADE_REMOVED_BY);
    }
  });

  it("parse into shelf, ledger and end frames", () => {
    const run = readHandMadeRun(BUBBLE_PASS);
    expect(run.start.shelf).toEqual([5, 1, 4, 2, 8]);
    expect(run.start.ledger).toEqual([3, 9, 27]);
    expect(run.frames[0]).toEqual({ t: 1, a: "compare", x: 0, y: 0, i: 0, j: 1, d: {}, w: {} });
    expect(run.frames[7]).toEqual({ t: 8, a: "probe", x: 0, y: 0, i: 0, d: {}, w: { sum: 3 } });
    expect(endOf(run).shelf).toEqual(SORTED_ONCE);
  });
});

describe("FarmModel tracks the shelf and reads the ledger", () => {
  it("applies each swap, keeps the shelf through compares and probes, and ends on the end frame's order", () => {
    const model = farmModelOf(readHandMadeRun(BUBBLE_PASS));
    const after = (index: number): ReadonlyArray<number> | null => {
      model.seek(index);
      return model.shelf;
    };
    expect(after(START_INDEX)).toEqual([5, 1, 4, 2, 8]);
    expect(after(0)).toEqual([5, 1, 4, 2, 8]);
    expect(after(1)).toEqual([1, 5, 4, 2, 8]);
    expect(after(3)).toEqual([1, 4, 5, 2, 8]);
    expect(after(5)).toEqual(SORTED_ONCE);
    expect(after(10)).toEqual(SORTED_ONCE);
    expect(after(1)).toEqual([1, 5, 4, 2, 8]);
    expect(model.view().shelf).toEqual([1, 5, 4, 2, 8]);
  });

  it("gives each compare sign(shelf[i] - shelf[j]) on the shelf as it was, and each probe its ledger entry", () => {
    const model = farmModelOf(readHandMadeRun(BUBBLE_PASS));
    expect([0, 2, 4, 6].map((index) => model.compareResult(index))).toEqual([1, 1, 1, -1]);
    expect([7, 8, 9].map((index) => model.probeValue(index))).toEqual([3, 27, 9]);
    expect(model.ledger).toEqual([3, 9, 27]);
    expect(model.tick).toBe(0);
  });

  it("refuses a result query for a frame of another kind", () => {
    const model = farmModelOf(readHandMadeRun(BUBBLE_PASS));
    expect(errorCode(() => model.compareResult(1))).toBe("bad-index");
    expect(errorCode(() => model.probeValue(0))).toBe("bad-index");
  });
});

describe("the shelf oracle: start + any prefix + the end frame = the end state, shelf order included", () => {
  it("holds for every prefix of the bubble pass", () => {
    const run = readHandMadeRun(BUBBLE_PASS);
    const actions = run.frames.slice(0, -1);
    for (let prefix = 0; prefix <= actions.length; prefix += 1) {
      const model = new FarmModel([...actions.slice(0, prefix), endOf(run)], run.start, { framesTruncated: prefix < actions.length });
      model.seek(prefix);
      expect(model.shelf, `prefix ${prefix}`).toEqual(SORTED_ONCE);
      expect(model.tick, `prefix ${prefix}`).toBe(10);
      expect(model.watches, `prefix ${prefix}`).toEqual([["sum", 39]]);
    }
  });

  it("takes the end frame's shelf as the final state when frames were truncated", () => {
    const run = readHandMadeRun(BUBBLE_PASS_TRUNCATED);
    expect(run.framesTruncated).toBe(true);
    const model = farmModelOf(run);
    model.seek(3);
    expect(model.shelf).toEqual([1, 4, 5, 2, 8]);
    model.seek(4);
    expect(model.shelf).toEqual(SORTED_ONCE);
  });

  it("throws when frames were not truncated and the replayed shelf differs from the end frame's", () => {
    const run = readHandMadeRun(BUBBLE_PASS);
    expect(errorCode(() => new FarmModel(withEndShelf(run, [1, 2, 4, 5, 8]), run.start))).toBe("shelf-mismatch");
    expect(errorCode(() => new FarmModel(withEndShelf(run, null), run.start))).toBe("shelf-mismatch");
    expect(errorCode(() => new FarmModel(withEndShelf(run, [1, 4, 2, 5]), run.start, { framesTruncated: true }))).toBe("shelf-mismatch");
  });
});

describe("FarmModel refuses malformed shelf and ledger frames with a typed FarmModelError", () => {
  const start: StartFrame = { width: 5, height: 2, x: 0, y: 0, d: {}, shelf: [5, 1, 4], ledger: [3, 9] };
  const noShelf: StartFrame = { ...start, shelf: null, ledger: null };

  it("names an index off the shelf or the ledger, and an operation on a plot without one", () => {
    expect(errorCode(() => new FarmModel([op("swap", 0, 3)], start))).toBe("off-shelf");
    expect(errorCode(() => new FarmModel([op("probe", 2)], start))).toBe("off-ledger");
    expect(errorCode(() => new FarmModel([op("compare", 0, 1)], noShelf))).toBe("off-shelf");
    expect(errorCode(() => new FarmModel([op("probe", 0)], noShelf))).toBe("off-ledger");
  });

  it("names a shelf operation without both indices, and an end frame with a shelf the plot does not have", () => {
    expect(errorCode(() => new FarmModel([op("compare", 0)], start))).toBe("bad-op");
    expect(errorCode(() => new FarmModel([op("swap", -1, 0)], start))).toBe("bad-op");
    const end: Frame = { t: 1, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: [1, 2, 3] };
    expect(errorCode(() => new FarmModel([end], noShelf))).toBe("shelf-mismatch");
  });

  it("reads a contract handoff 1 end frame, which has no shelf key, as no shelf", () => {
    const legacyEnd: Frame = { t: 0, a: "end", x: 0, y: 0, d: {}, w: {} };
    expect(new FarmModel([legacyEnd], noShelf).shelf).toBeNull();
    expect(errorCode(() => new FarmModel([legacyEnd], start))).toBe("shelf-mismatch");
  });
});

describe("parse: shelf, ledger and end frames", () => {
  const run = (frames: ReadonlyArray<unknown>): unknown => ({
    frames,
    frameCount: frames.length,
    framesTruncated: false,
    ticks: 1,
    tickLimit: 100,
    stdout: "",
    stdoutTruncated: false,
    runtimeError: null,
    watchNamesDropped: 0,
  });
  const end = { t: 1, a: "end", x: 0, y: 0, d: {}, w: {} };

  it("names a missing index and a shelf that is not a list of numbers", () => {
    expect(() => parseRunPart(run([{ t: 1, a: "swap", x: 0, y: 0, i: 0, d: {}, w: {} }, end]))).toThrow(
      new ReplayParseError("run.frames[0].j", "expected an integer of at least 0"),
    );
    expect(() => parseRunPart(run([{ ...end, shelf: "1,2" }]))).toThrow(new ReplayParseError("run.frames[0].shelf", "expected an array of numbers"));
  });

  it("reads an end frame without the shelf key (contract handoff 1) as one with no shelf", () => {
    expect(parseRunPart(run([end])).frames[0]).toEqual({ ...end, shelf: null });
  });
});
