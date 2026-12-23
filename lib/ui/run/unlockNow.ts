/**
 * Opens a challenge's Show me in the save although no 2 runs were wrong: Bossy helps somebody who sat still (lib/ui/stuck.ts). Its own file,
 * loaded at that moment: the rules of the save behind it are 12 KB, and the island page must not carry them in its first load.
 */
import { unlockSolution } from "@/lib/game/progress";
import { act, type RunKit } from "./runKit";

export function unlockNow(kit: RunKit, objectiveId: string): void {
  act(kit.saveStore, (save) => unlockSolution(save, kit.registry, objectiveId, Date.now()));
}
