import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RUN_TIMER_STEP_MS, useRunElapsedMs, useRunState, type FrameScheduler } from "@/lib/ui/loop";
import type { RunSubmissionV2, SubmitResult } from "@/lib/ui/runTypes";
import { manualKit } from "./lib/runFixtures";

const SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "first-sprout",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: "" }],
  save: null,
};

interface ManualFrames extends FrameScheduler {
  /** Runs every frame callback waiting now. */
  readonly step: () => void;
  readonly waiting: () => number;
}

function manualFrames(): ManualFrames {
  const callbacks = new Map<number, () => void>();
  let last = 0;
  return {
    request: (callback) => {
      last += 1;
      callbacks.set(last, callback);
      return last;
    },
    cancel: (handle) => {
      callbacks.delete(handle);
    },
    step: () => {
      const due = [...callbacks.values()];
      callbacks.clear();
      due.forEach((callback) => callback());
    },
    waiting: () => callbacks.size,
  };
}

function submit(submitted: { current: SubmitResult | null }, run: () => SubmitResult): void {
  act(() => {
    submitted.current = run();
  });
}

describe("the loop's hooks", () => {
  it("useRunState follows the controller with useSyncExternalStore: idle, running, then done", async () => {
    const manual = manualKit();
    const { result } = renderHook(() => useRunState(manual.kit.controller));
    expect(result.current).toEqual({ phase: "idle" });
    const submitted: { current: SubmitResult | null } = { current: null };
    submit(submitted, () => manual.kit.controller.submit(SUBMISSION));
    expect(result.current.phase).toBe("running");
    await act(async () => {
      manual.release();
      if (submitted.current?.accepted) await submitted.current.ended;
    });
    expect(result.current.phase).toBe("done");
  });

  it("useRunElapsedMs reads RunRunning.elapsedMs() from its own frame loop, in tenths, and stops with the run", async () => {
    let now = 1_000;
    const manual = manualKit(() => now);
    const frames = manualFrames();
    const { result } = renderHook(() => useRunElapsedMs(useRunState(manual.kit.controller), frames));
    expect(result.current).toBeNull();
    expect(frames.waiting()).toBe(0);
    const submitted: { current: SubmitResult | null } = { current: null };
    submit(submitted, () => manual.kit.controller.submit(SUBMISSION));
    expect(result.current).toBe(0);
    now += 1_234;
    act(() => frames.step());
    expect(result.current).toBe(1_200);
    now += 50;
    act(() => frames.step());
    expect(result.current).toBe(1_200);
    now += RUN_TIMER_STEP_MS;
    act(() => frames.step());
    expect(result.current).toBe(1_300);
    await act(async () => {
      manual.release();
      if (submitted.current?.accepted) await submitted.current.ended;
    });
    expect(result.current).toBeNull();
    expect(frames.waiting()).toBe(0);
  });
});
