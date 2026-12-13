/**
 * GATE (brief-ui-w5-kitprep item 4; Update 5 item 3): the islands whose page shows the Foreman's kit over the
 * world in place of the old island screen, on the live kit at /island/<id> and on the FIXTURE kit at
 * /dev/island/<id>. lib/ui/availability.ts opens these islands on the map. Home Farm only.
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";

export const KIT_ISLAND_IDS: readonly IslandId[] = ["home-farm"];

export function hasKitScreen(id: IslandId): boolean {
  return KIT_ISLAND_IDS.includes(id);
}
