// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import {
  SESSION_PHASES,
  endStageAutoplay,
  openChallenge,
  recordRun,
  resetSession,
  clearRun,
  selectEditorFiles,
  selectLastCall,
  selectLastRun,
  selectLastRunCall,
  selectRunPhase,
  selectStageReplay,
  selectSuggestedNext,
  setEditorFile,
  setSuggestedNext,
  useSessionStore,
  type RunPhase,
  type SessionPhase,
} from "@/lib/stores/session";
import { getObjective, objectivesFor } from "@/lib/ui/content";
import { buildSubmission } from "@/lib/ui/loop";
import { createFixtureKit, type FixtureKit, type FixtureRunOutcome } from "@/lib/ui/run/kit";
import type { RunDone, RunSubmissionV2 } from "@/lib/ui/runTypes";
import { kitDone } from "./lib/runFixtures";

const OBJECTIVE = "first-sprout";
/** A whole-file objective: its canned replies name the method they call (run.call). */
const WHOLE_FILE = "write-a-helper";
const FILE = "Strategy.java";

const state = () => useSessionStore.getState();
let kit: FixtureKit;

function ran(outcome: FixtureRunOutcome, submission: RunSubmissionV2 = buildSubmission(getObjective(OBJECTIVE))): Promise<RunDone> {
  return kitDone(kit, outcome, submission);
}

beforeEach(() => {
  resetSession();
  kit = createFixtureKit({ delayMs: 0 });
});

describe("session store: UI state only (progress lives in the save)", () => {
  it("starts with no editor files, no replay, no last run, no last calls and no stage suggestion, and holds nothing else", () => {
    expect(Object.keys(state()).sort()).toEqual(["editorFiles", "errorMessage", "lastCalls", "lastRun", "sessionPhase", "stageReplay", "suggestedNext"]);
    expect(selectLastCall(WHOLE_FILE)(state())).toBeNull();
    expect(selectEditorFiles(OBJECTIVE)(state())).toBeNull();
    expect(selectLastRun(state())).toBeNull();
    expect(selectLastRunCall(state())).toBeNull();
    expect(selectSuggestedNext(state())).toBeNull();
  });

  it("seeds the catalog starter on first open and keeps the learner's edits when they come back", () => {
    openChallenge(getObjective(OBJECTIVE));
    expect(selectEditorFiles(OBJECTIVE)(state())).toEqual(getObjective(OBJECTIVE).starter);
    setEditorFile(OBJECTIVE, FILE, "drone.moveEast();\n");
    openChallenge(getObjective("sweep-the-field"));
    openChallenge(getObjective(OBJECTIVE));
    expect(selectEditorFiles(OBJECTIVE)(state())?.[0].content).toBe("drone.moveEast();\n");
    expect(selectEditorFiles("sweep-the-field")(state())).toEqual(getObjective("sweep-the-field").starter);
  });

  it("refuses edits to an unopened objective, an unknown file or a read-only one, and unknown objectives", () => {
    expect(() => setEditorFile(OBJECTIVE, FILE, "")).toThrow(/not open/);
    openChallenge(getObjective(OBJECTIVE));
    expect(() => setEditorFile(OBJECTIVE, "Missing.java", "")).toThrow(RangeError);
    useSessionStore.setState({ editorFiles: { [OBJECTIVE]: [{ name: "Farm.java", content: "", readOnly: true }] } });
    expect(() => setEditorFile(OBJECTIVE, "Farm.java", "x")).toThrow(/read-only/);
  });

  it("recordRun keeps the reply for the stage and the results card, and leaves the save to the controller", async () => {
    openChallenge(getObjective(OBJECTIVE));
    const done = await ran("pass");
    expect(done.saveCommitted).toBe(true);
    const save = kit.saveStore.getSnapshot();
    const files = state().editorFiles;
    recordRun(done, "home-farm");
    expect(kit.saveStore.getSnapshot()).toBe(save);
    expect(selectLastRun(state())).toBe(done);
    expect(state().editorFiles).toBe(files);
  });

  it("gives the results card the latest reply's run.call: null for a strategy body, the method for a whole file", async () => {
    openChallenge(getObjective(OBJECTIVE));
    recordRun(await ran("pass"), "home-farm");
    expect(selectLastRunCall(state())).toBeNull();
    openChallenge(getObjective(WHOLE_FILE));
    const crashed = await ran("runtime-error", buildSubmission(getObjective(WHOLE_FILE)));
    recordRun(crashed, "home-farm");
    expect(selectLastRunCall(state())).toEqual(crashed.response.run?.call);
    expect(selectLastRunCall(state())?.method).toMatch(/^\w+$/);
  });

  it("keeps each challenge's latest visible call for the results board: a reply with none leaves it as it was", async () => {
    openChallenge(getObjective(WHOLE_FILE));
    const submission = buildSubmission(getObjective(WHOLE_FILE));
    const failed = await ran("fail", submission);
    recordRun(failed, "home-farm");
    expect(failed.response.run?.call).not.toBeNull();
    expect(selectLastCall(WHOLE_FILE)(state())).toEqual(failed.response.run?.call);
    recordRun(await ran("compile-error", submission), "home-farm");
    expect(selectLastRunCall(state())).toBeNull();
    expect(selectLastCall(WHOLE_FILE)(state())).toEqual(failed.response.run?.call);
    expect(selectLastCall(OBJECTIVE)(state())).toBeNull();
    clearRun();
    expect(selectLastCall(WHOLE_FILE)(state())).toEqual(failed.response.run?.call);
    resetSession();
    expect(selectLastCall(WHOLE_FILE)(state())).toBeNull();
  });

  it("holds the stage's copy of the save's suggested island, for [world]'s stage", () => {
    setSuggestedNext("market-town");
    expect(selectSuggestedNext(state())).toBe("market-town");
    resetSession();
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
    openChallenge(getObjective(OBJECTIVE));
    expect(selectStageReplay(state())).toEqual({ run: null, islandId: null, key: "none", autoplay: false });
    const passed = await ran("pass");
    recordRun(passed, "home-farm");
    const first = selectStageReplay(state());
    expect(first.run).toBe(passed.response.run);
    expect(first.autoplay).toBe(true);
    expect(selectStageReplay(state())).toBe(first);
    endStageAutoplay();
    expect(selectStageReplay(state())).toEqual({ ...first, autoplay: false });
    recordRun(await ran("gate-error"), "home-farm");
    const second = selectStageReplay(state());
    expect(second).toMatchObject({ run: null, autoplay: true });
    expect(second.key).not.toBe(first.key);
    const crashed = await ran("runtime-error");
    recordRun(crashed, "home-farm");
    expect(selectStageReplay(state()).run).toBe(crashed.response.run);
    expect(selectStageReplay(state()).key).not.toBe(second.key);
  });

  it("names the island of the objective each reply answers, so the stage replays it there only", async () => {
    openChallenge(getObjective(OBJECTIVE));
    recordRun(await ran("pass"), "home-farm");
    expect(selectStageReplay(state()).islandId).toBe("home-farm");
    const market = objectivesFor("market-town")[0];
    const submission: RunSubmissionV2 = {
      v: 2,
      mode: "run",
      objectiveId: market.id,
      wrapper: market.wrapper,
      files: market.starter.map(({ name, content }) => ({ name, content })),
      save: null,
    };
    recordRun(await ran("gate-error", submission), market.island);
    expect(selectStageReplay(state())).toMatchObject({ islandId: "market-town", run: null, autoplay: true });
  });
});
