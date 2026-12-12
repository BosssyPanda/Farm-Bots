/**
 * /map (brief-ui-w2 step 5; brief-ui-w3b; brief-ui-w3d): the World Map's labels over [world]'s stage,
 * which the AppShell's world layer mounts. The island list and availability come from [world]'s
 * registry and each island's concepts from concepts.json, rendered on the server at build; the counts
 * and the suggested island come from the save in the browser (WorldMapFromSave). The save is the
 * FIXTURE kit's memory store, so the bar shows the FIXTURE chip, the line saying that progress lasts
 * for this tab only, and the save store's notices.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { FixtureChip, FixtureTabLine } from "@/components/screens/FixtureChip";
import { MAP_COPY } from "@/components/screens/map/copy";
import { WorldMapFromSave, type MapIslandFacts } from "@/components/screens/map/WorldMapFromSave";
import { SaveNotices } from "@/components/screens/save/SaveNotices";
import { listIslands } from "@/components/world/islands/registry";
import { islandAvailability } from "@/lib/ui/availability";
import { islandConceptCodes } from "@/lib/ui/concepts";

export const metadata: Metadata = { title: MAP_COPY.pageTitle };

/** SaveV2 holds no island locks yet (backend has no unlock rule), so no island is locked by progress. */
const PROGRESSION_LOCKED = false;

function mapIslands(): readonly MapIslandFacts[] {
  return listIslands().map((island) => ({
    id: island.id,
    name: island.name,
    hlOnly: island.hlOnly,
    locked: PROGRESSION_LOCKED,
    availability: islandAvailability(island),
    codes: islandConceptCodes(island.id),
  }));
}

export default function MapPage(): ReactElement {
  const bar = (
    <>
      <FixtureChip />
      <FixtureTabLine />
      <SaveNotices />
    </>
  );
  return (
    <AppShell current="map" world barContent={bar}>
      <h1 className="sr-only">{MAP_COPY.heading}</h1>
      <WorldMapFromSave islands={mapIslands()} />
    </AppShell>
  );
}
