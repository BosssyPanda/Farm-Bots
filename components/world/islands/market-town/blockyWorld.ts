/**
 * Market Town's world on the page: turns the island worker's payload into the world's input (the light its plants read and
 * the site data the build sent) and assembles the sample's world (look-samples commit 3541bc7, blocky/islands/market/index.js,
 * with D1, D12-D15). Main thread; loaded with the block island's code, never by the worker.
 */
import { createMarketWorld, type MarketWorld, type MarketWorldInput } from "@/components/world/blocky/islands/market/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandDemo, IslandDemoHost, IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { MarketSite } from "./blockyBuild";
import { createMarketStage, isMarketWorld } from "./marketReplay";

const SITE_KEYS = ["fall", "petals", "dress"] as const;

function isMarketSite(site: unknown): site is MarketSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): MarketWorldInput {
  const { site } = payload;
  if (!isMarketSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Market Town site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as MarketWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): MarketWorld {
  return createMarketWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createMarketStage(host);
}

/** The dev page's scripted sort of the sample (its own chunk, loaded on first use). It writes to no screen: the dev page has none. */
export async function createDemo(host: IslandDemoHost): Promise<IslandDemo> {
  if (!isMarketWorld(host.world)) throw new TypeError("the Market Town demo needs the Market Town world");
  const quiet = { setLine() {}, setPhase() {}, setStatus() {}, showResults() {} };
  return host.world.createDemo({ stepOnce: host.stepOnce, ui: quiet } as { stepOnce(step: number): void });
}
