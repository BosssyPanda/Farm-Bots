/**
 * The border between the screen builder and the player's own farm in 3D (components/world/blocky/farm).
 * The screen builder mounts the farm into a running Home Farm world, feeds it the saved field and the steps of a run, and
 * reads the coin flights; it never touches three.js. Everything here is plain data. Written first; the farm behind it
 * (crops, soil, machines, moves) is built to match it.
 *
 * Coordinates: a tile is (x, y) with x going east (0 .. width-1) and y going south (0 .. height-1), tile (0, 0) at the
 * north-west corner, as in the engine and the save. A tile is 1 m wide in the world.
 */
import type * as THREE from "three";
import type { HarvestStyle } from "./harvestFx.mjs";

/** The 10 crops (the engine's names today are WHEAT CORN CARROT PUMPKIN SUNFLOWER; the other 5 come with their islands). */
export type FarmCropId = "WHEAT" | "CORN" | "CARROT" | "PUMPKIN" | "SUNFLOWER" | "BERRY" | "PETAL" | "MELON" | "CLOVER" | "GOURD";
export const FARM_CROPS: ReadonlyArray<FarmCropId>;

/** The 9 machines. */
export type FarmMachineId = "seed-hopper" | "sprinkler" | "row-cart" | "packing-press" | "bin-silo" | "price-board" | "sorting-shelf" | "crate-stacker" | "tractor-bench";
export const FARM_MACHINES: ReadonlyArray<FarmMachineId>;

/** 0 just planted, 1 growing, 2 nearly ripe, 3 ripe. */
export type FarmStage = 0 | 1 | 2 | 3;

/** One tile as the farm draws it. `stage` and `dryness` come from the save's tile through {@link tileViewOf}. */
export interface FarmTileView {
  readonly crop: FarmCropId | null;
  readonly stage: FarmStage;
  /** Moisture 0 to 100 (the rules: 40 per watering, 10 or more grows at full speed). Drawn in 4 steps. */
  readonly moisture: number;
  /** The number a crop carries: berry sweetness, petal height, melon size 1 to 9. Omitted for the others. */
  readonly number?: number;
  /** A gourd's group: touching gourds share an id and grow into one giant. Omitted for the others. */
  readonly group?: number;
}

/** What the player has opened, from the save's unlock ids (lib/game/farmUnlocks): crop and machine ids, the field size. */
export interface FarmOpened {
  readonly crops: ReadonlyArray<FarmCropId>;
  readonly machines: ReadonlyArray<FarmMachineId>;
}

/** The field the player owns: 6x4, 8x6, 10x8 or 12x8 tiles, row by row (index = y * width + x). */
export interface FarmField {
  readonly width: number;
  readonly height: number;
  readonly tiles: ReadonlyArray<FarmTileView>;
}

/**
 * One step of a run, in clock order. `t` is the farm tick after the step (the engine's clock). The farm plays a step as a
 * short move and never needs the next one; `apply` may be called for each step as the replay reaches it.
 */
export type FarmStep =
  | { readonly kind: "move"; readonly t: number; readonly x: number; readonly y: number }
  | { readonly kind: "plant"; readonly t: number; readonly x: number; readonly y: number; readonly crop: FarmCropId; readonly number?: number }
  | { readonly kind: "water"; readonly t: number; readonly x: number; readonly y: number; readonly moisture: number }
  | { readonly kind: "rest"; readonly t: number }
  | { readonly kind: "harvest"; readonly t: number; readonly x: number; readonly y: number; readonly crop: FarmCropId; readonly coins: number; readonly bonus: "checkerboard" | "row" | "strip" | "clover" | "gourd" | null; /** The run's golden crop: a big flash and 10 extra coins (GOLDEN_COINS). */ readonly golden?: true }
  | { readonly kind: "grow"; readonly t: number; readonly tiles: ReadonlyArray<{ readonly x: number; readonly y: number; readonly stage: FarmStage }> }
  | { readonly kind: "sprinkler"; readonly t: number; readonly x: number; readonly y: number }
  | { readonly kind: "hopper"; readonly t: number; readonly crop: FarmCropId; readonly loaded: boolean }
  | { readonly kind: "cart"; readonly t: number; readonly x: number; readonly picked: boolean }
  | { readonly kind: "pack"; readonly t: number; readonly crops: number; readonly packs: number; readonly coins: number }
  | { readonly kind: "silo"; readonly t: number; readonly bins: ReadonlyArray<number> }
  | { readonly kind: "board"; readonly t: number; readonly look: number; readonly sold: boolean; readonly coins: number }
  | { readonly kind: "shelf"; readonly t: number; readonly swap: readonly [number, number]; /** the field row the melons stand in (default 0) */ readonly row?: number }
  | { readonly kind: "stacker"; readonly t: number; readonly action: "push" | "pop"; readonly crate: number }
  | { readonly kind: "tractors"; readonly t: number; readonly rows: ReadonlyArray<{ readonly row: number; readonly x: number; readonly stopped: boolean }> };

/** A coin flight starts here: the crop's place on the screen, in CSS px of the canvas, and the coins it pays. */
export interface FarmCoinFlight {
  readonly x: number;
  readonly y: number;
  readonly coins: number;
}

export interface FarmMount {
  /** The Home Farm world's scene (the island's own scene) and its camera, as the host holds them. */
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  /** The island's land group (named "island"); the farm hides the island's own sample field and stands in its place. */
  readonly land?: THREE.Object3D;
  /** The island's block material, so the crops are lit like the island. Found in the land when omitted. */
  readonly blockMaterial?: THREE.Material;
  /** The canvas size in CSS px, for the coin flights' screen positions; call `resize` when it changes. */
  readonly width: number;
  readonly height: number;
  /** Motion turned down: things appear in place, nothing flies or sways. */
  readonly reducedMotion: boolean;
  readonly field: FarmField;
  readonly opened: FarmOpened;
  /** The middle of Bossy's head now, metres: the number of harvests in a row stands over it. */
  readonly head?: () => readonly [number, number, number];
  /** How the harvest looks; the game's own when omitted (harvestShow.mjs, HARVEST_STYLE). */
  readonly harvestStyle?: HarvestStyle;
}

export interface FarmHandle {
  /** Plays one step (a move of about 0.15 s at speed 1; instant at speed 10 or when reduced motion is on). */
  apply(step: FarmStep): void;
  /** Puts the farm exactly on this field now (skip to the end, a new run, a loaded save): no move left running. */
  settle(field: FarmField): void;
  /** 1, 4 or 10: the playback speed; every move is shortened by it and stays right. */
  setSpeed(speed: 1 | 4 | 10): void;
  /** A bigger field opened: the new soil rolls out inside the same fence. */
  openField(width: number, height: number, tiles: ReadonlyArray<FarmTileView>): void;
  /** A machine or crop opened: the machine stands in its place; the crop can now be planted. */
  open(opened: FarmOpened): void;
  /** Called with the screen position of a harvested crop and its coins; the screen flies the coins to the coin sign. */
  onCoins(callback: (flight: FarmCoinFlight) => void): () => void;
  /** Called each time a harvested crop has landed in the cart: the crop sign counts up now. */
  onLand(callback: () => void): () => void;
  /** Called for each harvest with how many there were in a row (1 for the first): the tone goes up with it. */
  onTone(callback: (streak: number, golden: boolean) => void): () => void;
  /** Advances the moves by `dt` seconds (the host calls it from its frame loop) and returns whether it wants another frame. */
  update(dt: number): boolean;
  resize(width: number, height: number): void;
  /** Counters for pictures and tests. */
  stats(): { readonly crops: number; readonly parts: number; readonly anims: number };
  setReducedMotion(reduced: boolean): void;
  /** Takes the farm out of the scene and frees what it made. */
  dispose(): void;
}

/** Where the machines stand (world metres, the strips inside the fence: north, east, west, south) and what a run demo looks like: see models.mjs and demoRun.mjs.
 * Stands the farm in the running Home Farm world. Nothing of the approved island changes except its sample field being hidden. */
export function mountFarm(mount: FarmMount): FarmHandle;

/** Ticks from planting until a crop is ripe, as the engine counts them. */
export const GROW_TICKS: Readonly<Record<FarmCropId, number>>;
/** The stage of a saved tile: ripe at twice the crop's grow ticks (half ticks), in 4 steps. */
export function stageFor(crop: FarmCropId, growth: number): FarmStage;
/** A saved tile ({crop, growth, moisture}) as the farm draws it. */
export function tileViewOf(tile: { readonly crop: string | null; readonly growth: number; readonly moisture: number; readonly number?: number; readonly group?: number }): FarmTileView;
/** The size of a field after its unlock id (farm sizes 6x4, 8x6, 10x8, 12x8). */
export const FARM_SIZES: ReadonlyArray<{ readonly width: number; readonly height: number }>;
