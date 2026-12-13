// @vitest-environment node
import { describe, expect, it } from "vitest";
import { getObjective } from "@/lib/ui/content";
import { codeLines, harvestedCrops, runResults } from "@/lib/ui/kit/results";
import type { RunPart, RunResponseV2, RuntimeError } from "@/lib/ui/runTypes";
import { doneWith, realDone, realResponse, submissionFor } from "../lib/kitReplies";

const CRASH: RuntimeError = { type: "ArithmeticException", message: "/ by zero", file: "Strategy.java", line: 3 };

function runOf(response: RunResponseV2): RunPart {
  if (response.run === null) throw new Error("this real reply has a run");
  return response.run;
}

describe("runResults: rows only from fields the reply carries", () => {
  const HARVEST_FILES = [
    { name: "Strategy.java", content: "drone.harvest();\n\nwhile (drone.harvest()) {\n    drone.move(Direction.EAST);\n}\n" },
  ];

  it("gives hidden tests, crops harvested, ticks and lines of code for a passing harvest run", () => {
    const results = runResults(realDone("harvestReference", HARVEST_FILES), getObjective("harvest-til-done"));
    expect(results.rows).toEqual([
      { kind: "hidden-tests", passed: 24, total: 24 },
      { kind: "crops", harvested: 6 },
      { kind: "ticks", ticks: 18, limit: 5000 },
      { kind: "lines", lines: 4 },
    ]);
  });

  it("has no XP: the save has no XP yet (universe plan §7.1)", () => {
    expect(runResults(realDone("harvestReference"), getObjective("harvest-til-done")).xp).toBeNull();
  });

  it("leaves out the crops row when nothing was harvested", () => {
    const rows = runResults(realDone("firstSproutReference"), getObjective("first-sprout")).rows;
    expect(rows.map((row) => row.kind)).toEqual(["hidden-tests", "ticks", "lines"]);
  });

  it("leaves out rows the reply cannot fill: a refused run has no run and no verdict", () => {
    const rows = runResults(realDone("sweepStarter"), getObjective("sweep-the-field")).rows;
    expect(rows.map((row) => row.kind)).toEqual(["lines"]);
  });

  it("carries the visible call of a method challenge, which moves no one: no ticks row", () => {
    const results = runResults(realDone("splitReference"), getObjective("split-the-harvest"));
    expect(results.call).toEqual({ method: "fullBaskets", args: ["401", "1"], returned: "401", expected: "401" });
    expect(results.rows.map((row) => row.kind)).toEqual(["hidden-tests", "lines"]);
  });

  it("has no call on a strategy-body objective", () => {
    expect(runResults(realDone("harvestReference"), getObjective("harvest-til-done")).call).toBeNull();
  });

  it("keeps the ticks of the visible case even when it crashed", () => {
    const base = realResponse("harvestStarter");
    const crashed: RunResponseV2 = { ...base, status: "runtime_error", run: { ...runOf(base), runtimeError: CRASH } };
    const rows = runResults(doneWith(crashed, submissionFor("harvest-til-done")), getObjective("harvest-til-done")).rows;
    expect(rows.map((row) => row.kind)).toContain("ticks");
  });
});

describe("harvestedCrops", () => {
  it("counts harvest frames that took a crop", () => {
    expect(harvestedCrops(runOf(realResponse("harvestReference")))).toBe(6);
    expect(harvestedCrops(runOf(realResponse("harvestStarter")))).toBe(1);
  });

  it("does not count a harvest of an empty or unripe tile (its frame changes no tile)", () => {
    const run = runOf(realResponse("harvestReference"));
    const emptied = run.frames.map((frame) => (frame.a === "harvest" ? { ...frame, d: {} } : frame));
    expect(harvestedCrops({ ...run, frames: emptied })).toBe(0);
  });

  it("is null when the replay was cut short: the stored frames are not the whole run", () => {
    expect(harvestedCrops({ ...runOf(realResponse("harvestReference")), framesTruncated: true })).toBeNull();
  });
});

describe("codeLines", () => {
  it("counts the lines of the files the player can edit that are neither blank nor only a comment", () => {
    const submission = submissionFor("harvest-til-done", [
      { name: "Strategy.java", content: "a();\n\n   \n    // note\nb(); // after code\n" },
      { name: "Helper.java", content: "x();\ny();\n" },
    ]);
    expect(codeLines(submission, new Set(["Helper.java"]))).toBe(2);
    expect(codeLines(submission, new Set())).toBe(4);
  });
});
