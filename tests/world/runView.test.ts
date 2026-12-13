import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FarmModel, START_INDEX, farmModelOf } from "@/lib/sim/farmModel";
import { FREE_PLOT_START } from "@/lib/sim/types";
import {
  attachPlayback,
  detachPlayback,
  seekPlayback,
  selectCropsThisRun,
  selectRunPhase,
  useCropsThisRun,
  usePlaybackStore,
  useRunPhase,
} from "@/lib/stores/playback";
import { realHarvestRun } from "./helpers/realRuns";

afterEach(() => act(() => detachPlayback()));

function renderRunView(): { readonly phase: () => string | null; readonly crops: () => number | null } {
  const phase = renderHook(() => useRunPhase());
  const crops = renderHook(() => useCropsThisRun());
  return { phase: () => phase.result.current, crops: () => crops.result.current };
}

describe("useRunPhase and useCropsThisRun: the run's tag word and crops, read from the replay clock", () => {
  it("are null while no run is attached", () => {
    const view = renderRunView();
    expect([view.phase(), view.crops()]).toEqual([null, null]);
  });

  it("are null for the untouched free plot, which has no run", () => {
    const view = renderRunView();
    act(() => attachPlayback(new FarmModel([], FREE_PLOT_START)));
    expect([view.phase(), view.crops()]).toEqual([null, null]);
  });

  it("follow every seek of a passed run, ending on win with all six crops", () => {
    const view = renderRunView();
    act(() => attachPlayback(farmModelOf(realHarvestRun()), { passed: true }));
    expect([view.phase(), view.crops()]).toEqual([null, 0]);
    act(() => seekPlayback(1));
    expect([view.phase(), view.crops()]).toEqual(["harvest", 1]);
    act(() => seekPlayback(19));
    expect([view.phase(), view.crops()]).toEqual(["win", 6]);
    act(() => seekPlayback(4));
    expect([view.phase(), view.crops()]).toEqual(["harvest", 2]);
    act(() => seekPlayback(START_INDEX));
    expect([view.phase(), view.crops()]).toEqual([null, 0]);
  });

  it("shows no phase word at the end when the verdict is not a pass or not known", () => {
    act(() => attachPlayback(farmModelOf(realHarvestRun())));
    act(() => seekPlayback(19));
    expect([selectRunPhase(usePlaybackStore.getState()), selectCropsThisRun(usePlaybackStore.getState())]).toEqual([null, 6]);
    act(() => attachPlayback(farmModelOf(realHarvestRun()), { passed: false }));
    act(() => seekPlayback(19));
    expect(selectRunPhase(usePlaybackStore.getState())).toBeNull();
  });

  it("go back to null when the run is detached", () => {
    const view = renderRunView();
    act(() => attachPlayback(farmModelOf(realHarvestRun()), { passed: true }));
    act(() => seekPlayback(10));
    act(() => detachPlayback());
    expect([view.phase(), view.crops()]).toEqual([null, null]);
  });
});
