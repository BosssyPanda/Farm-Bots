/**
 * The island worker's entry (port plan must-have 1). Started by spawnIslandWorker() in islandWorkerClient.ts;
 * it holds every island's block build (no three) and answers build requests until the page stops it.
 */
import { BLOCKY_BUILDERS } from "@/components/world/islands/blockyBuilders";
import { buildIslandPayload } from "./islandPayload";
import { installIslandWorker, scopePortOf, type DedicatedScopeLike } from "./islandWorkerScope";

installIslandWorker(scopePortOf(self as unknown as DedicatedScopeLike), (request) => buildIslandPayload(request, BLOCKY_BUILDERS));
