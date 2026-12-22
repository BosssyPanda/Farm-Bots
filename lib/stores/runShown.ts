/**
 * "The run has been shown" (design.md change 7): the replay stands on its last frame and the island's stage has
 * finished its motion (or SHOWN_MAX_SECONDS have passed). The island host marks the replay it has shown; everything
 * that tells the ending (win camera, fireworks, the board's stamp, the verdict line, the results sheet) waits for it.
 * Keyed by the replay's clock object, so a new run starts unshown without a reset.
 */
import { create } from "zustand";

/** The most the ending waits for the stage's motion. */
export const SHOWN_MAX_SECONDS = 6;

interface RunShownState {
  readonly shown: object | null;
}

export const useRunShownStore = create<RunShownState>()(() => ({ shown: null }));

/** The host: the stage has shown the run on this replay clock. */
export function markRunShown(clock: object): void {
  useRunShownStore.setState({ shown: clock });
}

export function isRunShown(clock: object): boolean {
  return useRunShownStore.getState().shown === clock;
}
