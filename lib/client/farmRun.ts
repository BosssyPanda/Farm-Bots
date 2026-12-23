/*
 * The save store's action for a finished farm run (lib/game/farm.ts): `store.update(farmRunAction(...))`. It never throws; a
 * reply for a field that is not the saved one any more keeps only the program text. The outcome of the run (coins paid, first
 * harvests) is handed to `onOutcome` once, for the screen's reward moment.
 */

import { applyFarmRunResponse } from "@/lib/game/farm";
import type { FarmRunOutcome } from "@/lib/game/coins";
import type { RunResponseV2 } from "@/lib/runner/contract";
import type { Save, SavedCode } from "@/lib/save/types";

export function farmRunAction(
  response: RunResponseV2,
  program: SavedCode,
  now: number,
  offsetMinutes: number,
  startTick: number | undefined = undefined,
  onOutcome: (outcome: FarmRunOutcome | null) => void = () => undefined,
): (save: Save) => Save {
  return (save) => {
    const written = applyFarmRunResponse(save, response, program, now, offsetMinutes, startTick);
    if (!written.ok) {
      return save;
    }
    onOutcome(written.value.outcome);
    return written.value.save;
  };
}
