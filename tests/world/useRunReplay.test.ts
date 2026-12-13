import { act, render, renderHook } from "@testing-library/react";
import { Component, createElement, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readHandoffEnvelope } from "@/app/dev/playback/envelopes";
import { buildRunReplay, useRunReplay, type RunReplay } from "@/components/world/run/useRunReplay";
import { FarmModelError, START_INDEX } from "@/lib/sim/farmModel";
import { FREE_PLOT_START, type ReplayRun } from "@/lib/sim/types";
import { detachPlayback, pausePlayback, usePlaybackStore } from "@/lib/stores/playback";
import type { ReplayRunPart } from "@/lib/ui/runTypes";

/** Envelope 1 (16 frames) with the free-plot start, as backend's M1 step 6 replies will carry it. */
function envelopeOneRun(): ReplayRun {
  const run = readHandoffEnvelope("1-ok-mix").run;
  if (run === null) throw new Error("envelope 1 has a run");
  return { ...run, start: FREE_PLOT_START };
}

/** Animation frames run only when a test steps them, at 16 ms apart. */
function manualFrames(): { readonly step: (count: number) => void } {
  let queue = new Map<number, FrameRequestCallback>();
  let next = 1;
  let now = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback): number => {
    queue.set(next, callback);
    next += 1;
    return next - 1;
  });
  vi.stubGlobal("cancelAnimationFrame", (handle: number): void => {
    queue.delete(handle);
  });
  return {
    step: (count) => {
      for (let frame = 0; frame < count; frame += 1) {
        const due = queue;
        queue = new Map();
        now += 16;
        act(() => due.forEach((callback) => callback(now)));
      }
    },
  };
}

interface Props {
  readonly run: ReplayRun | null;
  readonly runKey: string;
  readonly autoplay: boolean;
}

const useReplay = ({ run, runKey, autoplay }: Props): RunReplay => useRunReplay(run, runKey, autoplay);

class Boundary extends Component<{ readonly children?: ReactNode; readonly onError: (error: unknown) => void }, { readonly failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { readonly failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    this.props.onError(error);
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

function Replayer({ run }: { readonly run: ReplayRun }): ReactElement {
  useRunReplay(run, "bad", false);
  return createElement("output");
}

beforeEach(() => {
  detachPlayback();
});

afterEach(() => {
  pausePlayback();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useRunReplay: the models", () => {
  it("replays the untouched free plot when nothing ran", () => {
    const { result } = renderHook(useReplay, { initialProps: { run: null, runKey: "none", autoplay: false } });
    expect(result.current.start).toEqual(FREE_PLOT_START);
    expect(result.current.key).toBe("none");
    expect(result.current.clock.plot).toEqual({ width: 12, height: 8 });
    expect(result.current.clock.frameCount).toBe(0);
    expect(result.current.display).not.toBe(result.current.clock);
  });

  it("builds both models from the run's frames and start", () => {
    const run = envelopeOneRun();
    const { result } = renderHook(useReplay, { initialProps: { run, runKey: "reply-1", autoplay: false } });
    expect(result.current.clock.frameCount).toBe(16);
    expect(result.current.display.frameCount).toBe(16);
    expect(result.current.start).toBe(run.start);
  });

  it("keeps the same models for the same key, even for a new copy of the run, and rebuilds for a new key", () => {
    const run = envelopeOneRun();
    const { result, rerender } = renderHook(useReplay, { initialProps: { run, runKey: "reply-1", autoplay: false } });
    const first = result.current;
    rerender({ run: { ...run }, runKey: "reply-1", autoplay: true });
    expect(result.current.clock).toBe(first.clock);
    expect(result.current.display).toBe(first.display);
    rerender({ run, runKey: "reply-2", autoplay: false });
    expect(result.current.clock).not.toBe(first.clock);
    expect(result.current.key).toBe("reply-2");
  });

  it("accepts [qa]'s ReplayRunPart as it is", () => {
    expect(buildRunReplay(envelopeOneRun() satisfies ReplayRun, "k").clock.frameCount).toBe(16);
    const accepts = (run: ReplayRunPart): ReplayRun => run;
    expect(typeof accepts).toBe("function");
  });
});

describe("useRunReplay: the playback store", () => {
  it("attaches the store to the clock while mounted and detaches on unmount", () => {
    const { result, unmount } = renderHook(useReplay, { initialProps: { run: envelopeOneRun(), runKey: "reply-1", autoplay: false } });
    expect(usePlaybackStore.getState().target).toBe(result.current.clock);
    expect(usePlaybackStore.getState().frameIndex).toBe(START_INDEX);
    expect(usePlaybackStore.getState().playing).toBe(false);
    unmount();
    expect(usePlaybackStore.getState().target).not.toBe(result.current.clock);
    expect(usePlaybackStore.getState().frameCount).toBe(0);
  });

  it("plays from the start when autoplay is on and the key changes, and its frame loop moves the clock", () => {
    const frames = manualFrames();
    const run = envelopeOneRun();
    const { result, rerender } = renderHook(useReplay, { initialProps: { run, runKey: "reply-1", autoplay: true } });
    expect(usePlaybackStore.getState().playing).toBe(true);
    frames.step(120);
    const played = usePlaybackStore.getState().frameIndex;
    expect(played).toBeGreaterThan(START_INDEX);
    rerender({ run, runKey: "reply-2", autoplay: true });
    expect(usePlaybackStore.getState().target).toBe(result.current.clock);
    expect(usePlaybackStore.getState().frameIndex).toBe(START_INDEX);
    expect(usePlaybackStore.getState().playing).toBe(true);
  });

  it("stays paused at the start without autoplay, and its frame loop stops when the clock pauses", () => {
    const frames = manualFrames();
    renderHook(useReplay, { initialProps: { run: envelopeOneRun(), runKey: "reply-1", autoplay: false } });
    frames.step(30);
    expect(usePlaybackStore.getState().frameIndex).toBe(START_INDEX);
  });
});

describe("useRunReplay: a malformed run", () => {
  it("throws its typed FarmModelError for the error boundary instead of drawing a repaired replay", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const run = envelopeOneRun();
    const offPlot: ReplayRun = { ...run, start: { ...run.start, width: 2 } };
    const caught: unknown[] = [];
    const onError = (error: unknown): void => {
      caught.push(error);
    };
    render(createElement(Boundary, { onError }, createElement(Replayer, { run: offPlot })));
    expect(caught[0]).toBeInstanceOf(FarmModelError);
    expect(() => buildRunReplay(offPlot, "bad")).toThrow(FarmModelError);
  });
});
