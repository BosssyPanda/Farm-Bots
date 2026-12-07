// @vitest-environment node
import { describe, expect, it } from "vitest";
import { capturePairs, judgeCapture, noiseFloor, parseReferenceRecord } from "@/e2e/qa/lib/noiseFloor";

/**
 * The v1 regression guard on three 0.187.0 (proof/M2/baseline/README.md):
 * three same-seed reference captures per width; the noise floor is the largest
 * pairwise diff; a new capture passes when its smallest diff to any reference
 * capture is within that floor.
 */

const sha = "ab".repeat(32);
const record = {
  capturedAt: "2026-12-08T00:00:00.000Z",
  commit: "0728003",
  three: "0.187.0",
  threshold: 16,
  rule: "rule text",
  viewports: [
    {
      width: 1440,
      height: 900,
      runs: [1, 2, 3].map((run) => ({ file: `work/ref0187-1440-run${run}.png`, sha256: sha })),
      pairs: [
        { a: 1, b: 2, tolerantDiff: 0, tolerantPct: 0 },
        { a: 1, b: 3, tolerantDiff: 26, tolerantPct: 0.002 },
        { a: 2, b: 3, tolerantDiff: 12, tolerantPct: 0.001 },
      ],
      noiseFloor: 26,
      consoleErrors: [],
    },
  ],
};

describe("noise floor", () => {
  it("compares every pair of captures once", () => {
    expect(capturePairs(3)).toEqual([
      [0, 1],
      [0, 2],
      [1, 2],
    ]);
    expect(() => capturePairs(1)).toThrow(RangeError);
  });

  it("is the largest pairwise diff, not the first", () => {
    expect(noiseFloor(record.viewports[0].pairs)).toBe(26);
    expect(() => noiseFloor([])).toThrow(RangeError);
  });

  it("passes a capture whose closest reference is within the floor", () => {
    expect(judgeCapture([40, 9, 31], 26)).toEqual({ best: 9, bestRef: 1, floor: 26, pass: true });
    expect(judgeCapture([26, 30, 27], 26)).toMatchObject({ best: 26, pass: true });
  });

  it("fails a change that shows against every reference", () => {
    expect(judgeCapture([4120, 4133, 4127], 26)).toEqual({ best: 4120, bestRef: 0, floor: 26, pass: false });
  });

  it("rejects missing or invalid diffs", () => {
    expect(() => judgeCapture([], 0)).toThrow(RangeError);
    expect(() => judgeCapture([-1], 0)).toThrow(RangeError);
    expect(() => judgeCapture([1], Number.NaN)).toThrow(RangeError);
  });
});

describe("reference record", () => {
  it("reads a well-formed record", () => {
    const parsed = parseReferenceRecord(record);
    expect(parsed.three).toBe("0.187.0");
    expect(parsed.viewports[0].noiseFloor).toBe(26);
    expect(parsed.viewports[0].runs).toHaveLength(3);
  });

  it.each([
    ["a missing three version", { ...record, three: undefined }],
    ["no viewports", { ...record, viewports: [] }],
    ["a bad run hash", { ...record, viewports: [{ ...record.viewports[0], runs: [{ file: "x.png", sha256: "zz" }] }] }],
    ["a noise floor that disagrees with its pairs", { ...record, viewports: [{ ...record.viewports[0], noiseFloor: 3 }] }],
  ])("rejects %s", (_case, value) => {
    expect(() => parseReferenceRecord(value)).toThrow(/reference-0187\.json/);
  });
});
