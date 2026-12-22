/**
 * Signal Lighthouse's world on the page: turns the island worker's payload into the world's input (the light its plants read and the site
 * data the build sent) and assembles the sample's world (look-samples commit 012bd1c, blocky/islands/lighthouse/index.js, with D1, D12,
 * D14-D16, D24-D27). Main thread; loaded with the block island's code, never by the worker.
 */
import { createLighthouseWorld, type LighthouseWorld, type LighthouseWorldInput } from "@/components/world/blocky/islands/lighthouse/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { LighthouseSite } from "./blockyBuild";
import { createLighthouseStage, isLighthouseWorld } from "./lighthouseReplay";

const SITE_KEYS = ["fall", "deck", "tower", "moving", "hover", "isletNames", "isletBells"] as const;

function isLighthouseSite(site: unknown): site is LighthouseSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): LighthouseWorldInput {
  const { site } = payload;
  if (!isLighthouseSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Signal Lighthouse site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as LighthouseWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): LighthouseWorld {
  return createLighthouseWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createLighthouseStage(host);
}

export { isLighthouseWorld };
