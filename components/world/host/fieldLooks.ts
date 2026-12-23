/**
 * The two looks the founder picked for the field in use (2026-12-22), drawn over whatever field the island has now:
 * - Numbers plus frames: wooden pegs with the column numbers along the near edge and the row numbers at the west edge, and
 *   an orange frame with its number pair on each tile the open question names (the stage passes `asked`, from the step's own
 *   answer choices, and nothing once the step is solved).
 * - Frame plus crop: after a run that did not pass, once its replay has ended, a pale frame and a see-through crop on each
 *   tile the run got wrong (the stage passes `wrong`, the engine's run.wrongTiles); Bossy shrugs once. They stay until the
 *   screen sends none (the player changed the code or pressed Run).
 * The field comes from `ctx.field` each frame (place, size and ground height `y`), so a lesson strip or a re-laid plot works the
 * same; nothing is drawn while no field is in use, and everything is freed with the island.
 */
import { createShrug, type Shrug } from "@/components/world/blocky/shared/bossyShrug.mjs";
import { createMissedMarks, type MissedMarks } from "@/components/world/blocky/shared/tileMissed.mjs";
import { buildFieldNumbers, buildPairs } from "@/components/world/blocky/shared/tileNumbers.mjs";
import type { Tweens } from "@/components/world/blocky/shared/util.mjs";
import { toGeometry } from "@/components/world/blocky/voxels.mjs";
import type { BlockyMaterials } from "@/components/world/blocky/materials.mjs";
import type { WrongTile } from "@/lib/runner/contract";
import { Group, Mesh } from "three";
import type { Material, Object3D, Scene } from "three";
import { CROP_BOXES } from "@/components/world/blocky/farm/models.mjs";
import { cropStage } from "@/lib/sim/crops";
import type { StartCrop } from "@/lib/sim/startField";
import type { ReplayClock } from "./replayDriver";

/** The crop models' last stage. */
const RIPE = 3;

/** The field the island has now: its north-west corner in metres, its size in tiles, and its ground height. */
export interface LooksField {
  readonly x0: number;
  readonly z0: number;
  readonly cols: number;
  readonly rows: number;
  readonly y?: number;
  /** The field paints its own numbers (the lesson strip's planter box): the looks lay no pegs. */
  readonly ownNumbers?: boolean;
}

/** A tile the open question names (column x, row y). */
export interface AskedTile {
  readonly x: number;
  readonly y: number;
}

/** What the stage tells the looks, each time any of it changes. */
export interface LooksInput {
  /** A lesson step or a challenge is open on a farm field. */
  readonly inUse: boolean;
  readonly asked: ReadonlyArray<AskedTile> | null;
  readonly wrong: ReadonlyArray<WrongTile> | null;
  /** No run is on the field, so Bossy stands where he started, on (0, 0) (he hovers while tiles are framed). */
  readonly resting: boolean;
  /** The crops that stand on the field before a run (the step's or the challenge's own field); null for none. */
  readonly standing: ReadonlyArray<StartCrop> | null;
  /** The run on the field, its clock moved by the playback; null for none. */
  readonly run: Pick<ReplayClock, "frameCount" | "index" | "tick" | "droneX" | "droneY" | "tileAt"> | null;
}

export interface FieldLooks {
  set(input: LooksInput): void;
  /** Each frame, after the world's update. */
  update(dt: number): void;
  /** Something still moves (a shrug, Bossy's hover): the frame loop keeps going. */
  readonly busy: boolean;
  free(): void;
}

export interface FieldLooksParts {
  readonly scene: Scene;
  readonly world: { readonly bossy: { readonly root: Object3D } };
  readonly tweens: Tweens;
  /** The motion setting, asked each time it matters: it can change while the island stays mounted. */
  readonly reduced: () => boolean;
  /** `ctx.field`, read each frame: it is the lesson strip's or the plot's, and may be absent. */
  readonly field: () => LooksField | undefined;
}

/** Bossy hovers this high over the field while tiles are framed or missed, so his body never stands over a pair or a crop. */
export const HOVER_METRES = 1;
const HOVER_RATE = 5;
/** Between the top of a crop and his feet. */
const AIR_METRES = 0.25;

const tops = new Map<string, number>();
function topOf(crop: string): number {
  const known = tops.get(crop);
  if (known !== undefined) return known;
  const top = Math.max(...CROP_BOXES(crop, RIPE).map((box) => (box[1] ?? 0) + (box[4] ?? 0)));
  tops.set(crop, top);
  return top;
}

/** How high he hovers over these crops, so each can be seen under him: over the tallest one, at least HOVER_METRES (which clears wheat and an empty tile). */
export function hoverOver(crops: ReadonlyArray<{ readonly crop: string }>): number {
  const taller = crops.filter(({ crop }) => crop !== "NONE" && crop !== "WHEAT").map(({ crop }) => topOf(crop) + AIR_METRES);
  return Math.max(HOVER_METRES, ...taller);
}

/** How high he rises when a run is over and he stands on a crop, the one just planted most times: the player wants to see it. 0 on an empty tile, or while the run goes on. */
export function hoverAfter(run: LooksInput["run"]): number {
  if (run === null || run.frameCount === 0 || run.index < run.frameCount - 1) return 0;
  const tile = run.tileAt(run.droneX, run.droneY);
  if (tile.crop === "NONE") return 0;
  return cropStage(tile, run.tick) === RIPE ? hoverOver([tile]) : HOVER_METRES;
}

/** The crops before a run that he would hide where he waits: on his own tile (0, 0) and on the ones beside it. */
export function besideHim(standing: ReadonlyArray<StartCrop> | null): ReadonlyArray<StartCrop> {
  return (standing ?? []).filter(({ x, y }) => x <= 1 && y <= 1);
}

/** The tiles that lie on the field (a choice may name a tile the step's field does not have). */
export function tilesOnField<T extends { readonly x: number; readonly y: number }>(field: LooksField, tiles: ReadonlyArray<T>): T[] {
  return tiles.filter((tile) => Number.isInteger(tile.x) && Number.isInteger(tile.y) && tile.x >= 0 && tile.y >= 0 && tile.x < field.cols && tile.y < field.rows);
}

/** The frames the question gets: its tiles on the field, except those the wrong run marks (the missed frame is never hidden). */
export function framesFor(field: LooksField, asked: ReadonlyArray<AskedTile> | null, wrong: ReadonlyArray<WrongTile> | null): AskedTile[] {
  if (asked === null) return [];
  const missed = new Set((wrong ?? []).map((tile) => `${tile.x},${tile.y}`));
  return tilesOnField(field, asked).filter((tile) => !missed.has(`${tile.x},${tile.y}`));
}

/** Whether a farm field is in use: a step or challenge is open and the island has a field for it (Home Farm's, or a lesson step's strip). */
export function fieldInUse(islandId: string, fieldView: boolean, lessonField: boolean): boolean {
  return fieldView && (islandId === "home-farm" || lessonField);
}

const sig = (field: LooksField, key: string): string => `${field.x0},${field.z0},${field.cols},${field.rows},${field.y ?? 0}|${key}`;
const keyOf = (tiles: ReadonlyArray<{ readonly x: number; readonly y: number }>): string => tiles.map((tile) => `${tile.x}.${tile.y}`).join(";");

function materialsOf(world: object): Pick<BlockyMaterials, "block" | "bit"> {
  const materials = (world as { materials?: Partial<Pick<BlockyMaterials, "block" | "bit">> }).materials;
  if (materials?.block === undefined || materials.bit === undefined) throw new TypeError("the island's world has no block and bit materials, so the field looks cannot be drawn");
  return { block: materials.block, bit: materials.bit };
}

export function createFieldLooks(parts: FieldLooksParts): FieldLooks {
  const { scene, world, tweens } = parts;
  const materials = materialsOf(world);
  const root = new Group();
  root.name = "field-looks";
  scene.add(root);
  const shrug: Shrug = createShrug(world.bossy.root); // the shrug never plays under reduced motion (set() below), so it needs no reduced flag
  let input: LooksInput = { inUse: false, asked: null, wrong: null, resting: true, standing: null, run: null };
  let numbers: { readonly mesh: Mesh; readonly sig: string } | null = null;
  // The block material for the pairs of tiles a plant stands on: drawn after the plants and over them.
  let front: Material | null = null;
  let missed: { readonly marks: MissedMarks; readonly sig: string } | null = null;
  let shrugFor: ReadonlyArray<WrongTile> | null = null;
  let hover = 0;
  let hoverGoal = 0;
  let freed = false;

  const dropNumbers = (): void => {
    if (numbers === null) return;
    numbers.mesh.removeFromParent();
    numbers.mesh.traverse((part) => part instanceof Mesh && part.geometry.dispose());
    numbers = null;
  };
  const dropMissed = (): void => {
    missed?.marks.dispose();
    missed = null;
  };

  function frontMaterial(): Material {
    if (front !== null) return front;
    front = materials.block.clone();
    front.onBeforeCompile = materials.block.onBeforeCompile;
    front.customProgramCacheKey = materials.block.customProgramCacheKey;
    front.depthTest = false;
    return front;
  }

  function layNumbers(field: LooksField, frames: ReadonlyArray<AskedTile>, planted: ReadonlyArray<AskedTile>): void {
    const next = sig(field, `${keyOf(frames)}/${keyOf(planted)}`);
    if (numbers?.sig === next) return;
    dropNumbers();
    const glow = (field.y ?? 0) > 0 ? 0.2 : 0;
    const mesh = new Mesh(toGeometry(buildFieldNumbers(field, frames, glow, planted).toArrays()), materials.block);
    if (planted.length > 0) {
      const pairs = new Mesh(toGeometry(buildPairs(field, planted, glow).toArrays()), frontMaterial());
      pairs.receiveShadow = false;
      pairs.renderOrder = 5;
      pairs.userData.noPick = true;
      mesh.add(pairs);
    }
    mesh.name = "field-numbers";
    // Never in the fence's or a tree's shadow: the digits stay bright wherever the sun is blocked.
    mesh.receiveShadow = false;
    mesh.userData.noPick = true;
    mesh.position.y = field.y ?? 0;
    root.add(mesh);
    numbers = { mesh, sig: next };
  }

  function layMissed(field: LooksField, wrong: ReadonlyArray<WrongTile>): void {
    const tiles = tilesOnField(field, wrong);
    const next = sig(field, `${tiles.map((tile) => `${tile.x}.${tile.y}.${tile.crop}`).join(";")}`);
    if (missed?.sig === next) return;
    dropMissed();
    if (tiles.length === 0) return;
    const marks = createMissedMarks({ materials, tweens, field });
    marks.group.position.y = field.y ?? 0;
    marks.show(tiles);
    root.add(marks.group);
    missed = { marks, sig: next };
  }

  return {
    set(next) {
      // A failed run's tiles arrive as a new list: the shrug plays once for each (never under reduced motion).
      if (next.wrong !== null && next.wrong !== shrugFor && next.inUse && !parts.reduced()) shrug.play();
      shrugFor = next.wrong;
      input = next;
    },
    update(dt) {
      if (freed) return;
      const field = parts.field();
      const usable = input.inUse && field !== undefined && field.cols > 0 && field.rows > 0;
      const frames = usable ? framesFor(field, input.asked, input.wrong) : [];
      const standing = input.resting ? (input.standing ?? []) : [];
      if (usable) layNumbers(field, frames, frames.filter((tile) => standing.some((crop) => crop.x === tile.x && crop.y === tile.y)));
      else dropNumbers();
      if (usable && input.wrong !== null) layMissed(field, input.wrong);
      else dropMissed();
      // He floats over the framed tiles, over the missed ones, over the crops of a task that has not run yet and, once a run is over, over the
      // crop he ended on, so his body never stands on a frame, a pair or a crop the player looks for.
      const under = [...(missed !== null ? (input.wrong ?? []) : []), ...(usable && input.resting ? besideHim(input.standing) : [])];
      hoverGoal = under.length > 0 ? hoverOver(under) : input.resting && frames.length > 0 ? HOVER_METRES : usable ? hoverAfter(input.run) : 0;
      hover = parts.reduced() ? hoverGoal : hover + (hoverGoal - hover) * Math.min(1, dt * HOVER_RATE);
      if (Math.abs(hoverGoal - hover) < 0.002) hover = hoverGoal;
      shrug.update(dt);
      // After the world's own update has set Bossy for this frame (it assigns his height there, never accumulates).
      world.bossy.root.position.y += hover;
    },
    get busy() {
      return shrug.playing || hover !== hoverGoal;
    },
    free() {
      freed = true;
      dropNumbers();
      dropMissed();
      front?.dispose();
      root.removeFromParent();
    },
  };
}
