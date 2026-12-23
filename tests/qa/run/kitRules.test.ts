// @vitest-environment node
import { describe, expect, it } from "vitest";
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import { createRunController, type RunTransport } from "@/lib/client/runController";
import { createSaveStore } from "@/lib/client/saveStore";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { createMemoryStore } from "@/lib/save/storage";
import { RECAP_STREAK, SOLUTION_UNLOCK_FAILS } from "@/lib/save/types";
import { catalogData } from "@/lib/ui/catalog";
import { cannedServerReply } from "@/lib/ui/run/fixtureReplies";
import { createFixtureTransport } from "@/lib/ui/run/fixtureTransport";
import { createFixtureKit, type FixtureKit, type FixtureRunOutcome, type TimerHandle } from "@/lib/ui/run/kit";
import { INFRA_ERROR_MESSAGE } from "@/lib/ui/run/strings";
import { INFRA_NETWORK, INFRA_REPLY, type RunController, type RunDone, type RunSubmissionV2, type Save } from "@/lib/ui/runTypes";

/**
 * Backend's counting rules (handoff 4 README, "What a reply does to the save"), end to end: the real
 * RunController and save store over the FIXTURE transport and a memory store, as lib/ui/run/kit.ts wires
 * them. Each run asserts saveCommitted and the save itself.
 */

const OBJECTIVES = catalogData().objectives;
const REGISTRY = catalogRegistry;
const FIRST_SPROUT = "first-sprout";
const START_MS = 1_000_000;
const CRASHES = [
  ["runtime-error", "runtime_error"],
  ["time-limit", "time_limit"],
  ["memory-limit", "memory_limit"],
] as const;

/** A kit whose replies come at once and whose clock ticks one millisecond per reading. */
function freshKit(): FixtureKit {
  let tick = START_MS;
  return createFixtureKit({
    delayMs: 0,
    now: () => {
      tick += 1;
      return tick;
    },
  });
}

/** `code` as the objective's wrapper sends it: a strategy body, or a whole Strategy class. */
function submissionFor(objectiveId: string, code: string): RunSubmissionV2 {
  const whole = OBJECTIVES.get(objectiveId)?.wrapper === "none";
  const content = whole ? `public class Strategy {\n${code}\n}\n` : code;
  return { v: 2, mode: "run", objectiveId, wrapper: whole ? "none" : "strategy-body", files: [{ name: "Strategy.java", content }], save: null };
}

async function runVia(controller: RunController, submission: RunSubmissionV2): Promise<RunDone> {
  const submitted = controller.submit(submission);
  if (!submitted.accepted) throw new Error(`the controller refused the run: ${submitted.reason}`);
  const end = await submitted.ended;
  if (end.kind !== "done") throw new Error("the run was aborted");
  return end.state;
}

function run(kit: FixtureKit, objectiveId: string, outcome: FixtureRunOutcome, code: string): Promise<RunDone> {
  kit.setOutcome(outcome);
  return runVia(kit.controller, submissionFor(objectiveId, code));
}

function saveOf(kit: FixtureKit): Save {
  const { save } = kit.saveStore.getSnapshot();
  if (save === null) throw new Error("the kit has no save");
  return save;
}

function conceptsOf(objectiveId: string): ReadonlyArray<string> {
  const concepts = REGISTRY.conceptsOf.get(objectiveId);
  if (concepts === undefined || concepts.length === 0) throw new Error(`${objectiveId} has no concepts`);
  return concepts;
}

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Every leaf path ("a/b/c") whose value differs; arrays compare whole. */
function changedPaths(before: unknown, after: unknown, at = ""): string[] {
  if (isRecord(before) && isRecord(after)) {
    const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
    return keys.flatMap((key) => changedPaths(before[key], after[key], at === "" ? key : `${at}/${key}`));
  }
  return JSON.stringify(before) === JSON.stringify(after) ? [] : [at];
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function controllerOver(transport: RunTransport) {
  const errors: unknown[] = [];
  const saveStore = createSaveStore({ kv: createMemoryStore(), now: () => START_MS, registry: REGISTRY, onError: (error) => errors.push(error) });
  const controller = createRunController({
    fetch: transport,
    clock: () => 0,
    now: () => START_MS,
    offsetMinutes: () => 0,
    saveStore,
    registry: REGISTRY,
    onError: (error) => errors.push(error),
  });
  return { controller, saveStore, errors };
}

describe("a pass", () => {
  it("credits: status passed, one credited pass, a credit on each concept, the code saved", async () => {
    const kit = freshKit();
    const done = await run(kit, FIRST_SPROUT, "pass", "drone.plant(Crop.WHEAT);");
    expect(done.saveCommitted).toBe(true);
    const save = saveOf(kit);
    expect(save.progress.objectives[FIRST_SPROUT]).toEqual({
      status: "passed",
      passes: [{ at: expect.any(Number), codeHash: firstSproutReference.verdict.codeHash, seed: firstSproutReference.verdict.seed, assisted: false, credited: true }],
      failedRuns: 0,
      notRightRuns: 0,
      lastRunHash: expect.stringMatching(/^[0-9a-f]{16}$/),
      solutionUnlocked: false,
      assistNext: false,
    });
    for (const concept of conceptsOf(FIRST_SPROUT)) {
      expect(save.progress.concepts[concept]).toEqual({ credits: 1, failStreak: 0, recapDue: false, mastered: false });
    }
    expect(save.code[FIRST_SPROUT]).toEqual({ wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] });
  });
});

describe("a failing ok reply", () => {
  it("counts on changed code; the same code again commits nothing and keeps the same save object", async () => {
    const kit = freshKit();
    expect((await run(kit, FIRST_SPROUT, "fail", "A")).saveCommitted).toBe(true);
    const first = saveOf(kit);
    expect(first.progress.objectives[FIRST_SPROUT]).toMatchObject({ status: "open", failedRuns: 1, passes: [] });
    expect(conceptsOf(FIRST_SPROUT).map((concept) => first.progress.concepts[concept].failStreak)).toEqual(conceptsOf(FIRST_SPROUT).map(() => 1));
    const again = await run(kit, FIRST_SPROUT, "fail", "A");
    expect(again.saveCommitted).toBe(false);
    expect(saveOf(kit)).toBe(first);
    expect((await run(kit, FIRST_SPROUT, "fail", "B")).saveCommitted).toBe(true);
    expect(saveOf(kit).progress.objectives[FIRST_SPROUT].failedRuns).toBe(2);
    expect(saveOf(kit).code[FIRST_SPROUT].files[0].content).toBe("B");
  });
});

describe("crash replies", () => {
  it.each(CRASHES)("%s counts once per code change and moves only the help counters and the practice memory", async (outcome, status) => {
    const kit = freshKit();
    await run(kit, FIRST_SPROUT, "fail", "A");
    const before = saveOf(kit);
    const crash = await run(kit, FIRST_SPROUT, outcome, "B");
    expect([crash.response.status, crash.saveCommitted]).toEqual([status, true]);
    const after = saveOf(kit);
    const objective = `progress/objectives/${FIRST_SPROUT}`;
    const expected = [`${objective}/failedRuns`, `${objective}/notRightRuns`, `${objective}/lastRunHash`, `${objective}/solutionUnlocked`, ...conceptsOf(FIRST_SPROUT).map((concept) => `progress/concepts/${concept}/failStreak`), ...conceptsOf(FIRST_SPROUT).map((concept) => `review/topics/${concept}`), "updatedAt"];
    expect([...changedPaths(before, after)].sort()).toEqual([...expected].sort());
    expect(after.progress.objectives[FIRST_SPROUT].failedRuns).toBe(2);
    const repeat = await run(kit, FIRST_SPROUT, outcome, "B");
    expect([repeat.response.status, repeat.saveCommitted]).toEqual([status, false]);
    expect(saveOf(kit)).toBe(after);
  });

  it("a crash on an objective's first run counts, and stores no code", async () => {
    const kit = freshKit();
    const crash = await run(kit, "valve-check", "runtime-error", "int remainder(int tick) { return 1 / 0; }");
    expect([crash.response.status, crash.saveCommitted]).toEqual(["runtime_error", true]);
    const save = saveOf(kit);
    expect(save.progress.objectives["valve-check"]).toEqual({
      status: "open",
      passes: [],
      failedRuns: 1,
      notRightRuns: 1,
      lastRunHash: expect.stringMatching(/^[0-9a-f]{16}$/),
      solutionUnlocked: false,
      assistNext: false,
    });
    expect(save.code["valve-check"]).toBeUndefined();
  });
});

describe("the help flow", () => {
  it("3 counted failures in a row set recapDue, the 2nd unlocks the solution, the pass after viewSolution is assisted and pays 1 XP", async () => {
    expect([RECAP_STREAK, SOLUTION_UNLOCK_FAILS]).toEqual([3, 2]);
    const kit = freshKit();
    const concepts = conceptsOf(FIRST_SPROUT);
    const recapDue = (): boolean[] => concepts.map((concept) => saveOf(kit).progress.concepts[concept].recapDue);
    const unlocked = (): boolean => saveOf(kit).progress.objectives[FIRST_SPROUT].solutionUnlocked;
    expect(kit.viewSolution(FIRST_SPROUT)).toMatchObject({ ok: false, reason: "rejected" });
    const failures: ReadonlyArray<readonly [FixtureRunOutcome, string]> = [["fail", "A"], ["runtime-error", "B"], ["time-limit", "C"], ["memory-limit", "D"], ["fail", "E"]];
    const seen: Array<readonly [boolean, boolean]> = [];
    for (const [outcome, code] of failures) {
      expect((await run(kit, FIRST_SPROUT, outcome, code)).saveCommitted).toBe(true);
      seen.push([recapDue().every(Boolean), unlocked()]);
    }
    expect(seen).toEqual([[false, false], [false, true], [true, true], [true, true], [true, true]]);
    expect(kit.viewSolution(FIRST_SPROUT)).toEqual({ ok: true, changed: true });
    expect(saveOf(kit).progress.objectives[FIRST_SPROUT].assistNext).toBe(true);
    expect((await run(kit, FIRST_SPROUT, "pass", "F")).saveCommitted).toBe(true);
    const objective = saveOf(kit).progress.objectives[FIRST_SPROUT];
    expect([objective.passes.map((pass) => [pass.assisted, pass.credited]), objective.assistNext]).toEqual([[[true, false]], false]);
    expect(concepts.map((concept) => saveOf(kit).progress.concepts[concept])).toEqual(concepts.map(() => ({ credits: 0, failStreak: 0, recapDue: true, mastered: false })));
    expect(kit.dismissRecap(concepts[0])).toEqual({ ok: true, changed: true });
    expect(saveOf(kit).progress.concepts[concepts[0]].recapDue).toBe(false);
    expect(kit.dismissRecap(concepts[0])).toEqual({ ok: true, changed: false });
  });
});

describe("replies that are not a failed run", () => {
  it.each([
    ["compile-error", "valve-check", "compile_error"],
    ["gate-error", "valve-check", "gate_error"],
    ["fail", "sweep-the-field", "gate_error"],
  ] as const)("%s on %s (%s) moves only the Show me counter, never failedRuns, recaps or the code", async (outcome, objectiveId, status) => {
    const kit = freshKit();
    const before = saveOf(kit);
    const done = await run(kit, objectiveId, outcome, "A");
    expect([done.response.status, done.saveCommitted]).toEqual([status, true]);
    const after = saveOf(kit);
    expect(after.progress.objectives[objectiveId]).toMatchObject({ failedRuns: 0, notRightRuns: 1, solutionUnlocked: false, lastRunHash: null });
    expect(after.progress.concepts).toEqual(before.progress.concepts);
    expect(after.code).toEqual(before.code);
  });
});

describe("failures on the way to the server", () => {
  it("a network failure: the controller's infra-network reply, ids null, the save unchanged", async () => {
    const kit = freshKit();
    const before = saveOf(kit);
    const done = await run(kit, FIRST_SPROUT, "network-error", "A");
    expect([done.response.status, done.response.diagnostics[0].code, done.response.runId, done.saveCommitted]).toEqual(["infra_error", INFRA_NETWORK, null, false]);
    expect(saveOf(kit)).toBe(before);
  });

  it("a 503 with an infra_error body: the controller passes that reply through (infra-runner), the save unchanged", async () => {
    const kit = freshKit();
    const before = saveOf(kit);
    const done = await run(kit, FIRST_SPROUT, "server-error", "A");
    expect([done.response.status, done.response.diagnostics[0].code, done.response.diagnostics[0].message, done.saveCommitted]).toEqual([
      "infra_error",
      "infra-runner",
      INFRA_ERROR_MESSAGE,
      false,
    ]);
    expect(saveOf(kit)).toBe(before);
  });

  it.each([
    ["a 503 without a contract body", 503, "<html>Service Unavailable</html>", /HTTP 503/],
    ["runner_busy, which backend's step 8 adds", 200, JSON.stringify(cannedServerReply("runner_busy")), /HTTP 200/],
  ])("%s: the controller's infra-reply, the save unchanged", async (_case, status, body, message) => {
    const { controller, saveStore, errors } = controllerOver(async () => new Response(body, { status }));
    const before = saveStore.getSnapshot().save;
    const done = await runVia(controller, submissionFor(FIRST_SPROUT, "A"));
    expect([done.response.diagnostics[0].code, done.saveCommitted]).toEqual([INFRA_REPLY, false]);
    expect(done.response.diagnostics[0].message).toMatch(message);
    expect([saveStore.getSnapshot().save, errors]).toEqual([before, []]);
  });
});

describe("abort", () => {
  it("settles the run 'aborted' at once; the transport drops its timer and no reply lands", async () => {
    const pending = new Map<number, () => void>();
    const kit = createFixtureKit({
      setTimer: (callback) => {
        pending.set(pending.size + 1, callback);
        return pending.size as unknown as TimerHandle;
      },
      clearTimer: (handle) => {
        pending.delete(handle as unknown as number);
      },
    });
    const before = saveOf(kit);
    const submitted = kit.controller.submit(submissionFor(FIRST_SPROUT, "A"));
    if (!submitted.accepted) throw new Error("refused");
    expect(kit.controller.getState().phase).toBe("running");
    kit.controller.abort();
    expect(await submitted.ended).toEqual({ kind: "aborted" });
    await flush();
    expect([kit.controller.getState(), pending.size, kit.getSnapshot().lastReply, kit.getSnapshot().errors]).toEqual([{ phase: "idle" }, 0, null, []]);
    expect(saveOf(kit)).toBe(before);
  });

  it("drops a reply that still arrives after abort(): the state stays idle and the save does not change", async () => {
    const fixture = createFixtureTransport({ outcome: () => "pass", delayMs: 0 });
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let arrived = false;
    const late: RunTransport = async (url, init) => {
      await gate;
      const response = await fixture(url, { ...init, signal: new AbortController().signal });
      arrived = true;
      return response;
    };
    const { controller, saveStore, errors } = controllerOver(late);
    const before = saveStore.getSnapshot().save;
    const submitted = controller.submit(submissionFor(FIRST_SPROUT, "A"));
    if (!submitted.accepted) throw new Error("refused");
    controller.abort();
    expect(await submitted.ended).toEqual({ kind: "aborted" });
    release();
    for (let wait = 0; wait < 50 && !arrived; wait += 1) await flush();
    await flush();
    expect([arrived, controller.getState(), saveStore.getSnapshot().save, errors]).toEqual([true, { phase: "idle" }, before, []]);
  });
});

describe("run.call", () => {
  it("comes through for split-the-harvest, from the real reference and starter replies", async () => {
    const kit = freshKit();
    const passed = await run(kit, "split-the-harvest", "pass", "public int fullBaskets(int crops, int basketSize) { return crops / basketSize; }");
    expect(passed.response.run?.call).toEqual({ method: "fullBaskets", args: ["401", "1"], returned: "401", expected: "401" });
    expect(passed.saveCommitted).toBe(true);
    const failed = await run(kit, "split-the-harvest", "fail", "public int fullBaskets(int crops, int basketSize) { return 0; }");
    expect(failed.response.run?.call).toEqual({ method: "fullBaskets", args: ["401", "1"], returned: "0", expected: "401" });
  });

  it("is null for first-sprout, a strategy body", async () => {
    const done = await run(freshKit(), FIRST_SPROUT, "pass", "A");
    expect(done.response.run?.call).toBeNull();
  });
});
