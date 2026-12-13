// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { topBar } from "@/lib/client/saveReadouts";
import { getObjective } from "@/lib/ui/content";
import { kitChallengeOf } from "@/lib/ui/kit/challenge";
import { objectiveSignText } from "@/lib/ui/kit/objectiveText";
import type { NotYetNote, RunNote, RunNoteSource } from "@/lib/ui/kit/runNote";
import { buildKitViewModel, type KitViewModelInput } from "@/lib/ui/kit/viewModel";
import type { RunResponseV2, SaveError } from "@/lib/ui/runTypes";
import { doneWith, realDone, realResponse, runningWith, submissionFor } from "../lib/kitReplies";
import { freshSave, snapshotOf, withConcept, withObjective } from "../lib/runFixtures";

/** Island 2's catalog entry: the view model reads whichever island it is given, never Home Farm's text. */
const MARKET_TOWN = { id: "market-town", name: "Market Town", order: 2 } as const;
const HOME_FARM = { id: "home-farm", name: "Home Farm", order: 1 } as const;
const BAD_CHECKSUM: SaveError = { code: "bad-checksum", message: "the save's checksum does not match" };

/** Test doubles for backend's runNote: canned notes, so what is tested is the view model taking the note as given. */
const PASSED_NOTE: RunNote = { kind: "passed" };
const RAN_NOTE: RunNote = { kind: "ran" };
const CHECKS_NOTE: NotYetNote = { kind: "not-yet", reason: "checks-failed", line: "0 of 24 checks passed", file: null, codeLine: null };
const STRUCTURE_NOTE: NotYetNote = {
  kind: "not-yet",
  reason: "structure-check",
  line: "Line 1 breaks a rule of this challenge",
  file: "Strategy.java",
  codeLine: 1,
};
const BUSY_NOTE: NotYetNote = {
  kind: "not-yet",
  reason: "too-many-runs",
  line: "Too many runs in a short time. Wait a moment and run again.",
  file: null,
  codeLine: null,
};

function noteOf(note: RunNote): RunNoteSource {
  return vi.fn<RunNoteSource>(() => note);
}

function input(patch: Partial<KitViewModelInput> = {}): KitViewModelInput {
  return {
    island: HOME_FARM,
    objective: kitChallengeOf({ ...getObjective("harvest-til-done"), visibleCall: null }),
    controller: { phase: "idle" },
    sessionPhase: "editing",
    save: snapshotOf(freshSave()),
    runPhase: null,
    cropsThisRun: null,
    playback: null,
    note: noteOf(PASSED_NOTE),
    ...patch,
  };
}

function withStdout(base: RunResponseV2, stdout: string, stdoutTruncated: boolean): RunResponseV2 {
  if (base.run === null) throw new Error("this real reply has a run");
  return { ...base, run: { ...base.run, stdout, stdoutTruncated } };
}

describe("buildKitViewModel: what the screen shows", () => {
  it("names the island it is given and the objective: its title, its sign text and its first hint", () => {
    const objective = getObjective("harvest-til-done");
    const model = buildKitViewModel(input());
    expect(model.island).toEqual(HOME_FARM);
    expect(model.objective).toEqual({
      id: "harvest-til-done",
      title: objective.title,
      sign: objectiveSignText(objective),
      hint: objective.hints[0],
    });
    expect(buildKitViewModel(input({ island: MARKET_TOWN, objective: null })).island).toEqual(MARKET_TOWN);
  });

  it("signs the objective with content's goal once content carries one", () => {
    const objective = { ...kitChallengeOf({ ...getObjective("harvest-til-done"), visibleCall: null }), goal: "Harvest the whole run" };
    expect(buildKitViewModel(input({ objective })).objective?.sign).toBe("Harvest the whole run");
  });

  it("takes the level, its XP and the coins from the save (topBar), and never invents lifetime crops", () => {
    const bar = topBar(freshSave());
    const model = buildKitViewModel(input());
    expect(model.level).toEqual(bar === null ? null : { level: bar.level, xp: bar.into, xpForNext: bar.needed });
    expect(model.coins).toBe(bar?.coins);
    expect(model.lifetimeCrops).toBeNull();
  });

  it("takes crops this run from the replay, and none before a run", () => {
    expect(buildKitViewModel(input()).cropsThisRun).toBeNull();
    expect(buildKitViewModel(input({ cropsThisRun: 4 })).cropsThisRun).toBe(4);
  });

  it("has no objective and no Run on a free plot", () => {
    const model = buildKitViewModel(input({ objective: null }));
    expect(model.objective).toBeNull();
    expect(model.runBlock).toBe("no-objective");
  });

  it("exposes the save's help counters for the help ladder, and draws nothing from them", () => {
    expect(buildKitViewModel(input()).help).toEqual({ failStreak: 0, failedRuns: 0 });
    const primary = getObjective("harvest-til-done").ib.primary;
    const save = withConcept(withObjective(freshSave(), "harvest-til-done", { failedRuns: 4 }), primary, { failStreak: 2 });
    expect(buildKitViewModel(input({ save: snapshotOf(save) })).help).toEqual({ failStreak: 2, failedRuns: 4 });
    expect(buildKitViewModel(input({ save: null })).help).toBeNull();
    expect(buildKitViewModel(input({ objective: null })).help).toBeNull();
  });
});

describe("buildKitViewModel: the run", () => {
  it("is ready before any run, with no results, diagnostics, mark or printout", () => {
    const model = buildKitViewModel(input());
    expect(model.run).toEqual({ kind: "ready" });
    expect(model.runBlock).toBeNull();
    expect(model.results).toBeNull();
    expect(model.diagnostics).toEqual([]);
    expect(model.markedLine).toBeNull();
    expect(model.printout).toBeNull();
  });

  it("waits while the reply is out: running, no phase word yet, no progress", () => {
    const model = buildKitViewModel(input({ controller: runningWith(submissionFor("harvest-til-done")), sessionPhase: "submitting" }));
    expect(model.run).toEqual({ kind: "running", stage: "waiting", phase: null, progress: null });
    expect(model.runBlock).toBe("busy");
  });

  it("replays with the stage's phase word and the replay's progress, and reads no note yet", () => {
    const note = noteOf(PASSED_NOTE);
    const model = buildKitViewModel(
      input({
        controller: realDone("harvestReference"),
        sessionPhase: "playing",
        runPhase: "Harvesting",
        playback: { frameIndex: 9, frameCount: 20 },
        note,
      }),
    );
    expect(model.run).toEqual({ kind: "running", stage: "replay", phase: "Harvesting", progress: 0.5 });
    expect(model.results).toBeNull();
    expect(model.printout).toBeNull();
    expect(model.runBlock).toBe("busy");
    expect(note).not.toHaveBeenCalled();
  });

  it("measures progress from 0 before the first frame to 1 on the last, and has none without a replay", () => {
    const at = (playback: KitViewModelInput["playback"]): unknown =>
      buildKitViewModel(input({ controller: realDone("harvestReference"), sessionPhase: "playing", playback })).run;
    expect(at({ frameIndex: -1, frameCount: 20 })).toMatchObject({ progress: 0 });
    expect(at({ frameIndex: 19, frameCount: 20 })).toMatchObject({ progress: 1 });
    expect(at(null)).toMatchObject({ progress: null });
    expect(at({ frameIndex: -1, frameCount: 0 })).toMatchObject({ progress: null });
  });

  it("shows a pass, as the note says, with its results once the replay has ended", () => {
    const done = realDone("harvestReference");
    const note = noteOf(PASSED_NOTE);
    const model = buildKitViewModel(input({ controller: done, sessionPhase: "result", note }));
    expect(note).toHaveBeenCalledWith(done.response);
    expect(model.run).toEqual({ kind: "passed" });
    expect(model.results?.rows[0]).toEqual({ kind: "hidden-tests", passed: 24, total: 24 });
    expect(model.runBlock).toBeNull();
  });

  it("takes a run that did not pass as the note gives it: Run ready again and no stamped sheet (a pass only)", () => {
    const model = buildKitViewModel(input({ controller: realDone("harvestStarter"), sessionPhase: "result", note: noteOf(CHECKS_NOTE) }));
    expect(model.run).toEqual(CHECKS_NOTE);
    expect(model.runBlock).toBeNull();
    expect(model.results).toBeNull();
  });

  it("shows no outcome after a run with no verdict: the note says it ran", () => {
    const model = buildKitViewModel(input({ controller: realDone("harvestStarter"), sessionPhase: "result", note: noteOf(RAN_NOTE) }));
    expect(model.run).toEqual({ kind: "ran" });
    expect(model.results).toBeNull();
    expect(model.runBlock).toBeNull();
  });

  it("takes the note for a server failure, which the loop ends in its error phase", () => {
    const busy: RunResponseV2 = { ...realResponse("sweepStarter"), status: "runner_busy", diagnostics: [] };
    const done = doneWith(busy, submissionFor("sweep-the-field"));
    const model = buildKitViewModel(input({ controller: done, sessionPhase: "error", note: noteOf(BUSY_NOTE) }));
    expect(model.run).toEqual(BUSY_NOTE);
    expect(model.runBlock).toBeNull();
  });

  it("is ready again when the player stopped the replay", () => {
    const model = buildKitViewModel(input({ controller: realDone("harvestReference"), sessionPhase: "editing" }));
    expect(model.run).toEqual({ kind: "ready" });
    expect(model.results).toBeNull();
  });

  it("hands the reply's diagnostics to the editor, and clears them while the next run is out", () => {
    const refused = buildKitViewModel(input({ controller: realDone("sweepStarter"), sessionPhase: "result", note: noteOf(STRUCTURE_NOTE) }));
    expect(refused.diagnostics).toHaveLength(1);
    const next = buildKitViewModel(input({ controller: runningWith(submissionFor("sweep-the-field")), sessionPhase: "submitting" }));
    expect(next.diagnostics).toEqual([]);
  });

  it("marks the line where the note places it, and no line when the note has no place", () => {
    const refused = buildKitViewModel(input({ controller: realDone("sweepStarter"), sessionPhase: "result", note: noteOf(STRUCTURE_NOTE) }));
    expect(refused.markedLine).toEqual({ file: "Strategy.java", line: 1 });
    const failed = buildKitViewModel(input({ controller: realDone("harvestStarter"), sessionPhase: "result", note: noteOf(CHECKS_NOTE) }));
    expect(failed.markedLine).toBeNull();
  });

  it("hands the printout strip what the run printed and its detail, once the run has settled", () => {
    const printed = withStdout(realResponse("harvestStarter"), "row 0\n", false);
    const done = doneWith(printed, submissionFor("harvest-til-done"));
    const settled = buildKitViewModel(input({ controller: done, sessionPhase: "result", note: noteOf(CHECKS_NOTE) }));
    const detail = { kind: "check", message: printed.verdict?.checks.find((check) => !check.passed)?.message };
    expect(settled.printout).toEqual({ text: "row 0\n", truncated: false, detail });
    expect(buildKitViewModel(input({ controller: done, sessionPhase: "playing" })).printout).toBeNull();
    const silent = buildKitViewModel(input({ controller: realDone("harvestStarter"), sessionPhase: "result", note: noteOf(CHECKS_NOTE) }));
    expect(silent.printout).toEqual({ text: "", truncated: false, detail });
  });

  it("has no printout strip after a run that printed nothing and has no detail", () => {
    expect(buildKitViewModel(input({ controller: realDone("harvestReference"), sessionPhase: "result" })).printout).toBeNull();
  });
});

describe("buildKitViewModel: when Run is blocked", () => {
  it("waits for the save to be read", () => {
    expect(buildKitViewModel(input({ save: null })).runBlock).toBe("save-reading");
  });

  it("stays blocked while the stored save would not load", () => {
    const blocked = snapshotOf(null, { corrupt: { error: BAD_CHECKSUM, backupKey: null } });
    expect(buildKitViewModel(input({ save: blocked })).runBlock).toBe("save-blocked");
  });
});
