/**
 * The Observatory's world on the page: turns the island worker's payload into the world's input (the light its plants read and the site
 * data the build sent) and assembles the sample's world (look-samples commit 17ecbbc, blocky/islands/observatory/index.js, with D1, D12,
 * D14, D16, D17, D19). Main thread; loaded with the block island's code, never by the worker.
 */
import { createObservatoryWorld, type ObservatoryWorld, type ObservatoryWorldInput } from "@/components/world/blocky/islands/observatory/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { ObservatorySite } from "./blockyBuild";
import { createObservatoryStage, isObservatoryWorld } from "./observatoryReplay";

const SITE_KEYS = ["fallBox", "lensGlints", "landmarkAt", "mastCell", "stageAnchors", "modelLight", "isletNames", "isletGlows"] as const;

function isObservatorySite(site: unknown): site is ObservatorySite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): ObservatoryWorldInput {
  const { site } = payload;
  if (!isObservatorySite(site)) throw new TypeError(`island "${payload.islandId}" sent no Observatory site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as ObservatoryWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): ObservatoryWorld {
  return createObservatoryWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createObservatoryStage(host);
}

export { isObservatoryWorld };
