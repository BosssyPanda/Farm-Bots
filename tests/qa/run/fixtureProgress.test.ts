// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { ConceptProgress, IbCode, IslandId, ProgressView } from "@/fixtures/engine/first-pass/types";
import {
  EMPTY_FIXTURE_LEDGER,
  applyRun,
  codeHash,
  markLessonSeen,
  setCurrentIsland,
  type FixtureProgressState,
} from "@/lib/ui/run/fixtureProgress";
import type { RunDone, RunResponseV2, RunStatus, RunSubmissionV2, Verdict } from "@/lib/ui/runTypes";

/**
 * lib/ui/run/fixtureProgress.ts: the labelled stand-in for backend's progress reducer
 * (AGENTS.md 5.6, simplified). A small hand-made view: Home Farm with B2.3.1 (first-sprout listed)
 * and B2.3.3 (no challenge listed yet), and Market Town with B2.4.2.
 */

const VIEW: ProgressView = {
  currentIsland: "home-farm",
  suggestedNext: "home-farm",
  islands: [
    {
      id: "home-farm",
      locked: false,
      conceptsDone: 0,
      conceptsTotal: 2,
      concepts: [
        {
          code: "B2.3.1",
          lessonSeen: false,
          challenges: [{ objectiveId: "first-sprout", status: "new", bestCases: null }],
          credits: 0,
          recapDue: false,
        },
        { code: "B2.3.3", lessonSeen: false, challenges: [], credits: 0, recapDue: false },
      ],
    },
    {
      id: "market-town",
      locked: false,
      conceptsDone: 0,
      conceptsTotal: 1,
      concepts: [
        {
          code: "B2.4.2",
          lessonSeen: false,
          challenges: [{ objectiveId: "find-the-crop", status: "new", bestCases: null }],
          credits: 0,
          recapDue: false,
        },
      ],
    },
  ],
};
const START: FixtureProgressState = { progress: VIEW, ledger: EMPTY_FIXTURE_LEDGER };
const TOTAL_CASES = 20;

function verdict(passedCases: number): Verdict {
  const passed = passedCases === TOTAL_CASES;
  return {
    passed,
    checks: passed
      ? [{ id: "completes", passed: true, message: null }]
      : [{ id: "targets-planted", passed: false, message: "Missing wheat." }],
    seed: 1,
    codeHash: "not-read-by-the-fixture",
    ops: { compares: 0, swaps: 0, probes: 0 },
    cases: { passed: passedCases, total: TOTAL_CASES },
  };
}

function done(objectiveId: string, passedCases: number | null, status: RunStatus = "ok", replyId = objectiveId): RunDone {
  const response: RunResponseV2 = {
    v: 2,
    runId: "fixture-1",
    objectiveId: replyId,
    status,
    diagnostics: [],
    run: null,
    verdict: passedCases === null ? null : verdict(passedCases),
    meta: { engineHash: "test", elapsedMs: 0, frameBytes: 0 },
  };
  const submission: RunSubmissionV2 = {
    v: 2,
    mode: "run",
    objectiveId,
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }],
    save: null,
  };
  return { phase: "done", submission, response, saveCommitted: status === "ok" && replyId === objectiveId };
}

const pass = (objectiveId: string): RunDone => done(objectiveId, TOTAL_CASES);
const fail = (objectiveId: string, passedCases = 0): RunDone => done(objectiveId, passedCases);
const apply = (state: FixtureProgressState, run: RunDone, conceptCode: IbCode, hash: string): FixtureProgressState =>
  applyRun(state, run, { conceptCode, codeHash: hash });

function concept(state: FixtureProgressState, code: IbCode): ConceptProgress {
  const found = state.progress.islands.flatMap((island) => island.concepts).find((c) => c.code === code);
  if (found === undefined) throw new Error(`no concept ${code}`);
  return found;
}
const challenge = (state: FixtureProgressState, code: IbCode, objectiveId: string) =>
  concept(state, code).challenges.find((c) => c.objectiveId === objectiveId);
const conceptsDone = (state: FixtureProgressState, id: IslandId) =>
  state.progress.islands.find((island) => island.id === id)?.conceptsDone;

describe("applyRun", () => {
  it("returns the same state when the reply did not commit (C15)", () => {
    expect(apply(START, done("first-sprout", TOTAL_CASES, "time_limit"), "B2.3.1", "h1")).toBe(START);
    expect(apply(START, done("first-sprout", null, "runtime_error"), "B2.3.1", "h1")).toBe(START);
    expect(apply(START, done("first-sprout", TOTAL_CASES, "ok", "sweep-the-field"), "B2.3.1", "h1")).toBe(START);
  });

  it("marks a pass: passed, best cases, a credit, and the counts", () => {
    const next = apply(START, pass("first-sprout"), "B2.3.1", "h1");
    expect(challenge(next, "B2.3.1", "first-sprout")).toEqual({
      objectiveId: "first-sprout",
      status: "passed",
      bestCases: { passed: 20, total: 20 },
    });
    expect(concept(next, "B2.3.1")).toMatchObject({ credits: 1, recapDue: false });
    expect(conceptsDone(next, "home-farm")).toBe(1);
    expect(next.progress.suggestedNext).toBe("home-farm");
    expect(next.ledger.objectives["first-sprout"]).toEqual({ lastCodeHash: "h1", passCodeHashes: ["h1"] });
  });

  it("gives a credit only for a new codeHash, up to 3", () => {
    const hashes = ["h1", "h1", "h2", "h3", "h4"];
    const credits = hashes.reduce<{ state: FixtureProgressState; seen: number[] }>(
      ({ state, seen }, hash) => {
        const next = apply(state, pass("first-sprout"), "B2.3.1", hash);
        return { state: next, seen: [...seen, concept(next, "B2.3.1").credits] };
      },
      { state: START, seen: [] },
    );
    expect(credits.seen).toEqual([1, 1, 2, 3, 3]);
  });

  it("counts failed runs only when the code changed, and offers the recap at 3", () => {
    const first = apply(START, fail("first-sprout", 13), "B2.3.1", "h1");
    expect(challenge(first, "B2.3.1", "first-sprout")).toEqual({
      objectiveId: "first-sprout",
      status: "tried",
      bestCases: { passed: 13, total: 20 },
    });
    expect(first.ledger.failStreak["B2.3.1"]).toBe(1);
    const same = apply(first, fail("first-sprout"), "B2.3.1", "h1");
    expect(same.ledger.failStreak["B2.3.1"]).toBe(1);
    const second = apply(same, fail("first-sprout"), "B2.3.1", "h2");
    expect(concept(second, "B2.3.1").recapDue).toBe(false);
    const third = apply(second, fail("first-sprout"), "B2.3.1", "h3");
    expect(third.ledger.failStreak["B2.3.1"]).toBe(3);
    expect(concept(third, "B2.3.1").recapDue).toBe(true);
    const passed = apply(third, pass("first-sprout"), "B2.3.1", "h4");
    expect(passed.ledger.failStreak["B2.3.1"]).toBe(0);
    expect(concept(passed, "B2.3.1").recapDue).toBe(false);
  });

  it("keeps the best cases by passed count, and a passed challenge stays passed", () => {
    const steps: ReadonlyArray<[RunDone, string]> = [
      [fail("first-sprout", 13), "h1"],
      [fail("first-sprout", 10), "h2"],
      [fail("first-sprout", 15), "h3"],
      [pass("first-sprout"), "h4"],
      [fail("first-sprout", 5), "h5"],
    ];
    const best = steps.reduce<{ state: FixtureProgressState; seen: Array<number | undefined> }>(
      ({ state, seen }, [run, hash]) => {
        const next = apply(state, run, "B2.3.1", hash);
        return { state: next, seen: [...seen, challenge(next, "B2.3.1", "first-sprout")?.bestCases?.passed] };
      },
      { state: START, seen: [] },
    );
    expect(best.seen).toEqual([13, 13, 15, 20, 20]);
    expect(challenge(best.state, "B2.3.1", "first-sprout")?.status).toBe("passed");
  });

  it("adds a challenge the view does not list yet, and moves suggestedNext along unlock order", () => {
    const farm = apply(apply(START, pass("first-sprout"), "B2.3.1", "h1"), pass("harvest-til-done"), "B2.3.3", "h2");
    expect(concept(farm, "B2.3.3").challenges).toEqual([
      { objectiveId: "harvest-til-done", status: "passed", bestCases: { passed: 20, total: 20 } },
    ]);
    expect(conceptsDone(farm, "home-farm")).toBe(2);
    expect(farm.progress.suggestedNext).toBe("market-town");
    const all = apply(farm, pass("find-the-crop"), "B2.4.2", "h3");
    expect(all.progress.suggestedNext).toBeNull();
  });

  it("throws for a concept the view does not hold", () => {
    expect(() => apply(START, pass("first-sprout"), "Z9.9.9", "h1")).toThrow(/Z9\.9\.9/);
  });

  it("never changes its input and reuses untouched islands", () => {
    const before = structuredClone(START);
    const next = apply(START, pass("first-sprout"), "B2.3.1", "h1");
    expect(START).toEqual(before);
    expect(next.progress.islands[1]).toBe(START.progress.islands[1]);
  });
});

describe("markLessonSeen and setCurrentIsland", () => {
  it("mark the lesson seen once, and return the same state when nothing changes", () => {
    const seen = markLessonSeen(START, "B2.3.3");
    expect(concept(seen, "B2.3.3").lessonSeen).toBe(true);
    expect(concept(START, "B2.3.3").lessonSeen).toBe(false);
    expect(markLessonSeen(seen, "B2.3.3")).toBe(seen);
    expect(() => markLessonSeen(START, "Z9.9.9")).toThrow(/Z9\.9\.9/);
  });

  it("move the current island, refusing one the view does not hold", () => {
    expect(setCurrentIsland(START, "market-town").progress.currentIsland).toBe("market-town");
    expect(setCurrentIsland(START, "home-farm")).toBe(START);
    expect(() => setCurrentIsland(START, "observatory")).toThrow(/observatory/);
  });
});

describe("codeHash", () => {
  const files = [
    { name: "Strategy.java", content: "drone.plant(Crop.WHEAT);\n" },
    { name: "Helper.java", content: "class Helper {}" },
  ];

  it("is the first 16 hex characters of SHA-256 over each piece followed by a NUL byte", async () => {
    const expected = createHash("sha256")
      .update("none\0Strategy.java\0drone.plant(Crop.WHEAT);\n\0Helper.java\0class Helper {}\0")
      .digest("hex")
      .slice(0, 16);
    await expect(codeHash("none", files)).resolves.toBe(expected);
    await expect(codeHash("none", files)).resolves.toMatch(/^[0-9a-f]{16}$/);
  });

  it("changes with the wrapper, the file order and where a name ends", async () => {
    const base = await codeHash("none", files);
    await expect(codeHash("strategy-body", files)).resolves.not.toBe(base);
    await expect(codeHash("none", [...files].reverse())).resolves.not.toBe(base);
    const shifted = await codeHash("none", [{ name: "Ab.java", content: "c" }]);
    await expect(codeHash("none", [{ name: "Ab.jav", content: "ac" }])).resolves.not.toBe(shifted);
  });
});
