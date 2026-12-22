/**
 * The island worker's entry (port plan must-have 1). Started by spawnIslandWorker() in islandWorkerClient.ts;
 * it answers build requests (no three) until the page stops it, loading the block build of only the island asked for.
 */
import { loadIslandBuilder } from "@/components/world/islands/blockyBuilders";
import { buildIslandPayload } from "./islandPayload";
import { installIslandWorker, scopePortOf, type DedicatedScopeLike } from "./islandWorkerScope";

installIslandWorker(scopePortOf(self as unknown as DedicatedScopeLike), async (request) => {
  const builder = await loadIslandBuilder(request.islandId);
  return buildIslandPayload(request, { [request.islandId]: builder });
});
