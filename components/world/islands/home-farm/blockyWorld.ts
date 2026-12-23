/**
 * Home Farm's world on the page: turns the island worker's payload into world.mjs's input (the light its plants
 * read, the run's plot tilled as a field pad) and assembles the sample's world (look-samples commit 6362a5d,
 * blocky/index.js, with D1). Main thread; loaded with the block island's code, never by the worker.
 */
import { createWorld, type BlockyWorld, type WorldContext, type WorldField, type WorldInput, type WorldPointer } from "@/components/world/blocky/world.mjs";
import { replayWorldOf } from "@/components/world/host/blockyReplay";
import { fieldPadLayout, meshFieldPad } from "@/components/world/host/fieldPad";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import type { IslandDemo, IslandDemoHost, IslandStage, IslandStageHost, IslandWorld, IslandWorldOptions } from "@/components/world/host/islandScene";
import { lightProbeOf } from "@/components/world/host/lightProbe";
import { createReplayDriver } from "@/components/world/host/replayDriver";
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

/** The host hands the stage the world this module made; a crop field is what its replay plays on. */
function isHomeFarmWorld(world: IslandWorld): world is BlockyWorld {
  return "crops" in world && "setField" in world;
}

/**
 * Home Farm's stage: the run's frames on the crop field (host/replayDriver.ts). The field is re-laid when a run's plot
 * differs from the one it has. A method challenge's reply: Bossy's arms come down, nothing else moves. Back to ready (the
 * replay gone after a run): Bossy's arms come down and the camera returns to the hero pose, a cut under reduced motion.
 */
export function createStage(host: IslandStageHost): IslandStage {
  const { ctx, world, payload } = host;
  if (!isHomeFarmWorld(world)) throw new TypeError(`island "${payload.islandId}" gave the Home Farm stage a world without a crop field`);
  const field = ctx.field;
  if (field === undefined) throw new Error("the world wrote no field, so a run has nowhere to play");
  const setPlot = (plot: PlotSize): void => {
    if (field.cols !== plot.width || field.rows !== plot.height) world.setField(fieldOf(payload, plot));
  };
  const onReady = (reduced: boolean): void => {
    host.resetVictory();
    host.returnToHero(reduced);
  };
  const driver = createReplayDriver(replayWorldOf({ bus: host.bus, world, field, setPlot, onIdle: () => host.resetVictory(), onReady }));
  const site = siteOf(payload);
  return {
    sync: (clock, _reply, now, reduced, call) => driver.sync(clock, now, reduced, call),
    busy: false,
    wholeField: () => setPlot({ width: site.field.cols, height: site.field.rows }),
  };
}

/** The look sample's scripted run on the crop field (dev pages only); its code loads on first use. */
export async function createDemo(host: IslandDemoHost): Promise<IslandDemo> {
  const field = host.ctx.field;
  if (field === undefined) throw new Error("the world wrote no field, so the demo has nowhere to plant");
  if (!isHomeFarmWorld(host.world)) throw new TypeError("the Home Farm demo needs a world with a crop field");
  const { createDemo: create } = await import("@/components/world/blocky/shared/demo.mjs");
  return create({ bus: host.ctx.bus, field, world: host.world, stepOnce: host.stepOnce });
}
