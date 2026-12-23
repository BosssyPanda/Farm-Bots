/**
 * The islands a player may enter on this deployment, for SERVER code only (AppShell, the map page, the island
 * pages): it reads VERCEL_ENV, which the browser does not have, so a browser caller would see "not production"
 * and open everything. The result is plain data (`OpenIslands`) that the server hands down to the client parts
 * (the world stage). The rule is lib/ui/availability.ts; the `live` flags come from the slim generated registry
 * (lib/content/registry.generated.json, from each content/islands/<id>/island.json, which stays as it is).
 * tests/ui/openIslands.test.ts keeps client modules from importing this file.
 */
import { KIT_ISLAND_IDS } from "@/components/screens/kitIsland/kitIslands";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import registryJson from "@/lib/content/registry.generated.json";
import { openKitIslands, type OpenIslands } from "./availability";

interface RegistryIsland {
  readonly id: string;
  readonly live: boolean;
}

const REGISTRY_ISLANDS: readonly RegistryIsland[] = (registryJson as unknown as { islands: readonly RegistryIsland[] }).islands;

/** The deployment's environment variables, as process.env gives them. */
export type DeploymentEnv = Readonly<Record<string, string | undefined>>;

/**
 * The islands every save keeps open on this deployment whatever its progress: all the open ones on any copy that is
 * not the public site (so a pass there counts), none on the public site, where only the chain opens islands
 * (lib/game/islands.ts). Server code only, like openIslandIds.
 */
export function alwaysOpenIslandIds(env: DeploymentEnv = process.env, registry: readonly RegistryIsland[] = REGISTRY_ISLANDS): OpenIslands {
  return env.VERCEL_ENV === "production" ? [] : openIslandIds(env, registry);
}

/** True on the public site (VERCEL_ENV exactly "production"): islands open by the chain there, never by this copy's own list. */
export function chainOn(env: DeploymentEnv = process.env): boolean {
  return env.VERCEL_ENV === "production";
}

/** The islands with a game screen that are open here (see availability.ts). Throws for a game-screen island the registry lacks. */
export function openIslandIds(env: DeploymentEnv = process.env, registry: readonly RegistryIsland[] = REGISTRY_ISLANDS): OpenIslands {
  const live = new Map(registry.map((island) => [island.id, island.live === true]));
  return openKitIslands(KIT_ISLAND_IDS, { production: env.VERCEL_ENV === "production", live: (id: IslandId) => live.get(id) });
}
