// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { IslandReply } from "@/components/world/host/islandScene";
import { checkIslandScene } from "@/components/world/host/islandScene";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import { WINDMILL_WORKS_SCENE } from "@/components/world/islands/windmill-works/blockyScene";
import { buildWindmillWorks } from "@/components/world/islands/windmill-works/blockyBuild";
import { columnBlocks, gaugePosition, parseInteger, parseIntArray, parseRuns, parseString, planMill, verdictOf } from "@/components/world/islands/windmill-works/millData";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "windmill-works");

function replyOf(id: string): IslandReply {
  const run = (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("Windmill Works scene data", () => {
  it("passes the host's scene check and opens at dusk", () => {
    expect(checkIslandScene(WINDMILL_WORKS_SCENE)).toBe(WINDMILL_WORKS_SCENE);
    expect(WINDMILL_WORKS_SCENE.sky.opening).toBe("mill_dusk");
    expect(WINDMILL_WORKS_SCENE.sky.order).toEqual(["mill_dusk", "night", "mill_wind", "golden"]);
    expect(WINDMILL_WORKS_SCENE.screen?.times[0].value).toBe("mill_dusk");
  });

  it("has the camera poses its tour names, and the post pose the two post challenges use", () => {
    const camera = WINDMILL_WORKS_SCENE.camera!;
    // "field" is the rig's own Run framing (camera.field), not a pose of the table
    for (const name of (camera.tour ?? []).filter((n) => n !== "field")) expect(Object.keys(camera.poses ?? {})).toContain(name);
    expect(Object.keys(camera.poses ?? {})).toContain("post");
  });
});

describe("buildWindmillWorks", () => {
  const payload = buildIslandPayload({ islandId: "windmill-works", seed: 0, plot: null } as never, { "windmill-works": buildWindmillWorks });

  it("builds the island, its two islets and the site the world reads", () => {
    expect(payload.islets).toHaveLength(2);
    expect(Object.keys(payload.site as object).sort()).toEqual(["chimneys", "fall", "isletGlows", "lit", "sparks", "stageLight", "towerOrigin"]);
    expect(Object.keys((payload.site as { lit: object }).lit).sort()).toEqual(["cat", "catStretch", "goose", "gooseFlap", "landmark", "mouse", "wheel"]);
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const copy = structuredClone(payload, { transfer: collectTransferables(payload) });
    expect(copy.counts).toEqual(payload.counts);
  });
});

describe("Java literals the engine sends", () => {
  it("reads strings, integers, int arrays and runs", () => {
    expect(parseString('"3B7W"')).toBe("3B7W");
    expect(parseString("3B7W")).toBeNull();
    expect(parseInteger("-12")).toBe(-12);
    expect(parseInteger("7L")).toBe(7);
    expect(parseInteger("1.5")).toBeNull();
    expect(parseIntArray("{3, 1}")).toEqual([3, 1]);
    expect(parseIntArray("{}")).toEqual([]);
    expect(parseIntArray("{3, x}")).toBeNull();
    expect(parseRuns("3B7W8P6B")).toEqual([{ n: 3, letter: "B" }, { n: 7, letter: "W" }, { n: 8, letter: "P" }, { n: 6, letter: "B" }]);
    expect(parseRuns("B3")).toBeNull();
    expect(parseRuns("")).toEqual([]);
  });

  it("maps a boolean to the sieve's verdict by what the method means", () => {
    expect(verdictOf("injection", "true")).toBe("caught");
    expect(verdictOf("injection", "false")).toBe("passed");
    expect(verdictOf("validName", "true")).toBe("passed");
    expect(verdictOf("validName", "false")).toBe("caught");
    expect(verdictOf("escape", '"x"')).toBeNull();
  });

  it("places the gauge needle and the column from the numbers on show", () => {
    expect(gaugePosition(5, [0, 10], null)).toBeCloseTo(0.5, 5);
    expect(gaugePosition(0, [0, 10], null)).toBeGreaterThan(0);
    expect(columnBlocks(0)).toBe(0.3);
    expect(columnBlocks(40)).toBe(5.8);
  });
});

describe("what the Mill Floor shows for the 7 captured real runs (the engine sends one call and one end frame each)", () => {
  const ids = readdirSync(DIR).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json")).map((name) => name.replace(".json", ""));

  it("has all 7 challenges captured, each a single end frame", () => {
    expect(ids).toHaveLength(7);
    for (const id of ids) expect(replyOf(id).frames.map((f) => f.a)).toEqual(["end"]);
  });

  it("squeeze-the-sacks: 24 letters do not fit the 14 sacks, the 4 packed runs fit the plates", () => {
    const plan = planMill(replyOf("squeeze-the-sacks"));
    expect(plan.kind).toBe("tape");
    if (plan.kind !== "tape") return;
    expect(plan.letters).toBeNull();
    expect(plan.runs).toEqual([{ n: 3, letter: "B" }, { n: 7, letter: "W" }, { n: 8, letter: "P" }, { n: 6, letter: "B" }]);
    expect(plan.colours).toEqual({ B: "flour", W: "hay", P: "barley" });
  });

  it("mill-schedule: two jobs and their two waits", () => {
    expect(planMill(replyOf("mill-schedule"))).toEqual({ kind: "lane", jobs: [3, 1], tags: [0, 3] });
  });

  it("millers-cipher: the ring turns by the key", () => {
    expect(planMill(replyOf("millers-cipher"))).toEqual({ kind: "ring", steps: 14 });
  });

  it("spot-the-attack and guard-the-gate: a slip with the call's own verdict", () => {
    expect(planMill(replyOf("spot-the-attack"))).toEqual({ kind: "hatch", verdict: "passed" });
    expect(planMill(replyOf("guard-the-gate"))).toEqual({ kind: "hatch", verdict: "passed" });
  });

  it("mill-governor: the gauge goes from the speed to the speed after the correction, with the target marked", () => {
    expect(planMill(replyOf("mill-governor"))).toEqual({ kind: "post", mode: "governor", readings: [22, 45], target: 69, degrees: [], modeResult: null });
  });

  it("greenhouse-thermostat: the column at the call's temperature and the dial at the returned mode", () => {
    expect(planMill(replyOf("greenhouse-thermostat"))).toEqual({ kind: "post", mode: "thermostat", readings: [], target: null, degrees: [24], modeResult: 2 });
  });

  it("gives a call the floor has no part for a quiet floor with the reason", () => {
    const reply = replyOf("mill-schedule");
    const plan = planMill({ ...reply, call: { method: "seal", args: ["4", "3", "33"], returned: "31", expected: "31" } });
    expect(plan).toEqual({ kind: "none", why: "seal has no part on the Mill Floor" });
    expect(planMill({ ...reply, call: null }).kind).toBe("none");
    expect(planMill({ ...reply, call: { method: "fcfsWait", args: ["{9, 1}"], returned: "{0, 9}", expected: null } }).kind).toBe("none");
  });
});
