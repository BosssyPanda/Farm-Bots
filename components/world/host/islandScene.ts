/**
 * An island as data for the blocky host (coordinator, 13 Dec): each island brings its own build, camera poses,
 * opening time of day with its preset order, screen text and an optional stage module, so a new island plugs in
 * without host changes and the host names no island. Today: the build seed, the sky and the world factory. The
 * camera, the screen text and the stage follow, shaped to the hooks look-samples commit aca2f84 adds
 * (rig.setIsland, the timeofday order argument, ui.setIsland).
 */
import type { BlockyWorld, WorldContext, WorldField, WorldPointer } from "@/components/world/blocky/world.mjs";
import type { PlotSize } from "@/lib/sim/types";
import { SKY_TIMES, type SkyTime } from "@/lib/stores/sky";
import type { IslandPayload } from "./islandPayload";

export interface IslandSky {
  /** The time of day the island opens on. */
  readonly opening: SkyTime;
  /** The order the day cycle walks the presets (look-samples commit 6362a5d, shared/timeofday.js CYCLE). */
  readonly order: ReadonlyArray<SkyTime>;
}

export interface IslandWorldOptions {
  /** The run's plot, tilled from the field's north-west corner; null tills the island's whole fenced field. */
  readonly plot: PlotSize | null;
  /** The cursor in NDC, written by the host. */
  readonly pointer: WorldPointer;
}

/** The island's world code, loaded on the main thread with the block island's chunk. */
export interface IslandWorldModule {
  createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): BlockyWorld;
  /** The field for another plot (the run's), for the world's setField. */
  fieldOf(payload: IslandPayload, plot: PlotSize): WorldField;
}

export interface IslandScene {
  readonly id: string;
  /** The block build's seed, sent to the island worker with the island id. */
  readonly seed: number;
  readonly sky: IslandSky;
  /** Loads the island's world code (its own chunk). */
  readonly world: () => Promise<IslandWorldModule>;
}

export class IslandSceneError extends Error {
  constructor(islandId: string, problem: string) {
    super(`island "${islandId}": ${problem}`);
    this.name = "IslandSceneError";
  }
}

function checkSky(id: string, sky: IslandSky): void {
  const known = new Set<string>(SKY_TIMES);
  const unknown = [sky.opening, ...sky.order].filter((time) => !known.has(time));
  if (unknown.length > 0) throw new IslandSceneError(id, `unknown times of day ${unknown.join(", ")} (known: ${SKY_TIMES.join(", ")})`);
  if (sky.order.length === 0) throw new IslandSceneError(id, "the day cycle has no presets");
  if (new Set(sky.order).size !== sky.order.length) throw new IslandSceneError(id, `the day cycle repeats a preset (${sky.order.join(", ")})`);
  if (!sky.order.includes(sky.opening)) throw new IslandSceneError(id, `it opens on ${sky.opening}, which its day cycle never reaches`);
}

/** Returns the scene unchanged, or throws naming the island and the problem. */
export function checkIslandScene(scene: IslandScene): IslandScene {
  if (scene.id === "") throw new IslandSceneError(scene.id, "the island has no id");
  if (!Number.isSafeInteger(scene.seed)) throw new IslandSceneError(scene.id, `seed ${scene.seed} is not a whole number`);
  if (typeof scene.world !== "function") throw new IslandSceneError(scene.id, "it has no world loader");
  checkSky(scene.id, scene.sky);
  return scene;
}
