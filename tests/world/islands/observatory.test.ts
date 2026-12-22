// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { collectTransferables } from "@/components/world/host/islandWorkerProtocol";
import { buildIslandPayload } from "@/components/world/host/islandPayload";
import { checkIslandScene, type IslandReply, type IslandStageHost } from "@/components/world/host/islandScene";
import { BLOCKY_BUILDER_LOADERS, loadIslandBuilder } from "@/components/world/islands/blockyBuilders";
import { BLOCKY_SCENES } from "@/components/world/islands/blockyScenes";
import { buildObservatory } from "@/components/world/islands/observatory/blockyBuild";
import { OBSERVATORY_SCENE } from "@/components/world/islands/observatory/blockyScene";
import { fitsGrid, fitsList, gridCells, listCells, parseIntGrid, parseIntList, planBoard, TONE_AURORA } from "@/components/world/islands/observatory/boardData";
import { createObservatoryStage, START_HOLD_SECONDS, SWEEP_SECONDS } from "@/components/world/islands/observatory/observatoryReplay";
import { BLOCK_NAMES } from "@/components/world/blocky/grid.mjs";
import type { ReplayClock } from "@/components/world/host/replayDriver";
import type { ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "observatory");

/** The 13 captured real engine runs of the Observatory's reference solutions (fixtures/engine/observatory). */
const IDS = readdirSync(DIR)
  .filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json"))
  .map((name) => name.replace(".json", ""))
  .sort();

function runOf(id: string): ReplayRun {
  return (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
}

function replyOf(id: string): IslandReply {
  const run = runOf(id);
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("the Observatory's scene data", () => {
  it("opens on the aurora night, cycles four lights and is registered under its id", () => {
    expect(OBSERVATORY_SCENE.id).toBe("observatory");
    expect(OBSERVATORY_SCENE.sky).toEqual({ opening: "obsNight", order: ["obsNight", "obsDawn", "day", "dusk"] });
    expect(OBSERVATORY_SCENE.screen?.name).toBe("Observatory");
    expect(OBSERVATORY_SCENE.screen?.times.map((time) => time.value)).toEqual(["obsNight", "day", "dusk", "obsDawn"]);
    expect(checkIslandScene(OBSERVATORY_SCENE)).toBe(OBSERVATORY_SCENE);
    expect(BLOCKY_SCENES.observatory).toBe(OBSERVATORY_SCENE);
    expect(Object.keys(BLOCKY_BUILDER_LOADERS)).toContain("observatory");
  });

  it("names the tour's poses from its own camera", () => {
    expect(OBSERVATORY_SCENE.camera?.tour).toEqual(["hero", "landmark", "field", "pool", "under", "wide", "hero"]);
  });

  it("has every block colour the island names, under 256 so the index fits a byte", () => {
    expect(BLOCK_NAMES.length).toBeLessThan(256);
    expect(new Set(BLOCK_NAMES).size).toBe(BLOCK_NAMES.length);
    for (const name of ["dome_white", "indigo", "board_navy", "aurora", "violet_glow", "starlight", "data_blue", "cobble_cream"]) expect(BLOCK_NAMES).toContain(name);
  });
});

describe("the Observatory's build: real, in the worker's shape", () => {
  const payload = buildIslandPayload({ kind: "build", protocol: 1, id: 1, islandId: "observatory", seed: OBSERVATORY_SCENE.seed }, { observatory: buildObservatory });

  it("is what the worker's loader builds, with the island, islets and the site the scene reads", async () => {
    expect(await loadIslandBuilder("observatory")).toBe(buildObservatory);
    expect(payload.counts.solidTriangles).toBeGreaterThan(50000);
    expect(payload.islets.length).toBeGreaterThan(0);
    expect(Object.keys(payload.site as object).sort()).toEqual(["fallBox", "isletGlows", "isletNames", "landmarkAt", "lensGlints", "mastCell", "modelLight", "stageAnchors"]);
  });

  it("survives a structured clone with every typed array transferred, and holds no functions", () => {
    const copy = structuredClone(payload, { transfer: collectTransferables(payload) });
    expect(copy.counts).toEqual(payload.counts);
  });
});

describe("array literals the engine sends (run.call.args, run.call.returned)", () => {
  it("reads int lists and grids, spaces and all", () => {
    expect(parseIntList("{37, 43,24,36}")).toEqual([37, 43, 24, 36]);
    expect(parseIntList("{}")).toEqual([]);
    expect(parseIntGrid("{{1, 2}, {3}}")).toEqual([[1, 2], [3]]);
    expect(parseIntGrid("{}")).toEqual([]);
  });

  it("refuses what is not one: numbers, decimals, longs, names", () => {
    expect(parseIntList("71811")).toBeNull();
    expect(parseIntList("{1.5, 2}")).toBeNull();
    expect(parseIntList('{"a"}')).toBeNull();
    expect(parseIntGrid("{1, 2}")).toBeNull();
    expect(parseIntList("310L")).toBeNull();
  });

  it("fits 1 to 16 numbers, or 1 to 8 rows of them", () => {
    expect(fitsList(Array.from({ length: 16 }, () => 1))).toBe(true);
    expect(fitsList(Array.from({ length: 17 }, () => 1))).toBe(false);
    expect(fitsList([])).toBe(false);
    expect(fitsGrid(Array.from({ length: 8 }, () => [1, 2]))).toBe(true);
    expect(fitsGrid(Array.from({ length: 9 }, () => [1]))).toBe(false);
    expect(fitsGrid([[]])).toBe(false);
  });

  it("puts a list's smallest on the bottom peg and its largest on the top one, equal numbers in the middle", () => {
    expect(listCells([10, 20, 30], 0).map((cell) => cell.row)).toEqual([0, 4, 7]);
    expect(listCells([7, 7], 1).map((cell) => cell.row)).toEqual([3, 3]);
    expect(gridCells([[1, 2], [3, 4]]).map((cell) => `${cell.col},${cell.row}`)).toEqual(["0,7", "1,7", "0,6", "1,6"]);
  });
});

describe("what the Data Board shows for each of the 13 real runs", () => {
  it("has all 13 challenges captured", () => {
    expect(IDS).toHaveLength(13);
  });

  it("every run is one end frame, the way the engine sends it", () => {
    for (const id of IDS) expect(runOf(id).frames).toHaveLength(1);
  });

  it("lists: cluster-the-plots draws its two lists in two tones and its returned list in aurora", () => {
    const plan = planBoard(replyOf("cluster-the-plots"));
    expect(plan.kind).toBe("board");
    if (plan.kind !== "board") return;
    expect(plan.shape).toBe("lists");
    expect(plan.drawn).toBe(2);
    expect(plan.start).toHaveLength(8);
    expect(new Set(plan.start.map((cell) => cell.tone))).toEqual(new Set([0, 1]));
    expect(plan.end?.map((cell) => cell.tone)).toEqual([TONE_AURORA, TONE_AURORA, TONE_AURORA, TONE_AURORA, TONE_AURORA]);
  });

  it("grid: field-scanner draws the picture's grid and the returned grid in aurora", () => {
    const plan = planBoard(replyOf("field-scanner"));
    expect(plan).toMatchObject({ kind: "board", shape: "grid", drawn: 1 });
  });

  it("an empty returned list clears the board (clean-the-readings)", () => {
    const plan = planBoard(replyOf("clean-the-readings"));
    expect(plan).toMatchObject({ kind: "board", shape: "lists", end: [] });
  });

  it("a returned number leaves the start on the board (crop-oracle returns a double)", () => {
    const plan = planBoard(replyOf("crop-oracle"));
    expect(plan).toMatchObject({ kind: "board", end: null });
  });

  it("goes quiet, never invents, when no argument fits (seed-sorter passes only numbers)", () => {
    expect(planBoard(replyOf("seed-sorter")).kind).toBe("none");
    expect(planBoard({ start: null, call: null, frames: [] } as unknown as IslandReply).kind).toBe("none");
  });

  it("never draws more than the board holds, for any run", () => {
    for (const id of IDS) {
      const plan = planBoard(replyOf(id));
      if (plan.kind !== "board") continue;
      for (const cell of [...plan.start, ...(plan.end ?? [])]) {
        expect(cell.col).toBeGreaterThanOrEqual(0);
        expect(cell.col).toBeLessThan(16);
        expect(cell.row).toBeGreaterThanOrEqual(0);
        expect(cell.row).toBeLessThan(8);
      }
    }
  });
});

interface Spy {
  readonly host: IslandStageHost;
  readonly calls: string[];
  readonly control: { bossyBusy: boolean; scan: number | null; winDelay: number };
  readonly shownCells: () => number;
}

function spyHost(): Spy {
  const calls: string[] = [];
  const control = { bossyBusy: false, scan: null as number | null, winDelay: 0 };
  let shown = 0;
  const bossyState = { x: 0, z: 0, lift: 0 };
  const world = {
    board: {
      show: (on: boolean) => {
        calls.push(`show:${on}`);
        if (!on) shown = 0;
      },
      set: (cells: ReadonlyArray<unknown>, animate: boolean) => {
        calls.push(`set:${cells.length}:${animate}`);
        shown = cells.length;
      },
      sink: (animate: boolean) => calls.push(`sink:${animate}`),
      busy: false,
    },
    control,
    stand: [0, 4],
    bossy: { state: bossyState },
  };
  const host = {
    world,
    payload: { islandId: "observatory" },
    bus: { on: () => () => undefined, emit: (type: string) => calls.push(`emit:${type}`) },
    resetVictory: () => calls.push("resetVictory"),
    returnToHero: (reduced: boolean) => calls.push(`hero:${reduced}`),
  } as unknown as IslandStageHost;
  return { host, calls, control, shownCells: () => shown };
}

type MutableClock = { index: number; frameCount: number };
const clockAt = (index: number, frameCount: number): ReplayClock & MutableClock => ({ index, frameCount }) as unknown as ReplayClock & MutableClock;

describe("the Observatory's stage plays the run's real start and real end, nothing between", () => {
  const reply = replyOf("cluster-the-plots");

  it("lays the start at once, holds it, sweeps once, then swaps in the returned list", () => {
    const spy = spyHost();
    const stage = createObservatoryStage(spy.host);
    const clock = clockAt(-1, 1);
    stage.sync(clock, reply, 0, false, true);
    expect(spy.calls).toContain("set:8:true");
    expect(spy.control.bossyBusy).toBe(true);
    clock.index = 0;
    stage.sync(clock, reply, 0.1, false, true);
    expect(spy.control.winDelay).toBeGreaterThan(START_HOLD_SECONDS + SWEEP_SECONDS);
    stage.sync(clock, reply, START_HOLD_SECONDS + 0.01, false, true);
    expect(spy.control.scan).toBe(0);
    stage.sync(clock, reply, START_HOLD_SECONDS + SWEEP_SECONDS / 2, false, true);
    expect(spy.control.scan).toBeCloseTo(0.5, 1);
    stage.sync(clock, reply, START_HOLD_SECONDS + SWEEP_SECONDS + 0.01, false, true);
    expect(spy.control.scan).toBeNull();
    expect(spy.calls).toContain("sink:true");
    stage.sync(clock, reply, START_HOLD_SECONDS + SWEEP_SECONDS + 1, false, true);
    expect(spy.calls).toContain("set:5:true");
    expect(spy.control.winDelay).toBe(0);
  });

  it("reduced motion lands the returned list at once, with no sweep and no wait for the win", () => {
    const spy = spyHost();
    const stage = createObservatoryStage(spy.host);
    stage.sync(clockAt(0, 1), reply, 0, true, true);
    expect(spy.calls).toContain("set:5:false");
    expect(spy.control.scan).toBeNull();
    expect(spy.control.winDelay).toBe(0);
  });

  it("a rewind lays the start again", () => {
    const spy = spyHost();
    const stage = createObservatoryStage(spy.host);
    const clock = clockAt(0, 1);
    stage.sync(clock, reply, 0, true, true);
    clock.index = -1;
    stage.sync(clock, reply, 1, true, true);
    expect(spy.calls.filter((call) => call === "set:8:false")).toHaveLength(2);
  });

  it("a run that does not fit leaves the board alone and says nothing is drawn", () => {
    const spy = spyHost();
    const stage = createObservatoryStage(spy.host);
    stage.sync(clockAt(0, 1), replyOf("seed-sorter"), 0, false, true);
    expect(spy.calls.some((call) => call.startsWith("set:"))).toBe(false);
    expect(spy.control.bossyBusy).toBe(false);
    expect(stage.busy).toBe(false);
  });

  it("no frames: the board rests, and the camera goes home if a run had been shown", () => {
    const spy = spyHost();
    const stage = createObservatoryStage(spy.host);
    stage.sync(clockAt(0, 1), reply, 0, false, true);
    stage.sync(clockAt(-1, 0), null, 1, false, true);
    expect(spy.calls).toContain("show:false");
    expect(spy.calls).toContain("hero:false");
    expect(spy.control.bossyBusy).toBe(false);
  });

  it("refuses a world without a Data Board, naming the island", () => {
    const host = { world: {}, payload: { islandId: "observatory" } } as unknown as IslandStageHost;
    expect(() => createObservatoryStage(host)).toThrow(/observatory/);
  });
});
