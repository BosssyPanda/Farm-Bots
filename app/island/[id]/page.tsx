/**
 * /island/[id] (brief-ui-w2 step 6): the island's name, goal and ring in the top
 * bar, the Concepts column, and [world]'s island scene (its empty plot: no run
 * yet). Prerendered for the 9 registry islands only; any other id answers 404.
 * Progress and concept titles are FIXTURES (lib/ui/progress.ts, lib/ui/concepts.ts),
 * so the column shows the FIXTURE chip.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { AppShell } from "@/components/screens/AppShell";
import { ConceptsPanel, type ConceptRow } from "@/components/screens/island/ConceptsPanel";
import { IslandBar } from "@/components/screens/island/IslandBar";
import { islandPageTitle } from "@/components/screens/island/copy";
import { LazyIslandScene } from "@/components/screens/island/worldScene";
import { ISLAND_IDS, getIsland, isIslandId, type IslandEntry } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { conceptTitle } from "@/lib/ui/concepts";
import { conceptStatus, islandProgress } from "@/lib/ui/progress";

interface IslandPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

/** Only the generated ids exist: anything else is a 404, not a render attempt. */
export const dynamicParams = false;

export function generateStaticParams(): { id: IslandId }[] {
  return ISLAND_IDS.map((id) => ({ id }));
}

async function islandFrom(params: IslandPageProps["params"]): Promise<IslandEntry> {
  const { id } = await params;
  if (!isIslandId(id)) notFound();
  return getIsland(id);
}

export async function generateMetadata({ params }: IslandPageProps): Promise<Metadata> {
  const island = await islandFrom(params);
  return { title: islandPageTitle(island.name) };
}

export default async function IslandPage({ params }: IslandPageProps): Promise<ReactElement> {
  const island = await islandFrom(params);
  const progress = islandProgress(island.id);
  const rows: readonly ConceptRow[] = progress.concepts.map((concept) => ({
    code: concept.code,
    title: conceptTitle(concept.code),
    status: conceptStatus(concept),
  }));
  const bar = <IslandBar name={island.name} goal={island.goal} done={progress.conceptsDone} total={progress.conceptsTotal} />;
  return (
    <AppShell fullHeight barContent={bar} contentClassName="relative flex-row">
      <ConceptsPanel rows={rows} />
      <div className="relative min-h-0 min-w-0 flex-1">
        <LazyIslandScene islandId={island.id} />
      </div>
    </AppShell>
  );
}
