/**
 * The small win of a right answer in a Java lesson step (design.md change 7: "Bossy does what the answer says, with a few sparkles
 * and 1 hop"). The lesson screen fires it at the moment it says RIGHT; the island's stage plays it (components/world/host/smallWin.ts):
 * one hop and a ring of sparkles, on the named tile or round Bossy. Each win has its own id, so a stage plays it once. The screen
 * clears it when the player leaves the step or runs again. With motion turned down nothing fires: no hop, no sparkles.
 */
import { create } from "zustand";
import { selectMotionOverride, useSettingsStore } from "@/lib/stores/settings";
import { reducedMotionQuery, resolveMotionPolicy } from "@/lib/ui/motionPolicy";

/** A tile of the step's field: column x, row y. */
export interface WinTile {
  readonly x: number;
  readonly y: number;
}

export interface StepWin {
  readonly id: number;
  /** The tile the sparkles rise on, or null: round Bossy, where he stands. */
  readonly tile: WinTile | null;
  /** The right answers in a row, 1 to 5: more sparkles for each (lib/stores/rightRow.ts). */
  readonly row: number;
}

export interface StepWinState {
  /** The win to play, or null: none (or it was cleared). */
  readonly win: StepWin | null;
}

let wins = 0;

export const useStepWin = create<StepWinState>()(() => ({ win: null }));

/** Whether motion is turned down now (the in-game setting, else the OS), read outside React. */
export function motionIsReduced(): boolean {
  return resolveMotionPolicy(selectMotionOverride(useSettingsStore.getState()), reducedMotionQuery()?.matches ?? false) === "reduce";
}

/** Plays a win now; false (and nothing plays) when motion is turned down. */
export function fireStepWin(tile: WinTile | null, row = 1): boolean {
  if (motionIsReduced()) return false;
  wins += 1;
  useStepWin.setState({ win: { id: wins, tile, row } });
  return true;
}

/** Stops the win and takes it off the store: Bossy comes down at once. */
export function clearStepWin(): void {
  if (useStepWin.getState().win !== null) useStepWin.setState({ win: null });
}
