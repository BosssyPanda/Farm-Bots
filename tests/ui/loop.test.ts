// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  openChallenge,
  resetSession,
  selectIslandProgress,
  selectPersonalBest,
  selectRunPhase,
  selectStageReplay,
  setFixtureOutcome,
  useSessionStore,
  type SessionPhase,
} from "@/lib/stores/session";
import { getObjective } from "@/lib/ui/content";
import { createFixtureRunController, createLoop, type Loop } from "@/lib/ui/loop";
import { FIXTURE_OUTCOMES, type FixtureOutcome } from "@/lib/ui/run/fixtureReplies";
import { INFRA_ERROR_MESSAGE, RUNNER_BUSY_MESSAGE } from "@/lib/ui/run/strings";
import { FakeRunController } from "./lib/runFixtures";

const OBJECTIVE = "first-sprout";
const REPLAYED: readonly SessionPhase[] = ["submitting", "playing", "result"];

/** Per fixture outcome: the phases the session passes through (finishReplay ends a replay) and the error message. */
const EXPECTED: Readonly<Record<FixtureOutcome, { readonly phases: readonly SessionPhase[]; readonly error: string | null }>> = {
  pass: { phases: REPLAYED, error: null },
  fail: { phases: REPLAYED, error: null },
  "runtime-error": { phases: REPLAYED, error: null },
  "time-limit": { phases: REPLAYED, error: null },
  "gate-error": { phases: ["submitting", "result"], error: null },
  "frames-truncated": { phases: REPLAYED, error: null },
  "runner-busy": { phases: ["submitting", "error"], error: RUNNER_BUSY_MESSAGE },
  "infra-error": { phases: ["submitting", "error"], error: INFRA_ERROR_MESSAGE },
};
const COMMITTING: readonly FixtureOutcome[] = ["pass", "fail", "frames-truncated"];
const PASSING: readonly FixtureOutcome[] = ["pass", "frames-truncated"];

const state = () => useSessionStore.getState();
let phases: SessionPhase[] = [];
let unsubscribe: () => void = () => undefined;
let fake: FakeRunController;
let loop: Loop;

async function submitted(count = 1): Promise<void> {
  await vi.waitFor(() => expect(fake.submissions).toHaveLength(count));
}

beforeEach(async () => {
  resetSession();
  await openChallenge(OBJECTIVE);
  phases = [];
  unsubscribe = useSessionStore.subscribe((next, previous) => {
    if (next.sessionPhase !== previous.sessionPhase) phases.push(next.sessionPhase);
  });
  fake = new FakeRunController();
  loop = createLoop(fake);
});

afterEach(() => {
  unsubscribe();
});

describe("loop service", () => {
  it("submits the objective's editor files once, with its own wrapper", async () => {
    const running = loop.run(OBJECTIVE);
    await submitted();
    expect(fake.submissions[0]).toEqual({
      v: 2,
      mode: "run",
      objectiveId: OBJECTIVE,
      wrapper: "strategy-body",
      files: getObjective(OBJECTIVE).starter.map(({ name, content }) => ({ name, content })),
      save: null,
    });
    await fake.reply("gate-error");
    await expect(running).resolves.toEqual({ kind: "settled", phase: "result" });
  });

  it.each(FIXTURE_OUTCOMES.map((outcome) => [outcome] as const))("walks the phases for a %s reply", async (outcome) => {
    const before = state().progress;
    const running = loop.run(OBJECTIVE);
    await submitted();
    await fake.reply(outcome);
    const end = await running;
    if (end.kind === "settled" && end.phase === "playing") loop.finishReplay();
    expect(phases).toEqual(EXPECTED[outcome].phases);
    expect(state().errorMessage).toBe(EXPECTED[outcome].error);
    expect(state().progress === before).toBe(!COMMITTING.includes(outcome));
    expect(selectIslandProgress("home-farm")(state()).conceptsDone).toBe(PASSING.includes(outcome) ? 1 : 0);
    expect(selectPersonalBest(OBJECTIVE)(state()) !== null).toBe(PASSING.includes(outcome));
    expect(selectStageReplay(state()).run !== null).toBe(EXPECTED[outcome].phases.includes("playing"));
  });

  it("keeps the stage replay fresh from the reply until finishReplay, and stale once the next run goes out", async () => {
    const first = loop.run(OBJECTIVE);
    await submitted();
    expect(selectRunPhase(state())).toBe("waiting");
    await fake.reply("pass");
    await first;
    expect(selectRunPhase(state())).toBe("replay");
    const replay = selectStageReplay(state());
    expect(replay.run?.frames.length).toBeGreaterThan(0);
    expect(replay.autoplay).toBe(true);
    loop.finishReplay();
    expect(selectStageReplay(state())).toEqual({ ...replay, autoplay: false });
    expect(selectRunPhase(state())).toBe("idle");
    const second = loop.run(OBJECTIVE);
    await submitted(2);
    await fake.reply("gate-error");
    await second;
    expect(selectStageReplay(state())).toMatchObject({ run: null, autoplay: true });
    expect(selectStageReplay(state()).key).not.toBe(replay.key);
    const third = loop.run(OBJECTIVE);
    await submitted(3);
    expect(selectStageReplay(state()).autoplay).toBe(false);
    loop.abort();
    await expect(third).resolves.toEqual({ kind: "aborted" });
  });

  it("abort() in flight returns to editing and drops the late reply", async () => {
    const before = state().progress;
    const running = loop.run(OBJECTIVE);
    await submitted();
    const late = fake.reply("pass");
    loop.abort();
    await expect(running).resolves.toEqual({ kind: "aborted" });
    await expect(late).resolves.toBe("dropped");
    expect(phases).toEqual(["submitting", "editing"]);
    expect(state().progress).toBe(before);
  });

  it("abort() before the submit sends nothing; abort() during the replay stops it", async () => {
    const pending = loop.run(OBJECTIVE);
    loop.abort();
    await expect(pending).resolves.toEqual({ kind: "aborted" });
    expect(fake.submissions).toHaveLength(0);
    const running = loop.run(OBJECTIVE);
    await submitted();
    await fake.reply("pass");
    await running;
    loop.abort();
    expect(phases).toEqual(["submitting", "playing", "editing"]);
  });

  it("refuses a second run while one is pending, in flight or replaying", async () => {
    const first = loop.run(OBJECTIVE);
    await expect(loop.run(OBJECTIVE)).resolves.toEqual({ kind: "refused" });
    await submitted();
    await expect(loop.run(OBJECTIVE)).resolves.toEqual({ kind: "refused" });
    await fake.reply("pass");
    await first;
    await expect(loop.run(OBJECTIVE)).resolves.toEqual({ kind: "refused" });
    expect(fake.submissions).toHaveLength(1);
    expect(phases).toEqual(["submitting", "playing"]);
    loop.finishReplay();
    loop.finishReplay();
    expect(phases).toEqual(REPLAYED);
  });

  it("runs an objective only once it is open", async () => {
    await expect(loop.run("sweep-the-field")).rejects.toThrow(/not open/);
    expect(fake.submissions).toHaveLength(0);
  });

  it("the page's FIXTURE controller answers with the store's fixture outcome", async () => {
    const fixtureLoop = createLoop(createFixtureRunController({ delayMs: 0 }));
    setFixtureOutcome("gate-error");
    await expect(fixtureLoop.run(OBJECTIVE)).resolves.toEqual({ kind: "settled", phase: "result" });
    setFixtureOutcome("runner-busy");
    await expect(fixtureLoop.run(OBJECTIVE)).resolves.toEqual({ kind: "settled", phase: "error" });
    expect(state().errorMessage).toBe(RUNNER_BUSY_MESSAGE);
  });
});
