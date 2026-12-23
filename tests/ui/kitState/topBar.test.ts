// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { MAX_LEVEL } from "@/content/economy/params";
import { levelProgress, xpForLevel } from "@/lib/game/level";
import type { Save } from "@/lib/save/types";
import { getObjective } from "@/lib/ui/content";
import { kitChallengeOf } from "@/lib/ui/kit/challenge";
import { runResults } from "@/lib/ui/kit/results";
import type { RunNoteSource } from "@/lib/ui/kit/runNote";
import { buildKitViewModel, type KitViewModelInput } from "@/lib/ui/kit/viewModel";
import type { SaveSnapshot } from "@/lib/ui/runTypes";
import { realDone } from "../lib/kitReplies";
import { freshSave, snapshotOf } from "../lib/runFixtures";

const HOME_FARM = { id: "home-farm", name: "Home Farm", order: 1 } as const;

function input(save: SaveSnapshot | null): KitViewModelInput {
  return {
    island: HOME_FARM,
    objective: kitChallengeOf({ ...getObjective("first-sprout"), visibleCall: null }),
    controller: { phase: "idle" },
    sessionPhase: "editing",
    save,
    runPhase: null,
    cropsThisRun: null,
    playback: null,
    note: vi.fn<RunNoteSource>(() => ({ kind: "passed" })),
  };
}

function saveWith(total: number, coins: number): Save {
  const save = freshSave();
  return { ...save, xp: { ...save.xp, total }, coins: { ...save.coins, count: coins } };
}

describe("the top bar's level, XP and coins come from the save (lib/client/saveReadouts.ts topBar)", () => {
  it("shows the level, the XP into it out of what it needs, and the coins", () => {
    const total = xpForLevel(3) + 17;
    const { level, into, needed } = levelProgress(total);
    const model = buildKitViewModel(input(snapshotOf(saveWith(total, 42))));
    expect(model.level).toEqual({ level, xp: into, xpForNext: needed });
    expect(model.level?.level).toBe(3);
    expect(model.coins).toBe(42);
  });

  it("keeps the placeholder (null) while the save is read and while it would not load", () => {
    expect(buildKitViewModel(input(null)).level).toBeNull();
    expect(buildKitViewModel(input(null)).coins).toBeNull();
    const blocked = snapshotOf(null, { corrupt: { error: { code: "bad-checksum", message: "bad" }, backupKey: null } });
    expect(buildKitViewModel(input(blocked)).level).toBeNull();
    expect(buildKitViewModel(input(blocked)).coins).toBeNull();
  });

  it("gives the top level with nothing more to need (xpForNext 0)", () => {
    const model = buildKitViewModel(input(snapshotOf(saveWith(xpForLevel(MAX_LEVEL) + 5, 0))));
    expect(model.level).toEqual({ level: MAX_LEVEL, xp: 5, xpForNext: 0 });
  });

  it("takes the crop sign's all-time number from the save, and shows none before the save is read", () => {
    expect(buildKitViewModel(input(snapshotOf(saveWith(10, 3)))).lifetimeCrops).toBe(0);
    expect(buildKitViewModel(input(null)).lifetimeCrops).toBeNull();
  });
});

describe("the pass sheet's XP chip comes from what the pass paid (RunDone.reward)", () => {
  const objective = getObjective("first-sprout");
  const base = realDone("firstSproutReference");

  it("is the reward's XP when the pass paid some", () => {
    expect(runResults({ ...base, reward: { xp: 60, levelUp: null, firstPass: true, ticks: 1, oldBestTicks: null, mastered: [], rightRow: 1 } }, objective).xp).toBe(60);
  });

  it("is none on a repeat pass that paid nothing, and none without a reward (the FIXTURE kit, a refused save)", () => {
    expect(runResults({ ...base, reward: { xp: 0, levelUp: null, firstPass: false, ticks: 1, oldBestTicks: 1, mastered: [], rightRow: 1 } }, objective).xp).toBeNull();
    expect(runResults({ ...base, reward: null }, objective).xp).toBeNull();
  });
});
