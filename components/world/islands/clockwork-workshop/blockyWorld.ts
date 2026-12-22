/**
 * Clockwork Workshop's world on the page: turns the island worker's payload into the world's input (the light its plants read and the
 * site data the build sent) and assembles the world (look-samples commit b452884, blocky/islands/clockwork/index.js, option B, with
 * D1, D12, D14, D15, D18 and CW2 to CW4). Main thread; loaded with the block island's code, never by the worker.
 */
import { createClockworkWorld, type ClockworkWorld, type ClockworkWorldInput } from "@/components/world/blocky/islands/clockwork/world.mjs";
import type { WorldContext } from "@/components/world/blocky/world.mjs";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandStage, IslandStageHost, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { ClockworkSite } from "./blockyBuild";
import { createClockworkStage } from "./clockworkReplay";

const SITE_KEYS = ["slag", "slagBox", "landmarkLift", "hangingGears", "rail", "mice", "isletDress"] as const;

function isClockworkSite(site: unknown): site is ClockworkSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function worldInputOf(payload: IslandPayload, options: IslandWorldOptions): ClockworkWorldInput {
  const { site } = payload;
  if (!isClockworkSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Clockwork Workshop site (${SITE_KEYS.join(", ")})`);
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
  } as unknown as ClockworkWorldInput;
}

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): ClockworkWorld {
  return createClockworkWorld(ctx, worldInputOf(payload, options));
}

export function createStage(host: IslandStageHost): IslandStage {
  return createClockworkStage(host);
}
