/**
 * Everything the world stage reads from [ui]'s stores, in one place (brief-world-w4 step 0), so the tests
 * mock one module.
 */
import type { IslandId } from "@/components/world/islands/registry";
import { selectMapHighlight, selectWorldInsets, useCockpitStore } from "@/lib/stores/cockpit";
import {
  selectRunPhase,
  selectStageReplay,
  selectSuggestedNext,
  useSessionStore,
  type RunPhase,
  type StageReplay,
} from "@/lib/stores/session";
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

/** Whether the latest reply passed its objective (its verdict); false without a reply or a verdict. */
export function useStageReplyPassed(): boolean {
  return useSessionStore((state) => state.lastRun?.response.verdict?.passed === true);
}
