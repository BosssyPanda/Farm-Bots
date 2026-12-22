// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import registryData from "@/lib/content/registry.generated.json";
import sqlRegistry from "@/lib/content/sql/registry.generated.json";
import {
  FIXTURE_RUN_OUTCOMES,
  FixtureKitServerError,
  MAX_KIT_ERRORS,
  createFixtureKit,
  getFixtureKit,
  type FixtureKit,
  type FixtureRunOutcome,
} from "@/lib/ui/run/kit";
import type { RunDone, RunSubmissionV2 } from "@/lib/ui/runTypes";

/**
 * lib/ui/run/kit.ts, the one runtime boundary play code uses: the registry from the catalog, a save held
 * in memory only, the outcome pick, the last reply's label, the typed error list, the player's help
 * actions and the browser-only singleton. The counting rules themselves are in kitRules.test.ts.
 */

const STRATEGY_RUN: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "first-sprout",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }],
  save: null,
};

async function runOnce(kit: FixtureKit, submission: RunSubmissionV2 = STRATEGY_RUN): Promise<RunDone> {
  const submitted = kit.controller.submit(submission);
  if (!submitted.accepted) throw new Error(`refused: ${submitted.reason}`);
  const end = await submitted.ended;
  if (end.kind !== "done") throw new Error("aborted");
  return end.state;
}

/** A storage stand-in that counts every touch. */
function countingStorage() {
  let touches = 0;
  const touch = (): null => {
    touches += 1;
    return null;
  };
  return { storage: { getItem: touch, setItem: touch, removeItem: touch, key: touch, clear: touch, length: 0 }, touches: () => touches };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the registry", () => {
  it("is backend's registry of the shipped catalog: each objective's primary code first, then its secondary codes, once each", () => {
    const { registry } = createFixtureKit({ delayMs: 0 });
    // The database topics' challenges join the Java ones (lib/game/catalogRegistry.ts).
    const sqlChallenges = sqlRegistry.islands.flatMap((island) => island.concepts.flatMap((concept) => (concept.challenge === null ? [] : [concept.challenge.id])));
    expect(registry.conceptsOf.size).toBe(registryData.objectives.length + sqlChallenges.length);
    for (const objective of registryData.objectives) {
      const codes = [...new Set([objective.ib.primary, ...objective.ib.secondary])];
      expect(registry.conceptsOf.get(objective.id)).toEqual(codes);
      for (const code of codes) expect(registry.objectivesOf.get(code)).toContain(objective.id);
    }
  });
});

describe("the save", () => {
  it("starts fresh in memory and never touches browser storage, even when a run commits", async () => {
    const local = countingStorage();
    const session = countingStorage();
    vi.stubGlobal("localStorage", local.storage);
    vi.stubGlobal("sessionStorage", session.storage);
    const kit = createFixtureKit({ delayMs: 0 });
    expect(kit.saveStore.getSnapshot()).toEqual({ save: expect.objectContaining({ schema: 3 }), oldSaveNotice: false, corrupt: null, conflict: false, writeFailed: false });
    expect((await runOnce(kit)).saveCommitted).toBe(true);
    expect(kit.saveStore.getSnapshot().save?.progress.objectives["first-sprout"]?.status).toBe("passed");
    expect([local.touches(), session.touches()]).toEqual([0, 0]);
  });

  it("is separate for each kit", async () => {
    const first = createFixtureKit({ delayMs: 0 });
    await runOnce(first);
    expect(createFixtureKit({ delayMs: 0 }).saveStore.getSnapshot().save?.progress.objectives).toEqual({});
  });
});

describe("the outcome pick", () => {
  it("starts at pass, as the session store does, and offers no step 8 outcome", () => {
    expect(createFixtureKit().getSnapshot()).toEqual({ outcome: "pass", lastReply: null, errors: [] });
    expect(FIXTURE_RUN_OUTCOMES).not.toContain("runner-busy");
    expect(FIXTURE_RUN_OUTCOMES).toHaveLength(9);
  });

  it("takes any FIXTURE outcome with one notice and a new snapshot; a repeat changes nothing", () => {
    const kit = createFixtureKit();
    const notices = vi.fn();
    kit.subscribe(notices);
    const before = kit.getSnapshot();
    kit.setOutcome("memory-limit");
    expect([kit.getSnapshot().outcome, kit.getSnapshot() !== before, notices.mock.calls.length]).toEqual(["memory-limit", true, 1]);
    const after = kit.getSnapshot();
    kit.setOutcome("memory-limit");
    expect([kit.getSnapshot(), notices.mock.calls.length]).toEqual([after, 1]);
  });

  it("refuses an outcome outside the list with a RangeError and keeps the pick", () => {
    const kit = createFixtureKit();
    expect(() => kit.setOutcome("runner-busy" as FixtureRunOutcome)).toThrow(RangeError);
    expect(kit.getSnapshot().outcome).toBe("pass");
  });

  it("steers the next run, whose labelled record lands in the snapshot", async () => {
    const kit = createFixtureKit({ delayMs: 0 });
    kit.setOutcome("fail");
    const done = await runOnce(kit);
    expect(done.response.verdict?.passed).toBe(false);
    expect(kit.getSnapshot().lastReply).toEqual({ objectiveId: "first-sprout", outcome: "fail", source: "real", label: expect.stringMatching(/^FIXTURE: /) });
  });

  it("an unsubscribed listener hears nothing more", () => {
    const kit = createFixtureKit();
    const notices = vi.fn();
    const unsubscribe = kit.subscribe(notices);
    unsubscribe();
    kit.setOutcome("fail");
    expect(notices).not.toHaveBeenCalled();
  });
});

describe("the error list", () => {
  it("collects the store's and the controller's onError reports, typed, and never writes to the console", async () => {
    const console_ = [vi.spyOn(console, "error"), vi.spyOn(console, "warn"), vi.spyOn(console, "log")];
    const kit = createFixtureKit({ delayMs: 0 });
    const notices = vi.fn();
    kit.subscribe(notices);
    kit.saveStore.subscribe(() => {
      throw new Error("store listener");
    });
    kit.controller.subscribe(() => {
      throw new Error("controller listener");
    });
    expect((await runOnce(kit)).saveCommitted).toBe(true);
    const errors = kit.getSnapshot().errors;
    expect(errors.map((error) => [error.source, error.message])).toEqual([
      ["run-controller", "controller listener"],
      ["save-store", "store listener"],
      ["run-controller", "controller listener"],
    ]);
    expect(errors.every((error) => error.error instanceof Error && Number.isFinite(error.at))).toBe(true);
    expect(notices).toHaveBeenCalled();
    expect(console_.map((spy) => spy.mock.calls.length)).toEqual([0, 0, 0]);
  });

  it(`keeps the newest ${MAX_KIT_ERRORS}, and clearErrors empties it`, async () => {
    const kit = createFixtureKit({ delayMs: 0 });
    kit.setOutcome("compile-error");
    let thrown = 0;
    kit.controller.subscribe(() => {
      thrown += 1;
      throw new Error(`listener ${thrown}`);
    });
    while (thrown < MAX_KIT_ERRORS + 2) await runOnce(kit);
    const errors = kit.getSnapshot().errors;
    expect(errors).toHaveLength(MAX_KIT_ERRORS);
    expect(errors[errors.length - 1].message).toBe(`listener ${thrown}`);
    kit.clearErrors();
    expect(kit.getSnapshot().errors).toEqual([]);
  });

  it("records a throwing kit listener instead of letting it break the pick", () => {
    const kit = createFixtureKit();
    kit.subscribe(() => {
      throw new Error("kit listener");
    });
    expect(() => kit.setOutcome("fail")).not.toThrow();
    expect(kit.getSnapshot().errors.map((error) => [error.source, error.message])).toEqual([["kit-listener", "kit listener"]]);
  });
});

describe("the player's help actions", () => {
  it("refuse a worked solution before it unlocks, or for an objective outside the catalog, and write nothing", () => {
    const kit = createFixtureKit();
    const before = kit.saveStore.getSnapshot().save;
    expect(kit.viewSolution("first-sprout")).toEqual({ ok: false, reason: "rejected", error: expect.objectContaining({ code: "rejected" }) });
    expect(kit.viewSolution("no-such-objective")).toEqual({ ok: false, reason: "rejected", error: expect.objectContaining({ code: "rejected" }) });
    expect(kit.dismissRecap("B2.1.1")).toEqual({ ok: true, changed: false });
    expect(kit.saveStore.getSnapshot().save).toBe(before);
  });
});

describe("getFixtureKit", () => {
  it("throws FixtureKitServerError where there is no window, such as a server render", () => {
    expect(() => getFixtureKit()).toThrow(FixtureKitServerError);
  });

  it("makes one kit on first use in the browser and returns it after", () => {
    vi.stubGlobal("window", {});
    const kit = getFixtureKit();
    expect(getFixtureKit()).toBe(kit);
    expect(kit.getSnapshot().outcome).toBe("pass");
  });
});
