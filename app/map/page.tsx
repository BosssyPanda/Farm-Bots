/**
 * /map (brief-ui-w2 step 5; brief-ui-w3b): the World Map's labels over [world]'s stage, which the
 * AppShell's world layer mounts. The island list and availability come from [world]'s registry
 * and the progress from the FIXTURE accessor (lib/ui/progress.ts), so the bar shows the FIXTURE
 * chip. Rendered on the server at build; only plain island facts reach the client.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { FixtureChip } from "@/components/screens/FixtureChip";
import { MAP_COPY } from "@/components/screens/map/copy";
import { WorldMapScreen, type MapIsland } from "@/components/screens/map/WorldMapScreen";
import { listIslands } from "@/components/world/islands/registry";
import { islandAvailability } from "@/lib/ui/availability";
import { getProgress, islandProgress } from "@/lib/ui/progress";

export const metadata: Metadata = { title: MAP_COPY.pageTitle };

function mapIslands(): readonly MapIsland[] {
  return listIslands().map((island) => {
    const progress = islandProgress(island.id);
    return {
      id: island.id,
      name: island.name,
      hlOnly: island.hlOnly,
      locked: progress.locked,
      availability: islandAvailability(island),
      done: progress.conceptsDone,
      total: progress.conceptsTotal,
    };
  });
}

export default function MapPage(): ReactElement {
  return (
    <AppShell current="map" world barContent={<FixtureChip />}>
      <h1 className="sr-only">{MAP_COPY.heading}</h1>
      <WorldMapScreen islands={mapIslands()} suggested={getProgress().suggestedNext} />
    </AppShell>
  );
}
