// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import type { ConceptProgress } from "@/fixtures/engine/first-pass/types";
import type { RunDone, RunSubmissionV2 } from "@/lib/ui/runTypes";
import {
  SESSION_PHASES,
  endStageAutoplay,
  openChallenge,
  recordRun,
  resetSession,
  selectEditorFiles,
  selectFixtureOutcome,
  selectIslandProgress,
  selectPersonalBest,
  selectProgressView,
  selectRunPhase,
  selectStageReplay,
  selectSuggestedNext,
  setEditorFile,
  setFixtureOutcome,
  sourceFiles,
  useSessionStore,
  type RunPhase,
  type SessionPhase,
} from "@/lib/stores/session";
import { getObjective, objectivesFor } from "@/lib/ui/content";
import { buildSubmission } from "@/lib/ui/loop";
import { getProgress } from "@/lib/ui/progress";
import { codeHash } from "@/lib/ui/run/fixtureProgress";
import type { FixtureOutcome } from "@/lib/ui/run/fixtureReplies";
import { fixtureDone } from "./lib/runFixtures";

const OBJECTIVE = "first-sprout";
const FILE = "Strategy.java";
/** Ticks of backend's real first-sprout pass (handoff 3, af7c0d1) and of the long pass (5-frames-truncated). */
const PASS_TICKS = 9;
const LONG_PASS_TICKS = 2885;
const FASTER_TICKS = 5;

const state = () => useSessionStore.getState();
const homeFarm = () => selectIslandProgress("home-farm")(state());
/** B2.3.1 Sequence, the concept first-sprout teaches. */
function sequence(): ConceptProgress {
  const concept = homeFarm().concepts.find((candidate) => candidate.code === "B2.3.1");
  if (concept === undefined) throw new Error("Home Farm has no B2.3.1");
  return concept;
}

async function ran(outcome: FixtureOutcome, objectiveId = OBJECTIVE): Promise<RunDone> {
  return fixtureDone(outcome, buildSubmission(objectiveId));
}

function withTicks(done: RunDone, ticks: number): RunDone {
  const run = done.response.run;
  if (run === null) throw new Error("this reply has no run");
  return { ...done, response: { ...done.response, run: { ...run, ticks } } };
}

beforeEach(() => {
  resetSession();
});

describe("session store: what the loop keeps for this visit", () => {
  it("starts from the progress fixture, the pass outcome, no editor files and no bests", () => {
    expect(selectProgressView(state())).toBe(getProgress());
    expect(selectFixtureOutcome(state())).toBe("pass");
    expect(selectEditorFiles(OBJECTIVE)(state())).toBeNull();
    expect(selectPersonalBest(OBJECTIVE)(state())).toBeNull();
  });

  it("seeds the catalog starter on first open, with its codeHash as the previous run", async () => {
    const objective = getObjective(OBJECTIVE);
    await openChallenge(OBJECTIVE);
    expect(selectEditorFiles(OBJECTIVE)(state())).toEqual(objective.starter);
    const starterHash = await codeHash(objective.wrapper, sourceFiles(objective.starter));
    expect(state().progress.ledger.objectives[OBJECTIVE]?.lastCodeHash).toBe(starterHash);
  });

  it("keeps the learner's edits when they leave and come back", async () => {
    await openChallenge(OBJECTIVE);
    setEditorFile(OBJECTIVE, FILE, "drone.moveEast();\n");
    await openChallenge("sweep-the-field");
    await openChallenge(OBJECTIVE);
    expect(selectEditorFiles(OBJECTIVE)(state())?.[0].content).toBe("drone.moveEast();\n");
    expect(selectEditorFiles("sweep-the-field")(state())).toEqual(getObjective("sweep-the-field").starter);
  });

  it("refuses edits to an unopened objective, an unknown file or a read-only one", async () => {
    expect(() => setEditorFile(OBJECTIVE, FILE, "")).toThrow(/not open/);
    await openChallenge(OBJECTIVE);
    expect(() => setEditorFile(OBJECTIVE, "Missing.java", "")).toThrow(RangeError);
    useSessionStore.setState({ editorFiles: { [OBJECTIVE]: [{ name: "Farm.java", content: "", readOnly: true }] } });
    expect(() => setEditorFile(OBJECTIVE, "Farm.java", "x")).toThrow(/read-only/);
    await expect(openChallenge("not-an-objective")).rejects.toThrow(RangeError);
  });

  it("a pass raises the island's done count and sets the best, which only a faster pass lowers", async () => {
    await openChallenge(OBJECTIVE);
    expect(homeFarm().conceptsDone).toBe(0);
    recordRun(await ran("pass"), "hash-pass");
    expect(homeFarm().conceptsDone).toBe(1);
    expect(sequence().challenges).toEqual([expect.objectContaining({ objectiveId: OBJECTIVE, status: "passed" })]);
    expect(selectPersonalBest(OBJECTIVE)(state())).toBe(PASS_TICKS);
    const long = await ran("frames-truncated");
    expect(long.response.run?.ticks).toBe(LONG_PASS_TICKS);
    recordRun(long, "hash-long");
    expect(selectPersonalBest(OBJECTIVE)(state())).toBe(PASS_TICKS);
    recordRun(withTicks(await ran("pass"), FASTER_TICKS), "hash-faster");
    expect(selectPersonalBest(OBJECTIVE)(state())).toBe(FASTER_TICKS);
  });

  it("a failed ok reply marks the challenge tried and sets no best", async () => {
    await openChallenge(OBJECTIVE);
    const failed = await ran("fail");
    expect(failed.saveCommitted).toBe(true);
    recordRun(failed, "hash-fail");
    expect(sequence().challenges).toEqual([expect.objectContaining({ objectiveId: OBJECTIVE, status: "tried" })]);
    expect(homeFarm().conceptsDone).toBe(0);
    expect(selectPersonalBest(OBJECTIVE)(state())).toBeNull();
  });

  it.each<FixtureOutcome>(["runtime-error", "time-limit", "gate-error", "runner-busy", "infra-error"])(
    "a %s reply commits nothing: progress and bests stay as they were",
    async (outcome) => {
      await openChallenge(OBJECTIVE);
      const before = state();
      const done = await ran(outcome);
      expect(done.saveCommitted).toBe(false);
      recordRun(done, "hash-other");
      expect(state().progress).toBe(before.progress);
      expect(state().personalBests).toBe(before.personalBests);
    },
  );

  it("reads the suggested next island from the progress view", () => {
    expect(selectSuggestedNext(state())).toBe("home-farm");
    const { progress } = state();
    useSessionStore.setState({ progress: { ...progress, progress: { ...progress.progress, suggestedNext: null } } });
    expect(selectSuggestedNext(state())).toBeNull();
  });

  it("maps the session phase to the stage's run phase", () => {
    const expected: Readonly<Record<SessionPhase, RunPhase>> = {
      editing: "idle",
      submitting: "waiting",
      playing: "replay",
      result: "idle",
      error: "idle",
    };
    for (const phase of SESSION_PHASES) {
      useSessionStore.setState({ sessionPhase: phase });
      expect(selectRunPhase(state())).toBe(expected[phase]);
    }
  });

  it("keeps the latest reply's replay for the stage: a new key per reply, fresh until it ends", async () => {
    await openChallenge(OBJECTIVE);
    expect(selectStageReplay(state())).toEqual({ run: null, islandId: null, key: "none", autoplay: false });
    const passed = await ran("pass");
    recordRun(passed, "hash-pass");
    const first = selectStageReplay(state());
    expect(first.run).toBe(passed.response.run);
    expect(first.autoplay).toBe(true);
    expect(selectStageReplay(state())).toBe(first);
    endStageAutoplay();
    expect(selectStageReplay(state())).toEqual({ ...first, autoplay: false });
    recordRun(await ran("gate-error"), "hash-gate");
    const second = selectStageReplay(state());
    expect(second).toMatchObject({ run: null, autoplay: true });
    expect(second.key).not.toBe(first.key);
    const crashed = await ran("runtime-error");
    recordRun(crashed, "hash-crash");
    expect(selectStageReplay(state()).run).toBe(crashed.response.run);
    expect(selectStageReplay(state()).key).not.toBe(second.key);
  });

  it("names the island of the objective each reply answers, so the stage replays it there only", async () => {
    await openChallenge(OBJECTIVE);
    recordRun(await ran("pass"), "hash-home");
    expect(selectStageReplay(state()).islandId).toBe("home-farm");
    // A refused run on Market Town: no save, so the challenge need not be open there.
    const market = objectivesFor("market-town")[0];
    const submission: RunSubmissionV2 = {
      v: 2,
      mode: "run",
      objectiveId: market.id,
      wrapper: market.wrapper,
      files: market.starter.map(({ name, content }) => ({ name, content })),
      save: null,
    };
    recordRun(await fixtureDone("gate-error", submission), "hash-market");
    expect(selectStageReplay(state())).toMatchObject({ islandId: "market-town", run: null, autoplay: true });
  });

  it("takes only fixture outcomes for the run bar's FIXTURE control", () => {
    setFixtureOutcome("frames-truncated");
    expect(selectFixtureOutcome(state())).toBe("frames-truncated");
    expect(() => setFixtureOutcome("crash" as FixtureOutcome)).toThrow(RangeError);
    expect(selectFixtureOutcome(state())).toBe("frames-truncated");
  });
});
