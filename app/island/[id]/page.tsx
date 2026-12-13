/**
 * /island/[id] (brief-ui-w2 step 6; brief-ui-w3b addendum 1; brief-ui-w5-kitprep Update 5 item 3): Home
 * Farm shows the Foreman's kit over its world, with real runs through /api/run on the live kit (the gate
 * is components/screens/kitIsland/kitIslands.ts); a coming-soon island, every other island today, gets
 * the coming-soon view over the map; a playable one would get the full island screen. Prerendered for the
 * 9 registry islands only; any other id answers 404. The full screen for any island lives at
 * /dev/island/[id], never shown to the founder.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { ComingSoonView } from "@/components/screens/island/ComingSoonView";
import { islandPageTitle } from "@/components/screens/island/copy";
import { IslandScreen } from "@/components/screens/island/IslandScreen";
import { islandFromParams, type IslandParams } from "@/components/screens/island/route";
import { KitIslandPage } from "@/components/screens/kitIsland/KitIslandPage";
import { hasKitScreen } from "@/components/screens/kitIsland/kitIslands";
import { ISLAND_IDS } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { isComingSoon } from "@/lib/ui/availability";
import { boardVariantOf } from "@/lib/ui/kit/board";
import { challengeParamOf } from "@/lib/ui/kit/challengeParam";

interface IslandPageProps {
  readonly params: IslandParams;
  /**
   * Read only for the kit's ?challenge= (it makes the route dynamic, so a reload draws that challenge with no swap)
   * and the results board trial's ?board= (lib/ui/kit/board.ts; off unless it reads exactly stage or sheet).
   */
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
  if (hasKitScreen(island.id)) {
    const query = await searchParams;
    return <KitIslandPage island={island} kitKind="live" challengeParam={challengeParamOf(query)} boardVariant={boardVariantOf(query)} />;
  }
  return isComingSoon(island) ? <ComingSoonView island={island} /> : <IslandScreen island={island} />;
}
