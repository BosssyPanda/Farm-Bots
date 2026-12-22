/**
 * /dev/island/[id] (brief-ui-w3b addendum 2): the full island screen for any registry island,
 * whatever its availability. Home Farm shows the Foreman's kit over its world, with runs from the
 * FIXTURE transport (brief-ui-w5-kitprep item 4; the gate is components/screens/kitIsland/kitIslands.ts);
 * the other islands keep the top bar and the Concepts column. app/dev/layout.tsx answers 404 in
 * production. Named and labelled as a dev page, like /dev/ui.
 *
 * ?arrangement=docked|floating overrides the tokens.json panel arrangement: dev pages only.
 * ?challenges=<island> holds that island's challenges over this island's world (the kit's file tabs, pictured before the world exists).
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { arrangementParam } from "@/components/screens/arrangement";
import { FixtureChip } from "@/components/screens/FixtureChip";
import { ISLAND_COPY, devIslandPageTitle } from "@/components/screens/island/copy";
import { IslandScreen } from "@/components/screens/island/IslandScreen";
import { islandFromParams, type IslandParams } from "@/components/screens/island/route";
import { KitIslandPage } from "@/components/screens/kitIsland/KitIslandPage";
import { hasKitScreen } from "@/components/screens/kitIsland/kitIslands";
import { Badge } from "@/components/ui/Badge";
import { ISLAND_IDS, isIslandId } from "@/components/world/islands/registry";
import { islandCards } from "@/lib/ui/islandCards";
import { challengeParamOf } from "@/lib/ui/kit/challengeParam";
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
  const query = await searchParams;
  const arrangement = arrangementParam(query.arrangement);
  const from = typeof query.challenges === "string" && isIslandId(query.challenges) ? query.challenges : undefined;
  if (hasKitScreen(island.id)) return <KitIslandPage island={island} kitKind="fixture" cards={await islandCards(from ?? island.id)} challengeParam={challengeParamOf(query)} arrangement={arrangement} challengesFrom={from} />;
  const chips = (
    <>
      <Badge caps={false}>{ISLAND_COPY.devPage}</Badge>
      <FixtureChip />
    </>
  );
  return <IslandScreen island={island} barContent={chips} arrangement={arrangement} />;
}
