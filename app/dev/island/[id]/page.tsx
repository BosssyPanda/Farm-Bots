/**
 * /dev/island/[id] (brief-ui-w3b addendum 2): the full island screen for any registry island,
 * whatever its availability: the top bar, the Concepts column and, later, the cockpit. The run
 * loop is tested here from now on; it is never shown to the founder, and app/dev/layout.tsx
 * answers 404 in production. Named and labelled as a dev page, like /dev/ui.
 *
 * ?arrangement=docked|floating overrides the tokens.json panel arrangement: dev pages only.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { arrangementParam } from "@/components/screens/arrangement";
import { FixtureChip } from "@/components/screens/FixtureChip";
import { ISLAND_COPY, devIslandPageTitle } from "@/components/screens/island/copy";
import { IslandScreen } from "@/components/screens/island/IslandScreen";
import { islandFromParams, type IslandParams } from "@/components/screens/island/route";
import { Badge } from "@/components/ui/Badge";
import { ISLAND_IDS } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";

interface DevIslandPageProps {
  readonly params: IslandParams;
  readonly searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

export const dynamicParams = false;

export function generateStaticParams(): { id: IslandId }[] {
  return ISLAND_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: Pick<DevIslandPageProps, "params">): Promise<Metadata> {
  const island = await islandFromParams(params);
  return { title: devIslandPageTitle(island.name), robots: { index: false, follow: false } };
}

export default async function DevIslandPage({ params, searchParams }: DevIslandPageProps): Promise<ReactElement> {
  const island = await islandFromParams(params);
  const arrangement = arrangementParam((await searchParams).arrangement);
  const chips = (
    <>
      <Badge caps={false}>{ISLAND_COPY.devPage}</Badge>
      <FixtureChip />
    </>
  );
  return <IslandScreen island={island} barContent={chips} arrangement={arrangement} />;
}
