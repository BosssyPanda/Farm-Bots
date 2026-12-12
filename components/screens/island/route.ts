/**
 * The island id from a route's params, for /island/[id] and /dev/island/[id]: one of the 9
 * registry islands, anything else a 404 rather than a render attempt.
 */
import { notFound } from "next/navigation";
import { getIsland, isIslandId, type IslandEntry } from "@/components/world/islands/registry";

export type IslandParams = Promise<{ readonly id: string }>;

export async function islandFromParams(params: IslandParams): Promise<IslandEntry> {
  const { id } = await params;
  if (!isIslandId(id)) notFound();
  return getIsland(id);
}
