/**
 * GATE (brief-ui-w5-kitprep item 4): the islands whose /dev/island page shows the Foreman's kit over the
 * world in place of the old island screen. Home Farm only until its availability flips (step 3).
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";

export const KIT_ISLAND_IDS: readonly IslandId[] = ["home-farm"];

export function hasKitScreen(id: IslandId): boolean {
  return KIT_ISLAND_IDS.includes(id);
}
