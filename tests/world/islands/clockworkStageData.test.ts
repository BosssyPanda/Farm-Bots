// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import { buildClockworkWorkshop } from "@/components/world/islands/clockwork-workshop/blockyBuild";
import { CLOCKWORK_WORKSHOP_SCENE } from "@/components/world/islands/clockwork-workshop/blockyScene";
import { EMPTY_PLAN, fitsPlate, fitsStrip, parseInteger, parseIntArray, planStage, stripAfter } from "@/components/world/islands/clockwork-workshop/stageData";
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import type { IslandReply } from "@/components/world/host/islandScene";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "clockwork-workshop");

function runOf(id: string): ReplayRun {
  return (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
}

function replyOf(id: string): IslandReply {
  const run = runOf(id);
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("Clockwork Workshop's scene data", () => {
  it("is registered, opens on the cold night and cycles night, day, dusk, golden hour", () => {
    expect(BLOCKY_SCENES["clockwork-workshop"]).toBe(CLOCKWORK_WORKSHOP_SCENE);
    expect(CLOCKWORK_WORKSHOP_SCENE.sky.opening).toBe("coldnight");
    expect(CLOCKWORK_WORKSHOP_SCENE.screen?.times.map((time) => [time.value, time.label])).toEqual([
      ["coldnight", "Night"],
      ["day", "Day"],
      ["copper", "Dusk"],
      ["golden", "Golden hour"],
    ]);
  });
});

describe("literals the engine sends", () => {
  it("reads int arrays and whole numbers, and refuses the rest", () => {
    expect(parseIntArray("{37, 43,24,36}")).toEqual([37, 43, 24, 36]);
    expect(parseIntArray("{}")).toEqual([]);
    expect(parseIntArray('{"a"}')).toBeNull();
    expect(parseIntArray("{{1}, {2}}")).toBeNull();
    expect(parseInteger("-7")).toBe(-7);
    expect(parseInteger("{1}")).toBeNull();
  });

  it("fits plates to 3 characters and the strip to 12 numbers", () => {
    expect(fitsPlate(999)).toBe(true);
    expect(fitsPlate(-99)).toBe(true);
    expect(fitsPlate(1000)).toBe(false);
    expect(fitsPlate(-100)).toBe(false);
    expect(fitsStrip([])).toBe(false);
    expect(fitsStrip(Array.from({ length: 12 }, () => 5))).toBe(true);
    expect(fitsStrip(Array.from({ length: 13 }, () => 5))).toBe(false);
  });
});

describe("what the floor shows for the real runs", () => {
  const ids = readdirSync(DIR).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json")).map((name) => name.replace(".json", ""));

  it("has the 10 reference-solution runs and 2 starter runs captured", () => {
    expect(ids).toHaveLength(12);
  });

  it.each(ids)("%s plans only from the call's own arguments and what it returned", (id) => {
    const reply = replyOf(id);
    const call = reply.call;
    expect(call).not.toBeNull();
    const plan = planStage(reply);
    if (plan.start !== null) expect(call?.args.some((arg) => parseIntArray(arg)?.join(",") === plan.start?.join(","))).toBe(true);
    if (plan.strip.kind === "array") expect(plan.strip.values).toEqual(parseIntArray(call?.returned ?? ""));
    if (plan.counter.kind === "number") expect(plan.counter.value).toBe(parseInteger(call?.returned ?? ""));
    expect(stripAfter(plan).length).toBeLessThanOrEqual(12);
  });

  it("puts wind-up-carts' first array on the strip and its returned array in its place", () => {
    const plan = planStage(replyOf("wind-up-carts"));
    expect(plan.start).toEqual([0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 1]);
    expect(plan.strip.kind).toBe("array");
  });

  it("puts a returned whole number on the counter when it is 0 to 99, and darkens it otherwise", () => {
    const small = planStage({ start: runOf("panel-shop").start, call: { method: "cost", args: ["0", "3", "10"], returned: "95", expected: "95" }, frames: [] });
    expect(small.counter).toEqual({ kind: "number", value: 95 });
    const large = planStage({ start: runOf("panel-shop").start, call: { method: "cost", args: ["0", "3", "10"], returned: "224", expected: null }, frames: [] });
    expect(large.counter).toEqual({ kind: "dark" });
  });

  it("shows nothing for a reply with no call", () => {
    expect(planStage({ start: runOf("panel-shop").start, call: null, frames: [] })).toBe(EMPTY_PLAN);
  });
});

describe("Clockwork Workshop's island payload (look-samples commit b452884, option B)", () => {
  const payload = buildIslandPayload({ kind: "build", protocol: 1, id: 1, islandId: "clockwork-workshop", seed: 0 } as const, { "clockwork-workshop": buildClockworkWorkshop });

  it("builds the workshop, its two islets and the site its world reads", () => {
    expect(payload.islets).toHaveLength(2);
    expect(payload.counts.solidTriangles).toBeGreaterThan(100000);
    expect(Object.keys(payload.site as object).sort()).toEqual(["clutter", "hangingGears", "isletDress", "landmarkLift", "mice", "pipeEnd", "rail", "slag", "slagBox"]);
  });

  it("survives a structured clone with every typed array transferred", () => {
    const copy = structuredClone(payload, { transfer: collectTransferables(payload) });
    expect(copy.counts).toEqual(payload.counts);
  });
});
