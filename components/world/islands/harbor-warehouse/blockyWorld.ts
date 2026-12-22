/**
 * Harbor Warehouse's world on the page: turns the island worker's payload into the world's input (the light its plants
 * read and the site data the build sent) and assembles the sample's world (look-samples commit 587a904,
 * blocky/islands/harbor/index.js, with DH3 to DH10). Main thread; loaded with the block island's code, never by the worker.
 */
import { createHarborWorld, type HarborWorld, type HarborWorldInput } from "@/components/world/blocky/islands/harbor/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandDemo, IslandDemoHost, IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { HarborSite } from "./blockyBuild";
import { createHarborStage, isHarborWorld } from "./harborReplay";

const SITE_KEYS = ["plan", "partAnchors", "boatSlots", "creatureSpots", "clutter", "buoyLamps", "lampPosts", "fallBox", "buoyCalls", "isletGlows", "light"] as const;

function isHarborSite(site: unknown): site is HarborSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): HarborWorldInput {
  const { site } = payload;
  if (!isHarborSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Harbor Warehouse site (${SITE_KEYS.join(", ")})`);
  const { island } = payload;
  return {
    island: {
      solid: island.solid,
      water: island.water,
      bits: island.bits,
      light: lightProbeOf(island),
      anchors: island.anchors,
      glows: island.glows,
      inventory: island.inventory,
    },
    islets: payload.islets.map((islet) => ({ solid: islet.solid, water: islet.water, bits: islet.bits, light: lightProbeOf(islet), at: islet.at, fallBox: islet.fallBox })),
    site,
    pointer: options.pointer,
  } as unknown as HarborWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): HarborWorld {
  return createHarborWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createHarborStage(host);
}

/** The dev page's scripted run of the sample (its own chunk, loaded on first use). It writes to no screen: the dev page has none. */
export async function createDemo(host: IslandDemoHost): Promise<IslandDemo> {
  if (!isHarborWorld(host.world)) throw new TypeError("the Harbor Warehouse demo needs the Harbor Warehouse world");
  const quiet = { setLine() {}, setPhase() {}, setStatus() {}, showResults() {} };
  return host.world.createDemo({ stepOnce: host.stepOnce, ui: quiet } as { stepOnce(step: number): void });
}
