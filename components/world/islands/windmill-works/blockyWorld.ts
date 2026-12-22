/**
 * Windmill Works' world on the page: turns the island worker's payload into the world's input (the light its plants read and the
 * site data the build sent) and assembles the sample's world (look-samples commit 9f34654, blocky/islands/windmill/index.js, with
 * D1, D12, D14, D15, D18, D20-D22). Main thread; loaded with the block island's code, never by the worker.
 */
import { createWindmillWorld, type WindmillWorld, type WindmillWorldInput } from "@/components/world/blocky/islands/windmill/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { WindmillSite } from "./blockyBuild";
import { createMillStage } from "./millReplay";

const SITE_KEYS = ["fall", "chimneys", "sparks", "isletGlows", "lit", "stageLight", "towerOrigin"] as const;

function isWindmillSite(site: unknown): site is WindmillSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): WindmillWorldInput {
  const { site } = payload;
  if (!isWindmillSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Windmill Works site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as WindmillWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): WindmillWorld {
  return createWindmillWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createMillStage(host);
}
