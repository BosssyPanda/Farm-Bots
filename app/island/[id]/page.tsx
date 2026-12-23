/**
 * /island/[id] (brief-ui-w2 step 6; brief-ui-w3b addendum 1; brief-ui-w5-kitprep Update 5 item 3): an island
 * with a game screen (components/screens/kitIsland/kitIslands.ts: the islands with a 3D world in the game) shows
 * the Foreman's kit over its world, with real runs through /api/run on the live kit, when this deployment lets
 * players in (lib/ui/openIslands.ts decides on the server: on production only an island whose island.json says live;
 * in development and previews every island with a game screen); any other island gets the coming-soon view over
 * the map. Prerendered for the 9 registry islands only; any other id answers 404. The full screen for any
 * island lives at /dev/island/[id], never shown to the founder.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { ComingSoonView } from "@/components/screens/island/ComingSoonView";
import { islandPageTitle } from "@/components/screens/island/copy";
import { IslandScreen } from "@/components/screens/island/IslandScreen";
import { islandFromParams, type IslandParams } from "@/components/screens/island/route";
import { KitIslandPage } from "@/components/screens/kitIsland/KitIslandPage";
import { ChainGate } from "@/components/screens/island/ChainGate";
import { ChainNote } from "@/components/screens/island/ChainNote";
import { ISLAND_IDS, listIslands } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { isComingSoon } from "@/lib/ui/availability";
import { challengeParamOf, stepParamOf } from "@/lib/ui/kit/challengeParam";
import { islandAnswers } from "@/lib/ui/islandAnswers";
import { islandCards } from "@/lib/ui/islandCards";
import { islandLessons } from "@/lib/ui/islandLessons";
import { islandSql } from "@/lib/ui/sqlLessons";
import { chainOn, openIslandIds } from "@/lib/ui/openIslands";

interface IslandPageProps {
  readonly params: IslandParams;
  /** Read only for the kit's ?challenge= (it makes the route dynamic, so a reload draws that challenge with no swap). */
  readonly searchParams?: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}

/** Only the generated ids exist: anything else is a 404, not a render attempt. */
export const dynamicParams = false;

export function generateStaticParams(): { id: IslandId }[] {
  return ISLAND_IDS.map((id) => ({ id }));
}

export async function generateMetadata({ params }: IslandPageProps): Promise<Metadata> {
  const island = await islandFromParams(params);
  return { title: islandPageTitle(island.name) };
}

export default async function IslandPage({ params, searchParams }: IslandPageProps): Promise<ReactElement> {
  const island = await islandFromParams(params);
  const open = openIslandIds();
  if (isComingSoon(island, open)) return <ComingSoonView island={island} />;
  if (open.includes(island.id)) {
    // The island's database topics (Archive Tower) join its lessons and challenges, in the order the content tool writes.
    const sql = await islandSql(island.id);
    const lessons = { ...(await islandLessons(island.id)), ...sql.lessons };
    const page = <KitIslandPage island={island} kitKind="live" lessons={lessons} cards={await islandCards(island.id)} answers={await islandAnswers(island.id)} sqlChallenges={sql.challenges} challengeParam={challengeParamOf(await searchParams)} stepParam={stepParamOf(await searchParams)} />;
    // The public site: an island after the first opens by the chain, so the page waits for the save (ChainGate).
    const before = listIslands()[listIslands().findIndex((entry) => entry.id === island.id) - 1];
    if (!chainOn() || before === undefined) return page;
    return (
      <ChainGate islandId={island.id} closed={<ComingSoonView island={island} note={<ChainNote islandId={island.id} previousName={before.name} />} />}>
        {page}
      </ChainGate>
    );
  }
  return <IslandScreen island={island} />;
}
