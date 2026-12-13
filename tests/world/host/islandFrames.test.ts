import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { hasLiveWork, useIslandFrames, type FramedRuntime } from "@/components/world/host/islandFrames";
import type { CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";

interface Props {
  readonly runtime: FramedRuntime | null;
  readonly request: CameraRequest | null;
  readonly reduced: boolean;
  readonly sky?: SkyValues | null;
  readonly clock?: object | null;
}

function setup(initial: Props) {
  const invalidate = vi.fn();
  const view = renderHook((props: Props) => useIslandFrames(props.runtime, invalidate, { cameraRequest: props.request, sky: props.sky ?? null, clock: props.clock ?? null, reduced: props.reduced }), { initialProps: initial });
  return { invalidate, view };
}

function fakeRuntime() {
  const takes: Array<{ request: CameraRequest | null; reduced: boolean }> = [];
  const skies: Array<{ values: SkyValues; reduced: boolean }> = [];
  const runtime: FramedRuntime = {
    cameraRequest: (request, reduced) => {
      takes.push({ request, reduced });
    },
    applySky: (values, reduced) => {
      skies.push({ values, reduced });
    },
  };
  return { runtime, takes, skies };
}

describe("frames for the block island on the demand-driven canvas", () => {
  it("under reduced motion and with no input, asks for a frame once the island is built", () => {
    const { invalidate, view } = setup({ runtime: null, request: null, reduced: true });
    expect(invalidate).not.toHaveBeenCalled();
    view.rerender({ runtime: fakeRuntime().runtime, request: null, reduced: true });
    expect(invalidate).toHaveBeenCalled();
  });

  it("hands each Tour or Reset request to the runtime, then asks for a frame", () => {
    const { runtime, takes } = fakeRuntime();
    const { invalidate, view } = setup({ runtime, request: null, reduced: true });
    invalidate.mockClear();
    const reset: CameraRequest = { kind: "reset", id: 1 };
    view.rerender({ runtime, request: reset, reduced: true });
    expect(takes.at(-1)).toEqual({ request: reset, reduced: true });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("hands each Sky change to the runtime, then asks for a frame, under either motion setting", () => {
    const { runtime, skies } = fakeRuntime();
    const golden: SkyValues = { time: "golden", cycle: false, weather: "clear" };
    const { invalidate, view } = setup({ runtime, request: null, reduced: false, sky: golden });
    expect(skies.at(-1)).toEqual({ values: golden, reduced: false });
    invalidate.mockClear();
    const night: SkyValues = { ...golden, time: "night" };
    view.rerender({ runtime, request: null, reduced: false, sky: night });
    expect(skies.at(-1)).toEqual({ values: night, reduced: false });
    expect(invalidate).toHaveBeenCalledTimes(1);
    invalidate.mockClear();
    const rain: SkyValues = { ...night, weather: "rain" };
    view.rerender({ runtime, request: null, reduced: true, sky: rain });
    expect(skies.at(-1)).toEqual({ values: rain, reduced: true });
    expect(invalidate).toHaveBeenCalled();
  });

  it("asks for a frame when the replay clock changes, as when the replay goes away after a run", () => {
    const { runtime } = fakeRuntime();
    const run = {};
    const { invalidate, view } = setup({ runtime, request: null, reduced: true, clock: run });
    invalidate.mockClear();
    view.rerender({ runtime, request: null, reduced: true, clock: {} });
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it("counts a live tween or a scheduled callback as motion, and dead ones as done", () => {
    expect(hasLiveWork({ items: [] }, { items: [] })).toBe(false);
    expect(hasLiveWork({ items: [{ dead: true }] }, { items: [] })).toBe(false);
    expect(hasLiveWork({ items: [{ dead: true }] }, { items: [{ dead: false }] })).toBe(true);
  });
});
