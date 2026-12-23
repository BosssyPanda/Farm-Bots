// @vitest-environment node
// A finished farm run in the save (lib/game/farm.ts, lib/client/farmRun.ts) and the unlocks a first pass opens (lib/game/unlocks.ts).
import { describe, expect, it } from "vitest";
import { FARM_FIELD_SIZES, FARM_MAX_HEIGHT, FARM_MAX_WIDTH, FIRST_HARVEST_BONUS } from "@/content/economy/params";
import { farmRunAction } from "@/lib/client/farmRun";
import { applyFarmRunResponse, farmSubmission } from "@/lib/game/farm";
import { reconcile } from "@/lib/game/reconcile";
import { buildRegistry } from "@/lib/game/registry";
import { grantFarmUnlocks } from "@/lib/game/unlocks";
import { applyRun } from "@/lib/game/progress";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { parseRunSubmission, type RunResponseV2 } from "@/lib/runner/contract";
import { parseSaveText } from "@/lib/save/storage";
import { createEmptySave } from "@/lib/save/schema";
import type { Save, SavedCode } from "@/lib/save/types";

const NOW = Date.UTC(2026, 11, 23, 8, 0, 0);
const program: SavedCode = { wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] };

function freshSave(): Save {
  return createEmptySave("test-save-id", NOW);
}

function response(status: RunResponseV2["status"], farm: unknown): RunResponseV2 {
  return { v: 2, runId: "r", objectiveId: "farm", status, diagnostics: [], run: { farm } as never, verdict: null, meta: { engineHash: "0123456789abcdef", elapsedMs: 1, frameBytes: 1 } };
}

const grown = (tick: number, harvests: ReadonlyArray<{ crop: string; bonus: string | null }>) => ({
  field: {
    tick,
    width: 6,
    height: 4,
    tiles: Array.from({ length: 24 }, (_, i) => ({ crop: i === 0 ? "WHEAT" : null, plantedAt: i === 0 ? 5 : 0, growth: i === 0 ? 3 : 0, number: 0, moisture: 20 })),
  },
  harvests: harvests.map((h, i) => ({ t: i + 1, x: 0, y: 0, plus: 0, ...h })),
  packs: [],
  deals: [],
});

describe("farmSubmission", () => {
  it("is a farm request the contract accepts, with the saved field and unlock ids", () => {
    const save = freshSave();
    const submission = farmSubmission({ ...save, unlocks: { ...save.unlocks, ids: ["crop:corn"] } }, program);
    expect(submission.mode).toBe("farm");
    expect(submission.objectiveId).toBe("farm");
    expect((submission.save as { unlocks: string[] }).unlocks).toEqual(["crop:corn"]);
    expect(parseRunSubmission(submission).ok).toBe(true);
  });
});

describe("applyFarmRunResponse", () => {
  it("writes the field, the clock, the program, the coins, the first harvests, the run count and the lifetime crops", () => {
    const run = response("ok", grown(206, [{ crop: "WHEAT", bonus: null }, { crop: "CORN", bonus: "checkerboard" }]));
    const written = applyFarmRunResponse(freshSave(), run, program, NOW, 0);
    expect(written.ok).toBe(true);
    if (!written.ok) return;
    const { save, outcome } = written.value;
    expect(save.farm.tick).toBe(206);
    expect(save.farm.tiles[0]).toEqual({ crop: "WHEAT", plantedAt: 5, growth: 3, number: 0, moisture: 20 });
    expect(save.farm.program).toEqual(program);
    expect(outcome?.coinsPaid).toBe(2 + 8);
    expect(outcome?.bonus).toBe(2 * FIRST_HARVEST_BONUS);
    expect(save.coins.count).toBe(10 + 50);
    expect(save.coins.harvested).toEqual({ WHEAT: 1, CORN: 1 });
    expect(Object.keys(save.coins.firstHarvest).sort()).toEqual(["CORN", "WHEAT"]);
    expect(save.daily.farmRuns).toBe(1);
  });

  it("pays the day's shrinking schedule: the 5th run of the day pays 25 percent", () => {
    let save = freshSave();
    for (let n = 0; n < 5; n++) {
      const written = applyFarmRunResponse(save, response("ok", grown(100 + n, [{ crop: "WHEAT", bonus: null }, { crop: "WHEAT", bonus: null }, { crop: "WHEAT", bonus: null }, { crop: "WHEAT", bonus: null }])), program, NOW, 0);
      if (!written.ok) throw new Error("rejected");
      save = written.value.save;
      if (n === 4) expect(written.value.outcome?.percent).toBe(25);
    }
    expect(save.daily.farmRuns).toBe(5);
  });

  it("keeps the field, the clock and the coins after a crash or a time limit, and still saves the program", () => {
    const before = freshSave();
    for (const status of ["runtime_error", "time_limit", "compile_error"] as const) {
      const written = applyFarmRunResponse(before, response(status, undefined), program, NOW + 1, 0);
      expect(written.ok).toBe(true);
      if (!written.ok) return;
      expect(written.value.outcome).toBeNull();
      expect(written.value.save.farm.tiles).toBe(before.farm.tiles);
      expect(written.value.save.farm.tick).toBe(0);
      expect(written.value.save.coins).toBe(before.coins);
      expect(written.value.save.farm.program).toEqual(program);
    }
  });

  it("refuses a field that is not the saved one", () => {
    const bigger = { ...grown(10, []), field: { ...grown(10, []).field, width: 8, tiles: Array.from({ length: 32 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 })) } };
    const before = freshSave();
    const written = applyFarmRunResponse(before, response("ok", bigger), program, NOW, 0);
    if (!written.ok) throw new Error("rejected");
    expect(written.value).toMatchObject({ outcome: null, refused: true });
    expect(written.value.save.farm).toEqual({ ...before.farm, program }); // the field stays, the typed program is kept
    expect(written.value.save.coins).toBe(before.coins);
  });

  it("pays the same crops once when 2 tabs run the farm from the same field", () => {
    const start = freshSave();
    const reply = response("ok", grown(50, [{ crop: "WHEAT", bonus: null }]));
    const first = applyFarmRunResponse(start, reply, program, NOW, 0, start.farm.tick);
    if (!first.ok) throw new Error("rejected");
    expect(first.value.outcome?.coinsPaid).toBe(2);
    // The second tab's reply started on the same clock (0), but the save has moved on: also with the same or a later tick.
    for (const tick of [50, 80]) {
      const second = applyFarmRunResponse(first.value.save, response("ok", grown(tick, [{ crop: "WHEAT", bonus: null }])), program, NOW + 1, 0, start.farm.tick);
      if (!second.ok) throw new Error("rejected");
      expect(second.value).toMatchObject({ outcome: null, refused: true });
      expect(second.value.save.coins).toBe(first.value.save.coins);
      expect(second.value.save.daily).toBe(first.value.save.daily);
      expect(second.value.save.farm.tick).toBe(50);
    }
  });

  it("counts the harvest in the crop sign's ALL TIME", () => {
    const written = applyFarmRunResponse(freshSave(), response("ok", grown(50, [{ crop: "WHEAT", bonus: null }, { crop: "WHEAT", bonus: null }])), program, NOW, 0);
    if (!written.ok) throw new Error("rejected");
    expect(written.value.save.coins.cropsSeen).toBe(2);
  });

  it("the store action keeps the field and the coins when it cannot write, and hands out the outcome once", () => {
    const save = freshSave();
    const seen: unknown[] = [];
    const next = farmRunAction(response("ok", grown(50, [{ crop: "WHEAT", bonus: null }])), program, NOW, 0, undefined, (o) => seen.push(o))(save);
    expect(next.coins.count).toBe(2 + FIRST_HARVEST_BONUS);
    expect(seen).toHaveLength(1);
    const bad = { ...grown(10, []), field: { ...grown(10, []).field, height: 3 } };
    const kept = farmRunAction(response("ok", bad), program, NOW, 0, undefined, (o) => seen.push(o))(save);
    expect(kept.coins).toBe(save.coins);
    expect(kept.farm).toEqual({ ...save.farm, program });
    expect(seen).toEqual([expect.objectContaining({ coinsPaid: 2 }), null]);
  });

  it("round-trips through the save parser (the saved farm group is a valid schema 3 farm)", () => {
    const written = applyFarmRunResponse(freshSave(), response("ok", grown(206, [{ crop: "WHEAT", bonus: null }])), program, NOW, 0);
    if (!written.ok) throw new Error("rejected");
    const parsed = parseSaveText(JSON.stringify(written.value.save));
    expect(parsed.ok).toBe(true);
  });
});

describe("the farm's size", () => {
  it("is at most 12 x 8, in four steps, and an older save with a bigger field still loads", () => {
    expect([FARM_MAX_WIDTH, FARM_MAX_HEIGHT]).toEqual([12, 8]);
    expect(FARM_FIELD_SIZES.map((s) => `${s.width}x${s.height}`)).toEqual(["6x4", "8x6", "10x8", "12x8"]);
    const old = { ...freshSave(), farm: { tick: 0, width: 16, height: 12, tiles: Array.from({ length: 192 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 })), program: null } };
    expect(parseSaveText(JSON.stringify(old)).ok).toBe(true);
  });
});

describe("farm unlocks", () => {
  const registry = catalogRegistry;
  const passed = (save: Save, id: string): Save => ({
    ...save,
    progress: { ...save.progress, objectives: { ...save.progress.objectives, [id]: { status: "passed", passes: [] } } },
  } as unknown as Save);

  it("lists the plan's table: the challenge that opens each crop, machine and field step", () => {
    const open = (id: string) => registry.farmUnlocksOf.get(id);
    expect(open("ripeness-check")).toEqual(["crop:corn"]);
    expect(open("classify-moisture")).toEqual(["crop:carrot"]);
    expect(open("field-grader")).toEqual(["machine:sprinkler-post"]);
    expect(open("the-long-rows")).toEqual(["crop:pumpkin", "field:8x6"]);
    expect(open("sweep-the-field")).toEqual(["field:10x8"]);
    expect(open("harvest-til-done")).toEqual(["machine:row-cart"]);
    expect(open("write-a-helper")).toEqual(["crop:sunflower", "field:12x8", "machine:packing-press"]);
    expect(open("store-the-reading")).toEqual(["machine:seed-hopper"]);
    expect(open("grid-totals")).toEqual([]);
    expect(open("tidy-the-stalls")).toEqual(["crop:melon"]);
  });

  it("an extra challenge opens its crop on the first pass, a field step raises the level and never lowers it", () => {
    const save = freshSave();
    const carrot = grantFarmUnlocks(save, registry, "classify-moisture");
    expect(carrot.save.unlocks.ids).toEqual(["crop:carrot"]);
    const rows = grantFarmUnlocks(carrot.save, registry, "the-long-rows");
    expect(rows.save.unlocks.ids).toEqual(["crop:carrot", "crop:pumpkin"]);
    expect(rows.save.unlocks.fieldLevel).toBe(1);
    const sweep = grantFarmUnlocks(rows.save, registry, "sweep-the-field");
    expect(sweep.save.unlocks.fieldLevel).toBe(2);
    expect(grantFarmUnlocks(sweep.save, registry, "the-long-rows").save).toBe(sweep.save);
    expect(grantFarmUnlocks(sweep.save, registry, "write-a-helper").save.unlocks.fieldLevel).toBe(3);
  });

  it("reconcile gives the unlocks to a player who passed the challenge before, gate or extra, and twice is once", () => {
    let save = passed(passed(passed(freshSave(), "ripeness-check"), "the-long-rows"), "harvest-til-done");
    save = reconcile(save, registry, NOW);
    expect(save.unlocks.ids).toEqual(expect.arrayContaining(["crop:corn", "crop:pumpkin", "machine:row-cart"]));
    expect(save.unlocks.fieldLevel).toBe(1);
    expect(reconcile(save, registry, NOW)).toBe(save);
  });

  it("a registry without farm unlocks gives none", () => {
    const small = buildRegistry({ islands: [{ id: "a", order: 1, objectives: ["x"] }], objectives: [{ id: "x", island: "a", ib: { primary: "B1.1.1", secondary: [] } }] });
    expect(grantFarmUnlocks(freshSave(), small, "x").granted).toEqual([]);
    expect(typeof applyRun).toBe("function");
  });
});
