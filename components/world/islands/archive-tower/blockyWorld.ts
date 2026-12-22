/**
 * Archive Tower's world on the page: turns the island worker's payload into the world's input (the light its plants read and the site data the
 * build sent) and assembles the sample's world (look-samples commit 8a8aeba, blocky/islands/archive/index.js, with D1, D12-D14, D18, D19, D22-D24,
 * D26). Main thread; loaded with the block island's code, never by the worker.
 */
import { createArchiveWorld, type ArchiveWorld, type ArchiveWorldInput } from "@/components/world/blocky/islands/archive/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { ArchiveSite } from "./blockyBuild";
import { createArchiveStage } from "./archiveReplay";

const SITE_KEYS = ["fall", "tealGlows", "hanging", "crowns", "isletGlows", "isletTealGlows", "clutter", "ledger"] as const;

function isArchiveSite(site: unknown): site is ArchiveSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): ArchiveWorldInput {
  const { site } = payload;
  if (!isArchiveSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Archive Tower site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as ArchiveWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): ArchiveWorld {
  return createArchiveWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createArchiveStage(host);
}
