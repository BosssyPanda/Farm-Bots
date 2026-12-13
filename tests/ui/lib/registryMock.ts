/**
 * The [world] registry contract (components/world/islands/registry.ts), backed by
 * the real catalog copy, for tests that run before or without [world]'s module:
 * vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock")).
 */
import catalog from "@/fixtures/engine/first-pass/catalog.json";
import type { CatalogIsland, IslandId } from "@/fixtures/engine/first-pass/types";

interface MockIslandEntry extends CatalogIsland {
  readonly world: null;
}

const ISLANDS: readonly MockIslandEntry[] = [...catalog.islands]
  .sort((a, b) => a.order - b.order)
  .map((island) => ({ ...island, id: island.id as IslandId, world: null }));

export const ISLAND_IDS: readonly IslandId[] = ISLANDS.map((island) => island.id);

export function listIslands(): readonly MockIslandEntry[] {
  return ISLANDS;
}

export function getIsland(id: IslandId): MockIslandEntry {
  const found = ISLANDS.find((island) => island.id === id);
  if (!found) throw new RangeError(`"${id}" is not an island in the registry`);
  return found;
}

export function isIslandId(value: string): value is IslandId {
  return ISLAND_IDS.some((id) => id === value);
}
