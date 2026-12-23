/**
 * Everything the world stage reads from [ui]'s stores, in one place (brief-world-w4 step 0), so the tests
 * mock one module.
 */
import { useMemo } from "react";
import type { IslandId } from "@/components/world/islands/registry";
import { selectAskedTiles, selectCameraRequest, selectFieldPlot, selectFieldView, selectMapHighlight, selectWorldInsets, selectWrongTiles, useCockpitStore, type AskedTile, type CameraRequest } from "@/lib/stores/cockpit";
import {
  selectRunPhase,
  selectStageReplay,
  selectSuggestedNext,
  useSessionStore,
  type RunPhase,
  type StageReplay,
} from "@/lib/stores/session";
import { selectSkyCycle, selectSkyTime, selectSkyWeather, useSkyStore, type SkyValues } from "@/lib/stores/sky";
import type { WrongTile } from "@/lib/runner/contract";
import type { StartField } from "@/lib/sim/startField";
import type { WorldInsets } from "./insets";

/** The island the World Map lifts and rings. */
export function useStageMapHighlight(): IslandId | null {
  return useCockpitStore(selectMapHighlight);
}

/** The px of the window the docked panels cover; all zero when they float. */
export function useStageWorldInsets(): WorldInsets {
  return useCockpitStore(selectWorldInsets);
}

export function useStageSuggestedNext(): IslandId | null {
  return useSessionStore(selectSuggestedNext);
}

export function useStageRunPhase(): RunPhase {
  return useSessionStore(selectRunPhase);
}

/** The latest reply, with the island it belongs to (StageReplay.islandId): it replays there only. */
export function useStageReplay(): StageReplay {
  return useSessionStore(selectStageReplay);
}

/** The kit's latest Tour or Reset view request (and the R key); null before the first. */
export function useStageCameraRequest(): CameraRequest | null {
  return useCockpitStore(selectCameraRequest);
}

/** Whether a lesson step or challenge is open on the island: the camera holds the field close-up and never drifts. */
export function useStageFieldView(): boolean {
  return useCockpitStore(selectFieldView);
}

/** The tiles the open lesson step uses (its own field), or null for the island's whole field. */
export function useStageFieldPlot(): StartField | null {
  return useCockpitStore(selectFieldPlot);
}

/** The tiles the open lesson question names (they get the orange frame with their pair), or null. */
export function useStageAskedTiles(): ReadonlyArray<AskedTile> | null {
  return useCockpitStore(selectAskedTiles);
}

/** The tiles the last failed run got wrong, once its replay has ended (a pale frame and crop each), or null. */
export function useStageWrongTiles(): ReadonlyArray<WrongTile> | null {
  return useCockpitStore(selectWrongTiles);
}

/** The kit's Sky popover values, one object while they stay the same. */
export function useStageSky(): SkyValues {
  const time = useSkyStore(selectSkyTime);
  const cycle = useSkyStore(selectSkyCycle);
  const weather = useSkyStore(selectSkyWeather);
  return useMemo(() => ({ time, cycle, weather }), [time, cycle, weather]);
}

/** Whether the latest reply passed its objective (its verdict); false without a reply or a verdict. */
export function useStageReplyPassed(): boolean {
  return useSessionStore((state) => state.lastRun?.response.verdict?.passed === true);
}
