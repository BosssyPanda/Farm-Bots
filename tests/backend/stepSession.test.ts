// @vitest-environment node
// The client's step session (U2, docs/design/u2-step-runs.md section 6): a step run is a drill submission; the session
// alone turns its reply into progress (the RunController never does, applyRun answers "not-run-mode"), counts wrong
// runs by the AGENTS.md rule, levels the hints and runs "Show me".
import { describe, expect, it } from "vitest";
import { createStepSession, hintLevelFor, isStuckRun, isWrongRun, type StepRef } from "@/lib/client/stepSession";
import { STEP_XP } from "@/content/economy/params";
import type { RunResponseV2 } from "@/lib/runner/contract";
import { envelope, reply, rig, submission } from "./fixtures/runReplies";

const TWEAK: StepRef = { id: "B2.3.1/tweak", kind: "tweak", wrapper: "strategy-body" };
const WRITE: StepRef = { id: "B2.3.4/write", kind: "write", wrapper: "none" };
const files = (text: string) => [{ name: "Strategy.java", content: text }];

function setup() {
  const kit = rig();
  const session = createStepSession({ controller: kit.controller, saveStore: kit.saveStore, now: () => 1_800_000_000_000, offsetMinutes: () => 0 });
  /** Runs the step and answers the one fetch with the reply the options build. */
  async function run(step: StepRef, text: string, options: Parameters<typeof envelope>[1] = {}) {
    const sub = submission({ mode: "drill", objectiveId: step.id, wrapper: step.wrapper }, text);
    const pending = session.run(step, files(text));
    kit.net.answer(reply(200, envelope(sub, options)));
    return pending;
  }
  return { ...kit, session, run };
}

const records = (kit: ReturnType<typeof setup>) => kit.saveStore.getSnapshot().save?.steps.records ?? {};

describe("a step run is a drill submission", () => {
  it("posts mode drill with the step id and save null, and never touches objective progress", async () => {
    const kit = setup();
    const before = kit.saveStore.getSnapshot().save;
    const result = await kit.run(TWEAK, "a");
    const sent = JSON.parse(kit.net.calls[0].body) as Record<string, unknown>;
    expect(sent).toMatchObject({ v: 2, mode: "drill", objectiveId: "B2.3.1/tweak", wrapper: "strategy-body", save: null });
    expect(result.kind).toBe("done");
    const after = kit.saveStore.getSnapshot().save;
    expect(after?.progress).toEqual(before?.progress);
    expect(after?.code).toEqual(before?.code);
    expect(after?.practice).toEqual(before?.practice);
  });

  it("refuses a second run while one is in flight", async () => {
    const kit = setup();
    const first = kit.session.run(TWEAK, files("a"));
    expect(await kit.session.run(TWEAK, files("b"))).toEqual({ kind: "refused", reason: "already-running" });
    kit.controller.abort();
    expect((await first).kind).toBe("aborted");
  });
});

describe("a pass", () => {
  it("completes the step once: the kind's XP the first time, nothing on a replay", async () => {
    const kit = setup();
    const first = await kit.run(TWEAK, "a", { passed: true });
    expect(first).toMatchObject({ kind: "done", passed: true, wrong: false, reward: { xp: STEP_XP.tweak, replay: false } });
    expect(records(kit)[TWEAK.id]).toMatchObject({ done: true, solvedOnTry: 1, answerShown: false });
    const replay = await kit.run(TWEAK, "a", { passed: true });
    expect(replay).toMatchObject({ passed: true, reward: { xp: 0, replay: true } });
    expect(kit.saveStore.getSnapshot().save?.xp.total).toBe(STEP_XP.tweak);
  });

  it("records the try that solved it: wrong runs plus one", async () => {
    const kit = setup();
    await kit.run(WRITE, "a", { passed: false });
    await kit.run(WRITE, "b", { passed: false });
    await kit.run(WRITE, "c", { passed: true });
    expect(records(kit)[WRITE.id]).toMatchObject({ done: true, solvedOnTry: 3 });
  });
});

describe("wrong runs and hints", () => {
  it("counts a failed verdict, a crash and a time limit, once per different code", async () => {
    const kit = setup();
    expect((await kit.run(WRITE, "a", { passed: false })) as object).toMatchObject({ wrong: true, view: { wrongRuns: 1 } });
    expect((await kit.run(WRITE, "a", { passed: false })) as object).toMatchObject({ wrong: false, view: { wrongRuns: 1 } });
    expect((await kit.run(WRITE, "b", { status: "runtime_error" })) as object).toMatchObject({ wrong: true, view: { wrongRuns: 2 } });
    expect((await kit.run(WRITE, "c", { status: "time_limit" })) as object).toMatchObject({ wrong: true, view: { wrongRuns: 3 } });
    // time_limit with run null struck before the program began (the reference phase): not a wrong try.
    expect((await kit.run(WRITE, "d", { status: "time_limit", overrides: { run: null } })) as object).toMatchObject({ wrong: false, view: { wrongRuns: 3 } });
  });

  it("does not count a compile error, a refused edit, a busy server or a network failure", async () => {
    const kit = setup();
    const sub = submission({ mode: "drill", objectiveId: WRITE.id, wrapper: "none" }, "a");
    const diag = [{ code: "step-one-token", file: "Strategy.java", line: 3, col: 1, endLine: 3, endCol: 2, message: "x" }];
    for (const status of ["compile_error", "gate_error"]) {
      const pending = kit.session.run(WRITE, files("x"));
      kit.net.answer(reply(200, { ...envelope(sub, { status }), run: null, verdict: null, diagnostics: diag, meta: { engineHash: "0123456789abcdef", elapsedMs: 1, frameBytes: 0 } }));
      expect(await pending).toMatchObject({ wrong: false, view: { wrongRuns: 0 } });
    }
    const offline = kit.session.run(WRITE, files("y"));
    kit.net.answer(new Error("network"));
    expect(await offline).toMatchObject({ wrong: false, view: { wrongRuns: 0 } });
  });

  it("a player stuck on compile errors earns hints and Show me from every 3rd run, with no wrong mark", async () => {
    const kit = setup();
    const sub = submission({ mode: "drill", objectiveId: WRITE.id, wrapper: "none" }, "a");
    const diag = [{ code: "x", file: "Strategy.java", line: 3, col: 1, endLine: 3, endCol: 2, message: "x" }];
    const stuck = async (text: string) => {
      const pending = kit.session.run(WRITE, files(text));
      kit.net.answer(reply(200, { ...envelope(sub, { status: "compile_error" }), run: null, verdict: null, diagnostics: diag, meta: { engineHash: "0123456789abcdef", elapsedMs: 1, frameBytes: 0 } }));
      return pending;
    };
    await stuck("1");
    await stuck("1");
    expect(kit.session.view(WRITE)).toMatchObject({ hintLevel: 0, canShowMe: false });
    await stuck("2");
    await stuck("3");
    expect(await stuck("4")).toMatchObject({ wrong: false, view: { wrongRuns: 0, hintLevel: 1, canShowMe: false } });
    await stuck("5");
    expect(await stuck("6")).toMatchObject({ wrong: false, view: { wrongRuns: 0, hintLevel: 2, canShowMe: true } });
    expect(kit.session.showMe(WRITE)).toMatchObject({ kind: "shown", xp: 1 });
    expect(records(kit)[WRITE.id]).toMatchObject({ done: true, answerShown: true, solvedOnTry: 1 });
  });

  it("a run that ran the program ends the row of stuck runs", async () => {
    const kit = setup();
    const sub = submission({ mode: "drill", objectiveId: WRITE.id, wrapper: "none" }, "a");
    const stuck = async (text: string) => {
      const pending = kit.session.run(WRITE, files(text));
      kit.net.answer(reply(200, { ...envelope(sub, { status: "gate_error" }), run: null, verdict: null, diagnostics: [], meta: { engineHash: "0123456789abcdef", elapsedMs: 1, frameBytes: 0 } }));
      return pending;
    };
    await stuck("1");
    await stuck("2");
    await kit.run(WRITE, "w", { passed: false });
    await stuck("3");
    expect(await stuck("4")).toMatchObject({ view: { wrongRuns: 1, hintLevel: 1 } });
    expect(isStuckRun({ status: "compile_error" } as unknown as RunResponseV2)).toBe(true);
    expect(isStuckRun({ status: "runner_busy" } as unknown as RunResponseV2)).toBe(false);
  });

  it("levels the hints: Tweak after the 2nd wrong run, Fix and Write after each", () => {
    expect([0, 1, 2, 3].map((n) => hintLevelFor("tweak", n))).toEqual([0, 0, 1, 1]);
    expect([0, 1, 2, 3, 4].map((n) => hintLevelFor("write", n))).toEqual([0, 1, 2, 3, 3]);
    expect([0, 1, 2, 3, 4].map((n) => hintLevelFor("fix", n))).toEqual([0, 1, 2, 3, 3]);
  });

  it("isWrongRun reads the reply, not the code", () => {
    const base = { run: {}, verdict: { passed: false } } as unknown as RunResponseV2;
    expect(isWrongRun({ ...base, status: "ok" })).toBe(true);
    expect(isWrongRun({ ...base, status: "ok", verdict: { passed: true } } as unknown as RunResponseV2)).toBe(false);
    expect(isWrongRun({ ...base, status: "infra_error", run: null, verdict: null } as unknown as RunResponseV2)).toBe(false);
    expect(isWrongRun({ ...base, status: "runner_busy" } as unknown as RunResponseV2)).toBe(false);
  });
});

describe("Show me", () => {
  it("opens after the 2nd wrong run, pays 1 XP and marks the answer shown", async () => {
    const kit = setup();
    expect(kit.session.showMe(WRITE)).toEqual({ kind: "not-yet" });
    await kit.run(WRITE, "a", { passed: false });
    expect(kit.session.showMe(WRITE)).toEqual({ kind: "not-yet" });
    const second = await kit.run(WRITE, "b", { passed: false });
    expect(second).toMatchObject({ view: { canShowMe: true } });
    const shown = kit.session.showMe(WRITE);
    expect(shown).toMatchObject({ kind: "shown", xp: 1, view: { done: true, answerShown: true, canShowMe: false } });
    expect(records(kit)[WRITE.id]).toMatchObject({ done: true, answerShown: true, solvedOnTry: 3, xpPaid: 1 });
    expect(kit.session.showMe(WRITE)).toEqual({ kind: "not-yet" });
  });

  it("a step that was shown pays nothing more when it later passes", async () => {
    const kit = setup();
    await kit.run(WRITE, "a", { passed: false });
    await kit.run(WRITE, "b", { passed: false });
    kit.session.showMe(WRITE);
    const total = kit.saveStore.getSnapshot().save?.xp.total;
    const result = await kit.run(WRITE, "c", { passed: true });
    expect(result).toMatchObject({ reward: { xp: 0, replay: true } });
    expect(kit.saveStore.getSnapshot().save?.xp.total).toBe(total);
  });
});

describe("subscribe", () => {
  it("notifies after a run and after Show me, and stops after unsubscribe", async () => {
    const kit = setup();
    let calls = 0;
    const off = kit.session.subscribe(() => void (calls += 1));
    await kit.run(WRITE, "a", { passed: false });
    await kit.run(WRITE, "b", { passed: false });
    kit.session.showMe(WRITE);
    expect(calls).toBe(3);
    off();
    await kit.run(WRITE, "c", { passed: true });
    expect(calls).toBe(3);
  });
});

describe("Bossy's own help (lib/ui/stuck.ts)", () => {
  it("help('hint') earns the next hint with no wrong run and no change to the try the XP records", async () => {
    const kit = setup();
    expect(kit.session.view(WRITE).hintLevel).toBe(0);
    kit.session.help(WRITE, "hint");
    expect(kit.session.view(WRITE)).toMatchObject({ wrongRuns: 0, hintLevel: 1, canShowMe: false });
    kit.session.help(WRITE, "hint");
    kit.session.help(WRITE, "hint");
    kit.session.help(WRITE, "hint"); // never past the last hint
    expect(kit.session.view(WRITE)).toMatchObject({ wrongRuns: 0, hintLevel: 3, canShowMe: true });
  });

  it("a Tweak needs 2 helps for its one hint, and help('showMe') opens Show me", () => {
    const kit = setup();
    kit.session.help(TWEAK, "hint");
    expect(kit.session.view(TWEAK)).toMatchObject({ hintLevel: 1, canShowMe: true, wrongRuns: 0 });
    const other = setup();
    other.session.help(TWEAK, "showMe");
    expect(other.session.view(TWEAK)).toMatchObject({ canShowMe: true });
  });

  it("notifies subscribers", async () => {
    const kit = setup();
    let calls = 0;
    kit.session.subscribe(() => (calls += 1));
    kit.session.help(WRITE, "hint");
    expect(calls).toBe(1);
  });
});
