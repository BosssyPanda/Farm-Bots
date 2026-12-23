// Founder answer line 178: progress must survive a reload and a return visit in the same browser, and an older save
// must still load with its challenge progress. Two save stores over one key-value store stand for two page loads.
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { resetIslandIntros, useIslandIntroOpen } from "@/components/screens/kitIsland/IslandIntro";
import { createSaveStore } from "@/lib/client/saveStore";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { completeStep, setCurrentStep } from "@/lib/game/steps";
import { createMemoryStore, type KeyValueStore } from "@/lib/save/storage";
import { type Save, SAVE_KEY } from "@/lib/save/types";
import { hasIslandProgress, markIntroSeen } from "@/lib/ui/islandIntro";

const NOW = 1_800_000_000_000;

function IntroProbe() {
  return <p>{useIslandIntroOpen("home-farm", false) ? "intro" : "no intro"}</p>;
}

function pageLoad(kv: KeyValueStore) {
  return createSaveStore({ kv, now: () => NOW, registry: catalogRegistry, newId: () => "save-1" });
}

function loaded(kv: KeyValueStore): Save {
  const save = pageLoad(kv).getSnapshot().save;
  if (save === null) throw new Error("the save did not load");
  return save;
}

function must(result: { ok: true; value: Save } | { ok: false }): Save {
  if (!result.ok) throw new Error("the action was refused");
  return result.value;
}

const PASS = { at: NOW - 5, codeHash: "0123456789abcdef", seed: 11, assisted: false, credited: true };

beforeEach(() => {
  window.localStorage.clear();
  resetIslandIntros();
});

describe("progress survives a reload (founder answer line 178)", () => {
  it("a: a passed challenge and its XP", () => {
    const kv = createMemoryStore();
    const first = pageLoad(kv);
    first.update((save) => ({
      ...save,
      progress: {
        ...save.progress,
        objectives: { "first-sprout": { status: "passed", passes: [PASS], failedRuns: 0, notRightRuns: 0, lastRunHash: null, solutionUnlocked: false, assistNext: false } },
      },
      xp: { total: 20, paid: { "challenge:first-sprout": 20 } },
    }));
    const again = loaded(kv);
    expect(again.progress.objectives["first-sprout"]?.status).toBe("passed");
    expect(again.xp.total).toBe(20);
  });

  it("b: the lesson steps done, the current step and the island intro's seen flag", () => {
    const kv = createMemoryStore();
    const first = pageLoad(kv);
    first.update((save) => {
      const outcome = completeStep(save, { stepId: "B2.3.1/watch", kind: "watch", solvedOnTry: 1, answerShown: false }, NOW, 0);
      if (!outcome.ok) throw new Error("the step was refused");
      return outcome.value.save;
    });
    first.update((save) => must(setCurrentStep(save, "B2.3.1/predict", NOW)));
    markIntroSeen("home-farm");

    const again = loaded(kv);
    expect(again.steps.records["B2.3.1/watch"]?.done).toBe(true);
    expect(again.steps.current).toBe("B2.3.1/predict");
    resetIslandIntros();
    render(<IntroProbe />);
    expect(screen.getByText("no intro")).toBeInTheDocument();
  });

  it("c: a save from before this change (schema 2) still loads with its challenge progress, and gets no intro", () => {
    const old = {
      schema: 2,
      saveId: "old-save",
      updatedAt: NOW - 1000,
      world: { tick: 0, islands: {} },
      economy: { resources: {} },
      research: { completed: [] },
      progress: {
        objectives: { "first-sprout": { status: "passed", passes: [PASS], failedRuns: 1, notRightRuns: 1, lastRunHash: "fedcba9876543210", solutionUnlocked: false, assistNext: false } },
        concepts: { "B2.3.1": { credits: 1, failStreak: 0, recapDue: false, mastered: false } },
        current: "first-sprout",
      },
      code: { "first-sprout": { wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] } },
      practice: {},
      settings: {},
    };
    const kv = createMemoryStore({ [SAVE_KEY]: JSON.stringify(old) });
    const save = loaded(kv);
    expect(save.progress.objectives["first-sprout"]?.status).toBe("passed");
    expect(hasIslandProgress({ save, registry: catalogRegistry }, "home-farm")).toBe(true);
  });
});
