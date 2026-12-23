// @vitest-environment node
import { describe, expect, it } from "vitest";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { markedLinesOf, plankOf, printoutOf, resultRows, statusOf } from "@/components/screens/kitIsland/kitProps";
import type { KitViewModel } from "@/lib/ui/kit/viewModel";

const NOT_YET = { kind: "not-yet", reason: "compile-error", line: "Line 4 is missing a ; at the end", file: "Strategy.java", codeLine: 4 } as const;

function model(patch: Partial<KitViewModel>): KitViewModel {
  return {
    island: { id: "home-farm", name: "Home Farm", order: 1 },
    objective: { id: "first-sprout", title: "First Sprout", sign: "Bossy needs wheat on three tiles of the top…", hints: ["Plant three times."] },
    level: null,
    coins: null,
    lifetimeCrops: null,
    cropsThisRun: null,
    run: { kind: "ready" },
    runBlock: null,
    results: null,
    diagnostics: [],
    markedLine: null,
    printout: null,
    help: null,
    ...patch,
  };
}

describe("kitProps: the island kit screen's pieces from the view model", () => {
  it("says Ready before a run and after a plain run, Running during one, Passed on a pass, and the note when not yet", () => {
    expect(statusOf({ kind: "ready" })).toEqual({ text: "Ready", kind: "idle" });
    expect(statusOf({ kind: "ran" })).toEqual({ text: "Ready", kind: "idle" });
    expect(statusOf({ kind: "running", stage: "waiting", phase: null, progress: null })).toEqual({ text: "Running…", kind: "running" });
    expect(statusOf({ kind: "passed" })).toEqual({ text: "Passed", kind: "pass" });
    expect(statusOf(NOT_YET)).toEqual({ text: NOT_YET.line, kind: "fail", reason: NOT_YET.line });
  });

  it("runs the plank while a run is out, with the replay's progress and the phase's sample word", () => {
    expect(plankOf(model({}))).toEqual({ state: "idle", disabled: false, progress: 0, phase: null });
    const replay = model({ run: { kind: "running", stage: "replay", phase: "harvest", progress: 0.5 }, runBlock: "busy" });
    expect(plankOf(replay)).toEqual({ state: "running", disabled: false, progress: 0.5, phase: "Harvesting" });
    expect(plankOf(model({ run: { kind: "running", stage: "replay", phase: "win", progress: 1 } })).phase).toBeNull();
    expect(plankOf(model({ runBlock: "save-reading" })).disabled).toBe(true);
    expect(plankOf(model({ runBlock: "no-objective" })).disabled).toBe(true);
  });

  it("labels the results rows and leaves no row without a number", () => {
    const rows = resultRows({
      rows: [
        { kind: "hidden-tests", passed: 12, total: 12 },
        { kind: "crops", harvested: 3 },
        { kind: "ticks", ticks: 41, limit: 200 },
        { kind: "lines", lines: 5 },
      ],
      call: null,
      xp: null,
      extras: { best: null, rightRow: 0, mastered: [] },
    });
    expect(rows).toEqual([
      { label: KIT_ISLAND_COPY.hiddenTests, value: "12 of 12" },
      { label: KIT_ISLAND_COPY.cropsHarvested, value: "3" },
      { label: "Steps", value: "41 steps" },
      { label: KIT_ISLAND_COPY.linesOfCode, value: "5" },
    ]);
    expect(resultRows(null)).toEqual([]);
  });

  it("hangs the printout with the printed lines and the detail, Java's messages placed, at most five", () => {
    const java = Array.from({ length: 7 }, (_, index) => ({ line: index + 1, col: 2, message: "';' expected" }));
    expect(printoutOf({ text: "row 0\nrow 1\n", truncated: true, detail: { kind: "java", messages: java } })).toEqual({
      lines: ["row 0", "row 1"],
      truncated: true,
      detail: {
        heading: KIT_ISLAND_COPY.javaHeading,
        lines: ["Line 1, column 2: ';' expected", "Line 2, column 2: ';' expected", "Line 3, column 2: ';' expected", "Line 4, column 2: ';' expected", "Line 5, column 2: ';' expected", "and 2 more"],
      },
    });
    expect(printoutOf({ text: "", truncated: false, detail: { kind: "check", message: "Missed a crop." } })).toEqual({
      lines: [],
      truncated: false,
      detail: { heading: null, lines: ["Missed a crop."] },
    });
    expect(printoutOf({ text: "", truncated: false, detail: { kind: "crash", type: "ArithmeticException", message: "/ by zero" } })?.detail).toEqual({
      heading: KIT_ISLAND_COPY.crashHeading,
      lines: ["ArithmeticException: / by zero"],
    });
    expect(printoutOf(null)).toBeNull();
  });

  it("marks the note's line on the clipboard's file only", () => {
    expect(markedLinesOf({ file: "Strategy.java", line: 4 }, "Strategy.java")).toEqual([4]);
    expect(markedLinesOf({ file: "Helper.java", line: 4 }, "Strategy.java")).toEqual([]);
    expect(markedLinesOf(null, "Strategy.java")).toEqual([]);
  });
});
