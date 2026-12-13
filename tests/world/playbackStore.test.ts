import { act, render, screen } from "@testing-library/react";
import { Fragment, Profiler, createElement, type ProfilerOnRenderCallback, type ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readHandoffEnvelope, type HandoffEnvelopeName } from "@/app/dev/playback/envelopes";
import { FarmModel, START_INDEX } from "@/lib/sim/farmModel";
import { FREE_PLOT_START } from "@/lib/sim/types";
import {
  PAGE_RENDER_INTERVAL_MS,
  advancePlayback,
  attachPlayback,
  detachPlayback,
  pausePlayback,
  playPlayback,
  seekPlayback,
  selectFrameCount,
  selectFrameIndex,
  selectPlaying,
  selectSpeed,
  selectTarget,
  setPlaybackSpeed,
  skipPlaybackToEnd,
  stepPlayback,
  usePlaybackPage,
  usePlaybackStore,
} from "@/lib/stores/playback";

/** One animation frame at 60 Hz, rounded down to whole milliseconds. */
const FRAME_MS = 16;
const SECOND_MS = 1_000;

function modelOf(name: HandoffEnvelopeName): FarmModel {
  const run = readHandoffEnvelope(name).run;
  if (run === null) throw new Error(`${name} has no run`);
  return new FarmModel(run.frames, FREE_PLOT_START);
}

// No JSX in tests/world: tsconfig sets "jsx": "preserve" and Vitest's transform follows it.
function ThrottledProbe(): ReactElement {
  const frameIndex = usePlaybackPage(selectFrameIndex);
  return createElement("output", { "data-testid": "throttled" }, frameIndex);
}

function UnthrottledProbe(): ReactElement {
  const frameIndex = usePlaybackStore(selectFrameIndex);
  return createElement("output", { "data-testid": "unthrottled" }, frameIndex);
}

/** Records the fake-clock time of every update commit of the wrapped tree. */
function commitRecorder(): { readonly times: number[]; readonly onRender: ProfilerOnRenderCallback } {
  const times: number[] = [];
  const onRender: ProfilerOnRenderCallback = (_id, phase) => {
    if (phase !== "mount") times.push(Date.now());
  };
  return { times, onRender };
}

beforeEach(() => {
  vi.useFakeTimers();
  detachPlayback();
});

afterEach(() => {
  detachPlayback();
  vi.useRealTimers();
});

describe("playback store", () => {
  it("starts with nothing attached: no frames, paused at the plot start, 1x", () => {
    const state = usePlaybackStore.getState();
    expect([selectFrameIndex(state), selectFrameCount(state), selectPlaying(state), selectSpeed(state)]).toEqual([
      START_INDEX,
      0,
      false,
      1,
    ]);
  });

  it("drives the attached model through play, seek, step, skip and speed", () => {
    const model = modelOf("1-ok-mix");
    attachPlayback(model);
    expect(usePlaybackStore.getState().frameCount).toBe(16);
    playPlayback();
    advancePlayback(150);
    expect([usePlaybackStore.getState().frameIndex, model.index]).toEqual([0, 0]);
    seekPlayback(9);
    expect([usePlaybackStore.getState().frameIndex, model.index, usePlaybackStore.getState().playing]).toEqual([
      9,
      9,
      true,
    ]);
    stepPlayback(-1);
    expect([usePlaybackStore.getState().frameIndex, usePlaybackStore.getState().playing]).toEqual([8, false]);
    setPlaybackSpeed(4);
    skipPlaybackToEnd();
    expect([model.index, usePlaybackStore.getState().speed]).toEqual([15, 4]);
  });

  it("exposes the same actions on the store state", () => {
    attachPlayback(modelOf("1-ok-mix"));
    usePlaybackStore.getState().play();
    expect(usePlaybackStore.getState().playing).toBe(true);
    usePlaybackStore.getState().pause();
    usePlaybackStore.getState().seek(3);
    usePlaybackStore.getState().step(1);
    expect(usePlaybackStore.getState().frameIndex).toBe(4);
    usePlaybackStore.getState().skipToEnd();
    expect(usePlaybackStore.getState().frameIndex).toBe(15);
  });

  it("keeps the chosen speed when another replay is attached, and detaching leaves no frames", () => {
    attachPlayback(modelOf("1-ok-mix"));
    setPlaybackSpeed(8);
    attachPlayback(modelOf("2-watch-heavy"));
    expect([usePlaybackStore.getState().speed, usePlaybackStore.getState().frameCount]).toEqual([8, 5]);
    detachPlayback();
    expect([usePlaybackStore.getState().frameCount, usePlaybackStore.getState().frameIndex]).toEqual([0, START_INDEX]);
    expect(() => seekPlayback(0)).toThrow(RangeError);
  });

  it("names the attached replay, so a page can tell whether the clock is on its own model", () => {
    const model = modelOf("1-ok-mix");
    attachPlayback(model);
    expect(selectTarget(usePlaybackStore.getState())).toBe(model);
    detachPlayback();
    expect(selectTarget(usePlaybackStore.getState())).not.toBe(model);
    expect(selectTarget(usePlaybackStore.getState()).frameCount).toBe(0);
  });

  it("stops a replaced model from moving the store", () => {
    const first = modelOf("1-ok-mix");
    attachPlayback(first);
    playPlayback();
    attachPlayback(modelOf("2-watch-heavy"));
    advancePlayback(150);
    expect([first.index, usePlaybackStore.getState().frameIndex]).toEqual([START_INDEX, START_INDEX]);
  });
});

describe("playback store: re-render budget", () => {
  it("re-renders a page component at most twice per second during 8x playback; the frame loop sees every frame", () => {
    attachPlayback(modelOf("5-frames-truncated"));
    const throttled = commitRecorder();
    const unthrottled = commitRecorder();
    render(
      createElement(
        Fragment,
        null,
        createElement(Profiler, { id: "page", onRender: throttled.onRender }, createElement(ThrottledProbe)),
        createElement(Profiler, { id: "direct", onRender: unthrottled.onRender }, createElement(UnthrottledProbe)),
      ),
    );
    act(() => {
      setPlaybackSpeed(8);
      playPlayback();
    });
    const start = Date.now();
    throttled.times.length = 0;
    unthrottled.times.length = 0;
    const seenByLoop = new Set<number>([usePlaybackStore.getState().frameIndex]);
    for (let elapsed = 0; elapsed < 10 * SECOND_MS; elapsed += FRAME_MS) {
      act(() => {
        vi.advanceTimersByTime(FRAME_MS);
        advancePlayback(FRAME_MS);
      });
      seenByLoop.add(usePlaybackStore.getState().frameIndex);
    }

    const perSecond = Array.from({ length: 10 }, (_, second) =>
      throttled.times.filter((time) => time - start >= second * SECOND_MS && time - start < (second + 1) * SECOND_MS)
        .length,
    );
    expect(Math.max(...perSecond)).toBeLessThanOrEqual(2);
    expect(throttled.times.length).toBeGreaterThanOrEqual(18);
    expect(unthrottled.times.length).toBeGreaterThan(500);
    expect(usePlaybackStore.getState().frameIndex).toBe(532);
    expect(seenByLoop.size).toBe(534);
    expect(Math.min(...seenByLoop)).toBe(START_INDEX);

    act(() => {
      vi.advanceTimersByTime(PAGE_RENDER_INTERVAL_MS);
    });
    expect(screen.getByTestId("throttled").textContent).toBe("532");
  });

  it("shows user actions on the page at once, even mid-playback", () => {
    attachPlayback(modelOf("5-frames-truncated"));
    render(createElement(ThrottledProbe));
    act(() => {
      playPlayback();
    });
    for (let i = 0; i < 20; i += 1) {
      act(() => {
        vi.advanceTimersByTime(FRAME_MS);
        advancePlayback(FRAME_MS);
      });
    }
    act(() => {
      pausePlayback();
    });
    expect(screen.getByTestId("throttled").textContent).toBe(String(usePlaybackStore.getState().frameIndex));
    act(() => {
      seekPlayback(4321);
    });
    expect(screen.getByTestId("throttled").textContent).toBe("4321");
  });
});
