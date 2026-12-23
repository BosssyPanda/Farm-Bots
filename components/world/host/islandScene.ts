/**
 * An island as data for the blocky host (coordinator, 13 Dec): each island brings its own build, camera poses,
 * opening time of day with its preset order, screen text and a stage module, so a new island plugs in without host
 * changes and the host names no island. The hooks are the ones look-samples commit aca2f84 adds (rig.setIsland, the
 * timeofday order argument, ui.setIsland), shaped for the game:
 * - `camera`: the island's pose tables for the rig (shared/camera.mjs RigIsland); omitted, the rig has Home Farm's.
 * - `sky`: the opening time of day and the order the day cycle walks.
 * - `screen`: the words the island shows (its signs), as data for whatever draws them (runtime.screen).
 * - `world`: the island's world code, its own chunk, with its stage: `createReplay` (how a run's frames play on it)
 *   and optionally `createDemo` (the dev page's scripted run).
 * components/world/islands/README.md is the recipe for adding an island.
 */
import type { Rig, RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { Emitter, Timeline, Tweens } from "@/components/world/blocky/shared/util.mjs";
import type { BlockyWorld, WorldContext, WorldPointer } from "@/components/world/blocky/world.mjs";
import type { PlotSize, ReplayRun } from "@/lib/sim/types";
import type { SqlStageView } from "@/lib/stores/sqlStage";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";

/** The times of day the host knows: the store's four, "morning", which only an island that opens on it uses (Market Town), and the lights the islands bring (Harbor Warehouse, Hedge Maze, the Observatory's night and dawn, Windmill Works' dusk and windy afternoon, Clockwork Workshop's copper dusk and cold night). */
export const SKY_TIMES: ReadonlyArray<PresetName> = Object.freeze(["golden", "morning", "blue", "obsNight", "obsDawn", "day", "dusk", "night", "verdant", "silver", "mill_dusk", "mill_wind", "copper", "coldnight", "lh_teal"]);
type SkyTime = PresetName;
import type { IslandPayload } from "./islandPayload";
import type { ReplayClock } from "./replayDriver";
import type { StripPlace } from "./stripDecision";

export interface IslandSky {
  /** The time of day the island opens on. */
  readonly opening: SkyTime;
  /** The order the day cycle walks the presets (look-samples commit 6362a5d, shared/timeofday.js CYCLE). */
  readonly order: ReadonlyArray<SkyTime>;
}

export interface IslandWorldOptions {
  /** The run's plot, tilled from the field's north-west corner; null tills the island's whole fenced field (Home Farm). */
  readonly plot: PlotSize | null;
  /** The cursor in NDC, written by the host. */
  readonly pointer: WorldPointer;
}

/** What the host reads from, and frees of, any island's world; Home Farm's `BlockyWorld` is one (it adds its crop field). */
export type IslandWorld = Pick<BlockyWorld, "name" | "bossy" | "roots" | "applyEnv" | "update" | "dispose" | "inventory"> & Partial<Pick<BlockyWorld, "harvesting">>;

/** The visible case of the reply on show: what a method challenge's run carries beyond its frames (contract v2 `run.call`, `run.start`). */
export type IslandReply = Pick<ReplayRun, "start" | "call" | "frames">;

/** What an island's stage may use: the host's own parts, never a way to name another island. */
export interface IslandStageHost {
  readonly ctx: WorldContext;
  readonly world: IslandWorld;
  readonly payload: IslandPayload;
  readonly rig: Rig;
  readonly bus: Emitter;
  readonly tweens: Tweens;
  readonly timeline: Timeline;
  /** Cancels a victory loop waiting or under way and lowers Bossy's arms (a new run, back to ready). */
  resetVictory(): void;
  /** The camera goes home to the hero pose: the rig's move, or a cut under reduced motion. */
  returnToHero(reduced: boolean): void;
}

/** How a run's frames play on an island (components/world/host/replayDriver.ts is Home Farm's). */
export interface IslandStage {
  /** Each drawn frame, before the world updates: brings the island to the clock's frame. `now` is the world clock in seconds. */
  sync(clock: ReplayClock, reply: IslandReply | null, now: number, reduced: boolean, call: boolean): void;
  /** True while the stage still has motion to play after the clock stopped (it keeps frames coming). */
  readonly busy: boolean;
  /** A database task's picture (lib/stores/sqlStage.ts): null when no task is open. Only islands that show one have it (Archive Tower). */
  showSql?(view: SqlStageView | null, reduced: boolean): void;
  /** Lays the island's whole field again, whatever plot the last run left: the player's own farm stands on all of it. Only Home Farm has one. */
  wholeField?(): void;
}

/** The dev page's scripted run: it plays the look sample's demo, never player code. */
export interface IslandDemo {
  run(): void;
  update(dt: number): void;
  readonly running: boolean;
  length: number;
}

export interface IslandDemoHost {
  readonly ctx: WorldContext;
  readonly world: IslandWorld;
  stepOnce(step: number): void;
}

/** The island's world code, loaded on the main thread with the block island's chunk. */
export interface IslandWorldModule {
  createIslandWorld(ctx: WorldContext, payload: IslandPayload, options: IslandWorldOptions): IslandWorld;
  /** How a run plays on this island. */
  createStage(host: IslandStageHost): IslandStage;
  /** The dev page's scripted run, loaded on first use; absent: the island has none. */
  createDemo?(host: IslandDemoHost): Promise<IslandDemo>;
}

/** The words an island shows on its signs (look-samples commit 3541bc7, blocky/islands/market/screen.js, without the sample's clipboard code). */
export interface IslandScreen {
  readonly kicker: string;
  readonly name: string;
  readonly objective: string;
  readonly hint: string;
  readonly file: string;
  /** The Sky popover's buttons for this island, the first being its opening light. */
  readonly times: ReadonlyArray<{ readonly value: SkyTime; readonly label: string }>;
}

export interface IslandScene {
  readonly id: string;
  /** The block build's seed, sent to the island worker with the island id. */
  readonly seed: number;
  readonly sky: IslandSky;
  /** The island's pose tables; omitted, the rig has Home Farm's. */
  readonly camera?: RigIsland;
  /** The island's signs; omitted, the page's own words stand. */
  readonly screen?: IslandScreen;
  /**
   * Where the host stands the lesson strip (components/world/host/lessonStrip.ts) while a lesson step is open: the corner of its
   * tile (0, 0) in metres and the ground height. Flat, free, near the island's stage; room for 10 x 1 tiles (the Observatory also 6 x 10).
   * Omitted: the island has its own field (Home Farm) and no strip.
   */
  readonly strip?: StripPlace;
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

function checkCamera(id: string, camera: RigIsland | undefined): void {
  if (camera === undefined) return;
  const poses = camera.poses;
  if (poses !== undefined && poses.hero === undefined) throw new IslandSceneError(id, "its camera poses have no hero pose");
  const known = new Set(Object.keys(poses ?? { hero: 1, windmill: 1, under: 1, waterfall: 1, wide: 1 }));
  const unknown = (camera.tour ?? []).filter((name) => !known.has(name) && name !== "field");
  if (unknown.length > 0) throw new IslandSceneError(id, `its camera tour names poses it has not got: ${unknown.join(", ")}`);
}

function checkScreen(id: string, screen: IslandScreen | undefined, sky: IslandSky): void {
  if (screen === undefined) return;
  for (const [key, value] of Object.entries({ kicker: screen.kicker, name: screen.name, objective: screen.objective, hint: screen.hint, file: screen.file })) {
    if (value.trim() === "") throw new IslandSceneError(id, `its screen text "${key}" is empty`);
  }
  const known = new Set<string>(SKY_TIMES);
  const unknown = screen.times.filter((time) => !known.has(time.value));
  if (unknown.length > 0) throw new IslandSceneError(id, `its screen lists unknown times of day ${unknown.map((time) => time.value).join(", ")}`);
  if (screen.times.length === 0 || screen.times[0].value !== sky.opening) throw new IslandSceneError(id, `its screen's first time of day must be its opening light, ${sky.opening}`);
}

/** Returns the scene unchanged, or throws naming the island and the problem. */
export function checkIslandScene(scene: IslandScene): IslandScene {
  if (scene.id === "") throw new IslandSceneError(scene.id, "the island has no id");
  if (!Number.isSafeInteger(scene.seed)) throw new IslandSceneError(scene.id, `seed ${scene.seed} is not a whole number`);
  if (typeof scene.world !== "function") throw new IslandSceneError(scene.id, "it has no world loader");
  checkSky(scene.id, scene.sky);
  checkCamera(scene.id, scene.camera);
  checkScreen(scene.id, scene.screen, scene.sky);
  return scene;
}
