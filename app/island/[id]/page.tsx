/**
 * /island/[id] (brief-ui-w2 step 6; brief-ui-w3b addendum 1): a coming-soon island, which today
 * is every island, gets the coming-soon view over the map; a playable one gets the full island
 * screen. Prerendered for the 9 registry islands only; any other id answers 404. The full screen
 * for any island lives at /dev/island/[id], never shown to the founder.
 */
import type { Metadata } from "next";
import type { ReactElement } from "react";
import { ComingSoonView } from "@/components/screens/island/ComingSoonView";
import { islandPageTitle } from "@/components/screens/island/copy";
import { IslandScreen } from "@/components/screens/island/IslandScreen";
import { islandFromParams, type IslandParams } from "@/components/screens/island/route";
import { ISLAND_IDS } from "@/components/world/islands/registry";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { isComingSoon } from "@/lib/ui/availability";

interface IslandPageProps {
  readonly params: IslandParams;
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

export default async function IslandPage({ params }: IslandPageProps): Promise<ReactElement> {
  const island = await islandFromParams(params);
  return isComingSoon(island) ? <ComingSoonView island={island} /> : <IslandScreen island={island} />;
}
