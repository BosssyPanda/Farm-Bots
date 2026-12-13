// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  openChallenge,
  resetSession,
  selectLastRun,
  selectRunPhase,
  selectStageReplay,
  useSessionStore,
  type SessionPhase,
} from "@/lib/stores/session";
import { getObjective } from "@/lib/ui/content";
import { createLoop, pageLoop, type Loop } from "@/lib/ui/loop";
import { FIXTURE_RUN_OUTCOMES, createFixtureKit, type FixtureRunOutcome } from "@/lib/ui/run/kit";
import { INFRA_ERROR_MESSAGE } from "@/lib/ui/run/strings";
import { resetTestKit } from "./lib/kitMock";
import { fakeSaveStore, manualKit, snapshotOf, type ManualKit } from "./lib/runFixtures";

vi.mock("@/lib/ui/run/kit", async (importOriginal) => (await import("./lib/kitMock")).kitModule(importOriginal));

const OBJECTIVE = "first-sprout";
const REPLAYED: readonly SessionPhase[] = ["submitting", "playing", "result"];
const ANSWERED: readonly SessionPhase[] = ["submitting", "result"];
const FAILED: readonly SessionPhase[] = ["submitting", "error"];

/** Per FIXTURE outcome on first-sprout: the phases the session passes (finishReplay ends a replay) and its error. */
const EXPECTED: Readonly<Record<FixtureRunOutcome, { readonly phases: readonly SessionPhase[]; readonly error: string | null }>> = {
  pass: { phases: REPLAYED, error: null },
  fail: { phases: REPLAYED, error: null },
  "compile-error": { phases: ANSWERED, error: null },
  "runtime-error": { phases: REPLAYED, error: null },
  "time-limit": { phases: REPLAYED, error: null },
  "memory-limit": { phases: ANSWERED, error: null },
  "gate-error": { phases: ANSWERED, error: null },
  "network-error": { phases: FAILED, error: INFRA_ERROR_MESSAGE },
  "server-error": { phases: FAILED, error: INFRA_ERROR_MESSAGE },
};

const state = () => useSessionStore.getState();
let phases: SessionPhase[] = [];
let unsubscribe: () => void = () => undefined;
let manual: ManualKit;
let loop: Loop;

/** Lands the reply of the run in flight once its transport timer waits. */
async function landReply(): Promise<void> {
  await vi.waitFor(() => expect(manual.waiting()).toBe(1));
  manual.release();
}

beforeEach(() => {
  resetSession();
  openChallenge(getObjective(OBJECTIVE));
  phases = [];
  unsubscribe = useSessionStore.subscribe((next, previous) => {
    if (next.sessionPhase !== previous.sessionPhase) phases.push(next.sessionPhase);
  });
  manual = manualKit();
  loop = createLoop(manual.kit);
});

afterEach(() => {
  unsubscribe();
  resetTestKit();
});

describe("loop service on the FIXTURE kit's real run controller", () => {
  it("submits the objective's editor files once, with its own wrapper, through the controller", async () => {
    const running = loop.run(getObjective(OBJECTIVE));
    const flight = manual.kit.controller.getState();
    expect(flight.phase === "running" ? flight.submission : null).toEqual({
      v: 2,
      mode: "run",
      objectiveId: OBJECTIVE,
      wrapper: "strategy-body",
      files: getObjective(OBJECTIVE).starter.map(({ name, content }) => ({ name, content })),
      save: null,
    });
    await landReply();
    await expect(running).resolves.toEqual({ kind: "settled", phase: "playing" });
  });

  it.each(FIXTURE_RUN_OUTCOMES.map((outcome) => [outcome] as const))(
    "walks the phases for a %s reply; the save changes exactly when the controller committed it",
    async (outcome) => {
      const before = manual.kit.saveStore.getSnapshot().save;
      manual.kit.setOutcome(outcome);
      const running = loop.run(getObjective(OBJECTIVE));
      await landReply();
      const end = await running;
      if (end.kind === "settled" && end.phase === "playing") loop.finishReplay();
      expect(phases).toEqual(EXPECTED[outcome].phases);
      expect(state().errorMessage).toBe(EXPECTED[outcome].error);
      const done = selectLastRun(state());
      expect(done).toBe(manual.kit.controller.getState());
      expect(manual.kit.saveStore.getSnapshot().save !== before).toBe(done?.saveCommitted);
      expect(selectStageReplay(state()).run).toBe(EXPECTED[outcome].phases.includes("playing") ? done?.response.run : null);
    },
  );

  it("keeps the stage replay fresh from the reply until finishReplay, and stale once the next run goes out", async () => {
    const first = loop.run(getObjective(OBJECTIVE));
    expect(selectRunPhase(state())).toBe("waiting");
    await landReply();
    await first;
    expect(selectRunPhase(state())).toBe("replay");
    const replay = selectStageReplay(state());
    expect(replay.run?.frames.length).toBeGreaterThan(0);
    expect(replay).toMatchObject({ islandId: "home-farm", autoplay: true });
    loop.finishReplay();
    expect(selectStageReplay(state())).toEqual({ ...replay, autoplay: false });
    expect(selectRunPhase(state())).toBe("idle");
    manual.kit.setOutcome("gate-error");
    const second = loop.run(getObjective(OBJECTIVE));
    await landReply();
    await second;
    expect(selectStageReplay(state())).toMatchObject({ run: null, autoplay: true });
    expect(selectStageReplay(state()).key).not.toBe(replay.key);
    const third = loop.run(getObjective(OBJECTIVE));
    expect(selectStageReplay(state()).autoplay).toBe(false);
    loop.abort();
    await expect(third).resolves.toEqual({ kind: "aborted" });
  });

  it("abort() in flight returns to editing: the reply never lands and the save stays as it was", async () => {
    const before = manual.kit.saveStore.getSnapshot();
    const running = loop.run(getObjective(OBJECTIVE));
    loop.abort();
    await expect(running).resolves.toEqual({ kind: "aborted" });
    expect(manual.waiting()).toBe(0);
    expect(phases).toEqual(["submitting", "editing"]);
    expect(manual.kit.controller.getState()).toEqual({ phase: "idle" });
    expect(manual.kit.saveStore.getSnapshot()).toBe(before);
    expect(selectLastRun(state())).toBeNull();
  });

  it("abort() during the replay stops it", async () => {
    const running = loop.run(getObjective(OBJECTIVE));
    await landReply();
    await running;
    loop.abort();
    expect(phases).toEqual(["submitting", "playing", "editing"]);
    expect(selectStageReplay(state()).autoplay).toBe(false);
  });

  it("refuses a second run while one is in flight or replaying", async () => {
    const first = loop.run(getObjective(OBJECTIVE));
    await expect(loop.run(getObjective(OBJECTIVE))).resolves.toEqual({ kind: "refused" });
    await landReply();
    await first;
    await expect(loop.run(getObjective(OBJECTIVE))).resolves.toEqual({ kind: "refused" });
    expect(phases).toEqual(["submitting", "playing"]);
    loop.finishReplay();
    loop.finishReplay();
    expect(phases).toEqual(REPLAYED);
  });

  it("runs an objective only once it is open", async () => {
    await expect(loop.run(getObjective("sweep-the-field"))).rejects.toThrow(/not open/);
    expect(manual.kit.controller.getState()).toEqual({ phase: "idle" });
  });

  it("blocks play while the save would not load: nothing is sent and the session stays put", async () => {
    const unreadable = snapshotOf(null, { corrupt: { error: { code: "bad-json", message: "the save is not JSON" }, backupKey: null } });
    const blocked = createLoop({ controller: manual.kit.controller, saveStore: fakeSaveStore(unreadable) });
    await expect(blocked.run(getObjective(OBJECTIVE))).resolves.toEqual({ kind: "blocked" });
    expect(manual.kit.controller.getState()).toEqual({ phase: "idle" });
    expect(phases).toEqual([]);
  });

  it("the page's loop runs on the kit its provider's getter hands out, one loop per kit", async () => {
    const kit = createFixtureKit({ delayMs: 0 });
    const getKit = () => kit;
    const other = createFixtureKit({ delayMs: 0 });
    expect(pageLoop(getKit)).toBe(pageLoop(() => kit));
    expect(pageLoop(() => other)).not.toBe(pageLoop(getKit));
    kit.setOutcome("gate-error");
    await expect(pageLoop(getKit).run(getObjective(OBJECTIVE))).resolves.toEqual({ kind: "settled", phase: "result" });
    kit.setOutcome("server-error");
    await expect(pageLoop(getKit).run(getObjective(OBJECTIVE))).resolves.toEqual({ kind: "settled", phase: "error" });
    expect(state().errorMessage).toBe(INFRA_ERROR_MESSAGE);
    expect(kit.getSnapshot().outcome).toBe("server-error");
  });
});

describe("loop service: closing the results", () => {
  it("dismissResult goes from a result back to editing, and does nothing in any other phase", async () => {
    loop.dismissResult();
    expect(phases).toEqual([]);
    const running = loop.run(getObjective(OBJECTIVE));
    loop.dismissResult();
    await landReply();
    await running;
    loop.dismissResult();
    expect(phases).toEqual(["submitting", "playing"]);
    loop.finishReplay();
    loop.dismissResult();
    expect(phases).toEqual([...REPLAYED, "editing"]);
  });
});
