import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { debugSubmission, NO_CONNECTION_LINE, NO_STEPS_LINE, requestDebugTrace } from "@/lib/debug/request";
import { attachPlayback, detachPlayback, usePlaybackStore } from "@/lib/stores/playback";
import { beginStepByStep, closeStepByStep, GETTING_READY_MS, goToStep, setStepPlaying, stepBy, useStepStore } from "@/lib/stores/stepByStep";
import type { RunSubmissionV2 } from "@/lib/runner/contract";
import { SUM_THE_ROW_CODE, SUM_THE_ROW_TRACE } from "@/tests/fixtures/stepByStepSumTheRow";

const LAST: RunSubmissionV2 = { v: 2, mode: "run", objectiveId: "sum-the-row", wrapper: "strategy-body", files: [{ name: "Strategy.java", content: SUM_THE_ROW_CODE }], save: null };

/** A replay of 10 frames that records where it was moved. */
function fakeReplay(frameCount: number) {
  const moves: number[] = [];
  const target = { frameCount, index: -1, seek(index: number) { target.index = index; moves.push(index); } };
  return { target, moves };
}

function reply(body: unknown, status = 200): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
}

const okTransport = () => vi.fn(async () => reply({ status: "ok", trace: SUM_THE_ROW_TRACE }));

beforeEach(() => {
  closeStepByStep();
  detachPlayback();
});
afterEach(() => {
  vi.useRealTimers();
  closeStepByStep();
  detachPlayback();
});

describe("the debug request", () => {
  it("is the run before with the mode changed, to the run API", async () => {
    const transport = okTransport();
    const outcome = await requestDebugTrace(LAST, transport);
    expect(outcome.ok).toBe(true);
    const [url, init] = transport.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toBe("/api/run");
    expect(JSON.parse(init.body)).toEqual({ ...LAST, mode: "debug" });
    expect(debugSubmission(LAST).files).toBe(LAST.files);
  });
  it("a lost connection and a reply without steps say so in plain words", async () => {
    expect(await requestDebugTrace(LAST, async () => { throw new Error("offline"); })).toEqual({ ok: false, line: NO_CONNECTION_LINE });
    expect(await requestDebugTrace(LAST, async () => reply("<html>", 502))).toEqual({ ok: false, line: NO_STEPS_LINE });
  });
  it("a busy runner gets the kit's own line", async () => {
    const busy = { v: 2, status: "runner_busy", runId: null, objectiveId: "sum-the-row", message: "x", code: "runner-busy", meta: { engineHash: "", elapsedMs: 1, frameBytes: 0 } };
    const outcome = await requestDebugTrace(LAST, async () => reply(busy, 429));
    expect(outcome.ok).toBe(false);
  });
});

describe("the store", () => {
  it("opens on step 1 with the field at that step's frame, and goes back as well as forward", async () => {
    const { target, moves } = fakeReplay(12);
    attachPlayback(target);
    await beginStepByStep(LAST, okTransport());
    expect(useStepStore.getState().phase).toBe("open");
    expect(useStepStore.getState().index).toBe(0);
    expect(moves.at(-1)).toBe(-1);
    goToStep(6);
    expect(moves.at(-1)).toBe(SUM_THE_ROW_TRACE.steps[6]?.i);
    stepBy(-1);
    expect(useStepStore.getState().index).toBe(5);
    expect(moves.at(-1)).toBe(SUM_THE_ROW_TRACE.steps[5]?.i);
    goToStep(-4);
    expect(useStepStore.getState().index).toBe(0);
    goToStep(9999);
    expect(useStepStore.getState().index).toBe(SUM_THE_ROW_TRACE.steps.length - 1);
  });
  it("closing puts the clock back where the button found it, paused", async () => {
    const { target, moves } = fakeReplay(12);
    attachPlayback(target);
    usePlaybackStore.getState().seek(11);
    await beginStepByStep(LAST, okTransport());
    goToStep(4);
    expect(target.index).not.toBe(11);
    closeStepByStep();
    expect(target.index).toBe(11);
    expect(moves.at(-1)).toBe(11);
    expect(usePlaybackStore.getState().playing).toBe(false);
    expect(useStepStore.getState().phase).toBe("closed");
  });
  it("without a replay it still steps (the sentence and tags need none)", async () => {
    await beginStepByStep(LAST, okTransport());
    goToStep(3);
    expect(useStepStore.getState().index).toBe(3);
  });
  it("a failed request shows its note; a second press while one is out does nothing", async () => {
    await beginStepByStep(LAST, async () => reply("nope", 500));
    expect(useStepStore.getState().phase).toBe("error");
    expect(useStepStore.getState().note).toBe(NO_STEPS_LINE);
    let release: (value: Response) => void = () => undefined;
    const transport = vi.fn(() => new Promise<Response>((resolve) => { release = resolve; }));
    const first = beginStepByStep(LAST, transport);
    void beginStepByStep(LAST, transport);
    await vi.waitFor(() => expect(transport).toHaveBeenCalled()); // the request's code loads with the first press
    expect(transport).toHaveBeenCalledTimes(1);
    release(reply({ status: "ok", trace: SUM_THE_ROW_TRACE }));
    await first;
    expect(useStepStore.getState().phase).toBe("open");
  });
  it("closing while the reply is on its way drops the reply", async () => {
    let release: (value: Response) => void = () => undefined;
    const transport = vi.fn(() => new Promise<Response>((resolve) => { release = resolve; }));
    const pending = beginStepByStep(LAST, transport);
    expect(useStepStore.getState().phase).toBe("loading");
    await vi.waitFor(() => expect(transport).toHaveBeenCalled());
    closeStepByStep();
    release(reply({ status: "ok", trace: SUM_THE_ROW_TRACE }));
    await pending;
    expect(useStepStore.getState().phase).toBe("closed");
  });
  it("says it is slow after 2 seconds", async () => {
    vi.useFakeTimers();
    void beginStepByStep(LAST, () => new Promise<Response>(() => undefined));
    expect(useStepStore.getState().slow).toBe(false);
    await vi.advanceTimersByTimeAsync(GETTING_READY_MS + 10);
    expect(useStepStore.getState().slow).toBe(true);
  });
  it("Play at the last step starts from the first, and stops at the end", async () => {
    await beginStepByStep(LAST, okTransport());
    goToStep(SUM_THE_ROW_TRACE.steps.length - 1);
    setStepPlaying(true);
    expect(useStepStore.getState()).toMatchObject({ index: 0, playing: true });
    goToStep(SUM_THE_ROW_TRACE.steps.length - 1);
    expect(useStepStore.getState().playing).toBe(false);
  });
});
