/**
 * Home Farm's world on the page: turns the island worker's payload into world.mjs's input (the light its plants
 * read, the run's plot tilled as a field pad) and assembles the sample's world (look-samples commit 6362a5d,
 * blocky/index.js, with D1). Main thread; loaded with the block island's code, never by the worker.
 */
import { createWorld, type BlockyWorld, type WorldContext, type WorldField, type WorldInput, type WorldPointer } from "@/components/world/blocky/world.mjs";
import { fieldPadLayout, meshFieldPad } from "@/components/world/host/fieldPad";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import type { PlotSize } from "@/lib/sim/types";
import type { HomeFarmSite } from "./blockyBuild";

const SITE_KEYS = ["field", "fall", "petals", "coop", "fieldLayer"] as const;

function isHomeFarmSite(site: unknown): site is HomeFarmSite {
  return typeof site === "object" && site !== null && SITE_KEYS.every((key) => key in site);
}

function siteOf(payload: IslandPayload): HomeFarmSite {
  const site = payload.site;
  if (!isHomeFarmSite(site)) throw new TypeError(`island "${payload.islandId}" sent no Home Farm site (${SITE_KEYS.join(", ")})`);
  return site;
}

/** The run's plot tilled from the fenced field's north-west corner: the crop field, its frame and the soil pad. */
export function fieldOf(payload: IslandPayload, plot: PlotSize): WorldField {
  const site = siteOf(payload);
  const layout = fieldPadLayout(site.field, plot);
  return { crop: layout.cropField, ctx: layout.ctxField, pad: meshFieldPad(layout, site.fieldLayer) };
}

/** The world's input from the payload; `plot` null tills the island's whole fenced field. */
export function worldInputOf(payload: IslandPayload, plot: PlotSize | null, pointer: WorldPointer): WorldInput {
  const site = siteOf(payload);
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
      fall: site.fall,
      petals: site.petals,
      coop: site.coop,
    },
    islets: payload.islets.map((islet) => ({ solid: islet.solid, water: islet.water, bits: islet.bits, light: lightProbeOf(islet), at: islet.at, fallBox: islet.fallBox })),
    field: fieldOf(payload, plot ?? { width: site.field.cols, height: site.field.rows }),
    pointer,
  };
}

/** The field the island opens with (main.js first state): ripe rows at the back, then sprouts, then bare soil. */
const OPENING_FIELD = "mixed";

export function createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): BlockyWorld {
  const world = createWorld(ctx, worldInputOf(payload, options.plot, options.pointer));
  world.presetField(OPENING_FIELD);
  return world;
}
