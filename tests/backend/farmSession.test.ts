// @vitest-environment node
// One farm run from Run to the save (lib/client/farmSession.ts): written once, a double Run, leaving during the show, a crash that
// keeps the field, the pay by the day's run number; and the steps of a reply (lib/client/farmSteps.ts).
import { describe, expect, it } from "vitest";
import farmReply from "./fixtures/farmReply.json";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { createFarmSession, nextRunNumber } from "@/lib/client/farmSession";
import { disagreementOf, farmPlayOf } from "@/lib/client/farmSteps";
import { createSaveStore } from "@/lib/client/saveStore";
import { payLines, paperLine } from "@/lib/client/farmWords";
import { FIRST_FARM_PROGRAM } from "@/content/farm/firstProgram";
import { createMemoryStore } from "@/lib/save/storage";
import type { SavedCode } from "@/lib/save/types";
import type { RunTransport } from "@/lib/client/runController";

const NOW = Date.UTC(2026, 11, 23, 8, 0, 0);
const program: SavedCode = { wrapper: "strategy-body", files: [{ name: "Strategy.java", content: FIRST_FARM_PROGRAM }] };

function rig(replyBody: unknown = farmReply, status = 200) {
  const saveStore = createSaveStore({ kv: createMemoryStore(), now: () => NOW, registry: catalogRegistry, newId: () => "farm-test", onError: (e) => { throw e; } });
  let calls = 0;
  const fetch: RunTransport = async () => {
    calls += 1;
    return new Response(JSON.stringify(replyBody), { status });
  };
  const session = createFarmSession({ fetch, saveStore, now: () => NOW, offsetMinutes: () => 0 });
  return { saveStore, session, calls: () => calls, save: () => saveStore.getSnapshot().save! };
}

describe("a farm run in the save", () => {
  it("pays nothing and says so when another tab ran the farm on during the show", async () => {
    const { session, save, saveStore } = rig();
    await session.run(program);
    saveStore.update((now) => ({ ...now, farm: { ...now.farm, tick: 40 } }));
    session.finish();
    expect(session.getState()).toMatchObject({ phase: "idle", last: null, note: { line: "The farm could not take this run. Your field is as it was." } });
    expect(save().coins.count).toBe(0);
    expect(save().daily.farmRuns).toBe(0);
    expect(save().farm.program).toEqual(program);
  });

  it("is written once: when the show ends, and not again when the player then leaves", async () => {
    const { session, save } = rig();
    expect(await session.run(program)).toBe(true);
    expect(session.getState().phase).toBe("playing");
    expect(save().coins.count).toBe(0);
    session.finish();
    expect(save().coins.count).toBe(6 + 25);
    expect(save().farm.tick).toBe(40);
    expect(save().farm.program).toEqual(program);
    expect(save().daily.farmRuns).toBe(1);
    expect(session.getState().last?.coinsPaid).toBe(6);
    session.leave();
    session.finish();
    expect(save().coins.count).toBe(31);
    expect(save().daily.farmRuns).toBe(1);
  });

  it("refuses a second Run while one is under way (one request, one pay)", async () => {
    const { session, calls, save } = rig();
    const first = session.run(program);
    expect(await session.run(program)).toBe(false);
    await first;
    expect(await session.run(program)).toBe(false);
    expect(calls()).toBe(1);
    session.finish();
    expect(save().daily.farmRuns).toBe(1);
  });

  it("is written when the player leaves during the show", async () => {
    const { session, save } = rig();
    await session.run(program);
    session.leave();
    expect(save().coins.count).toBe(31);
    expect(save().farm.tick).toBe(40);
    expect(session.getState().phase).toBe("idle");
  });

  it("keeps the old field, clock and coins when the program crashes, and keeps the program text", async () => {
    const crash = { ...farmReply, status: "runtime_error", verdict: null, run: { ...farmReply.run, farm: undefined, runtimeError: { type: "java.lang.IllegalStateException", message: "x", line: 1, col: 1 } } };
    const { session, save } = rig(crash);
    const before = save();
    expect(await session.run(program)).toBe(true);
    expect(session.getState().phase).toBe("idle");
    expect(session.getState().note?.kind).toBe("not-yet");
    expect(save().farm.tiles).toEqual(before.farm.tiles);
    expect(save().farm.tick).toBe(before.farm.tick);
    expect(save().coins.count).toBe(0);
    expect(save().daily.farmRuns).toBe(0);
    expect(save().farm.program).toEqual(program);
  });

  it("pays by the day's run number: runs 1 to 4 in full, 5 to 10 a quarter, later none, and the crops grow on", async () => {
    const { session, save } = rig();
    const paid: number[] = [];
    for (let n = 1; n <= 11; n += 1) {
      expect(nextRunNumber(save(), NOW, 0)).toBe(n);
      await session.run(program);
      session.finish();
      paid.push(session.getState().last?.coinsPaid ?? -1);
    }
    expect(paid).toEqual([6, 6, 6, 6, 1, 1, 1, 1, 1, 1, 0]);
    expect(save().coins.count).toBe(25 + paid.reduce((a, b) => a + b, 0));
    expect(save().coins.harvested.WHEAT).toBe(33);
  });
});

describe("the steps of a reply", () => {
  const start = { tick: 0, width: 6, height: 4, tiles: Array.from({ length: 24 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 })) };

  it("plants 3, rests, harvests 3 and agrees with the final field", () => {
    const play = farmPlayOf(farmReply as never, start)!;
    expect(play.steps.filter((s) => s.kind === "plant")).toHaveLength(3);
    expect(play.steps.filter((s) => s.kind === "harvest")).toHaveLength(3);
    expect(play.steps.some((s) => s.kind === "grow")).toBe(true);
    expect(play.steps.filter((s) => s.kind === "harvest").reduce((sum, s) => sum + (s.kind === "harvest" ? s.coins : 0), 0)).toBe(6);
    expect(play.finalField.tiles.every((tile) => tile.crop === null)).toBe(true);
    expect(play.disagreement).toBe(0);
  });

  it("when the steps and the final field disagree, the final field is the one handed on, and the disagreement is counted", () => {
    const play = farmPlayOf(farmReply as never, start)!;
    const withoutHarvest = play.steps.filter((s, i) => !(s.kind === "harvest" && i === play.steps.findIndex((x) => x.kind === "harvest")));
    expect(disagreementOf(start, withoutHarvest, play.finalField)).toBe(1);
    expect(play.finalField.tiles[0]!.crop).toBeNull();
  });

  it("has no steps for a run that did not end ok", () => {
    expect(farmPlayOf({ ...farmReply, status: "time_limit", run: { ...farmReply.run, farm: undefined } } as never, start)).toBeNull();
  });
});

describe("the words", () => {
  it("quotes the owner's lines and proposes the rest", () => {
    expect(paperLine(2)).toBe("My farm · Run 2 of 4 today: full pay");
    expect(paperLine(6)).toContain("a quarter");
    expect(paperLine(11)).toContain("no coins");
    const outcome = { save: undefined as never, runNumber: 1, percent: 100, coinsPaid: 31 - 25, bonus: 25, golden: false, newCrops: ["WHEAT"] };
    expect(payLines(outcome, 3)).toEqual(["3 crops harvested. +6 coins.", "First wheat: 25 extra coins."]);
    expect(payLines({ ...outcome, bonus: 10, golden: true, newCrops: [] }, 3)).toEqual(["3 crops harvested. +6 coins.", "1 golden crop: 10 extra coins."]);
    expect(payLines({ ...outcome, percent: 0, coinsPaid: 0, bonus: 0, newCrops: [] }, 3)[0]).toContain("No coins");
    expect(payLines({ ...outcome, coinsPaid: 0, bonus: 0, newCrops: [] }, 0)).toEqual(["Nothing was ready to harvest. +0 coins."]);
  });
});

describe("the later machines and an unknown thing", () => {
  const start = { tick: 0, width: 12, height: 8, tiles: Array.from({ length: 96 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 })) };
  const frame = (t: number, a: string, x: number, y: number, d: Record<string, unknown> = {}) => ({ t, a, x, y, d, w: {} });

  it("turns a sprinkler pulse, a shuffle, a pack, the deals and a rest into steps, and ignores what it does not know", () => {
    const reply = {
      ...farmReply,
      run: {
        ...farmReply.run,
        frames: [
          frame(1, "rest", 0, 0),
          frame(2, "water", 4, 1, { "3,0": { crop: "NONE", plantedAt: -1, moisture: 40 }, "4,0": { crop: "NONE", plantedAt: -1, moisture: 40 } }),
          frame(3, "shuffle", 1, 0, { "1,2": { crop: "MELON", plantedAt: 0, moisture: 0 }, "5,2": { crop: "MELON", plantedAt: 0, moisture: 0 } }),
          frame(4, "pack", 0, 0),
          frame(5, "teleport", 0, 0),
          { t: 5, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: null },
        ],
        farm: {
          field: { tick: 5, width: 12, height: 8, tiles: start.tiles },
          harvests: [{ t: 4, x: 0, y: 0, crop: "WHEAT", bonus: "mystery", plus: 0 }],
          packs: [{ t: 4, crops: 3, packs: 1 }],
          deals: [{ t: 5, what: "silo", count: 7 }, { t: 5, what: "board", count: 2 }, { t: 5, what: "stacker", count: 3 }],
        },
      },
    };
    const play = farmPlayOf(reply as never, start)!;
    const kinds = play.steps.map((s) => s.kind);
    expect(kinds).toEqual(expect.arrayContaining(["rest", "sprinkler", "shelf", "pack", "silo", "board", "stacker"]));
    expect(play.steps.find((s) => s.kind === "shelf")).toMatchObject({ swap: [1, 5], row: 2 });
    expect(play.finalField.tiles).toHaveLength(96);
  });
});
