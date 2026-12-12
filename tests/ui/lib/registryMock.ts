/**
 * The [world] registry contract (components/world/islands/registry.ts), backed by
 * the real catalog copy, for tests that run before or without [world]'s module:
 * vi.mock("@/components/world/islands/registry", () => import("./lib/registryMock")).
 *
 * Its `availability` mirrors [world]'s field: every island is "coming-soon", today's
 * ruling, unless a test makes some playable with setPlayable() (undo with
 * resetAvailability()).
 */
import catalog from "@/fixtures/engine/first-pass/catalog.json";
import type { CatalogIsland, IslandId } from "@/fixtures/engine/first-pass/types";
import type { IslandAvailability } from "@/lib/ui/availability";

interface MockIslandEntry extends CatalogIsland {
  readonly world: null;
  readonly availability: IslandAvailability;
}

const ISLANDS: readonly CatalogIsland[] = [...catalog.islands]
  .sort((a, b) => a.order - b.order)
  .map((island) => ({ ...island, id: island.id as IslandId }));
const playable = new Set<IslandId>();

export const ISLAND_IDS: readonly IslandId[] = ISLANDS.map((island) => island.id);

export function setPlayable(...ids: readonly IslandId[]): void {
  for (const id of ids) playable.add(id);
}

export function resetAvailability(): void {
  playable.clear();
}

function entry(island: CatalogIsland): MockIslandEntry {
  return { ...island, world: null, availability: playable.has(island.id) ? "playable" : "coming-soon" };
}

export function listIslands(): readonly MockIslandEntry[] {
  return ISLANDS.map(entry);
}

export function getIsland(id: IslandId): MockIslandEntry {
  const found = ISLANDS.find((island) => island.id === id);
  if (!found) throw new RangeError(`"${id}" is not an island in the registry`);
  return entry(found);
}

export function isIslandId(value: string): value is IslandId {
  return ISLAND_IDS.some((id) => id === value);
}
