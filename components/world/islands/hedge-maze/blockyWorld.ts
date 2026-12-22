/**
 * Hedge Maze's world on the page: turns the island worker's payload into the world's input (the light its plants read and the site
 * data the build sent) and assembles the sample's world (look-samples commit 59f111a, blocky/islands/hedge/index.js, with D1, D12-D14,
 * D19, D20). Main thread; loaded with the block island's code, never by the worker.
 */
import { createHedgeWorld, type HedgeWorld, type HedgeWorldInput } from "@/components/world/blocky/islands/hedge/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { HedgeSite } from "./blockyBuild";
import { createHedgeStage } from "./hedgeReplay";

const SITE_KEYS = ["fall", "lampPosts", "isletGlows", "clutter"] as const;

function isHedgeSite(site: unknown): site is HedgeSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): HedgeWorldInput {
  const { site } = payload;
  if (!isHedgeSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Hedge Maze site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as HedgeWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): HedgeWorld {
  return createHedgeWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createHedgeStage(host);
}
