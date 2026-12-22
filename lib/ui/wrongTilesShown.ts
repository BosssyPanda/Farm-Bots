/**
 * When the tiles a wrong run missed show on the island (founder pick 2026-12-22, "Frame plus crop. It stays until the
 * player changes the code or presses Run"): once the run's replay has ended, and for as long as the code is still the code
 * that ran. Pressing Run starts a new run, which clears them; opening a hint or the results card changes nothing here.
 */
import type { WrongTile } from "@/lib/runner/contract";

export interface WrongTilesInput {
  /** The failed run's tiles (engine run.wrongTiles), null for none. */
  readonly tiles: ReadonlyArray<WrongTile> | null;
  /** The run's replay has ended (or it had none to play). */
  readonly replayEnded: boolean;
  /** The code the run was sent with, null when no run has settled. */
  readonly ranCode: string | null;
  /** The code in the editor now. */
  readonly nowCode: string | null;
}

/** The tiles to draw now, or null. */
export function wrongTilesShown({ tiles, replayEnded, ranCode, nowCode }: WrongTilesInput): ReadonlyArray<WrongTile> | null {
  if (tiles === null || !replayEnded || ranCode === null || ranCode !== nowCode) return null;
  return tiles;
}
