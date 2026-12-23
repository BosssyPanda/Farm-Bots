/** Types for world.mjs (assembles the island, sky, life and Bossy). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from './bossy.mjs';
import type { CropField, FieldGeometry, FieldCrop } from './bits.mjs';
import type { Bit, Kit, VoxelWorld } from './grid.mjs';
import type { FallBox, Island } from './island.mjs';
import type { Life } from './life.mjs';
import type { BlockyMaterials } from './materials.mjs';
import type { GameAudio } from './shared/audio.mjs';
import type { Rig } from './shared/camera.mjs';
import type { Env } from './shared/timeofday.mjs';
import type { Emitter, Timeline, Tweens } from './shared/util.mjs';
import type { MeshArrays } from './voxels-core.mjs';

export interface WorldContext {
  scene: THREE.Scene;
  bus: Emitter;
  tweens: Tweens;
  timeline: Timeline;
  camera: THREE.PerspectiveCamera;
  audio: Pick<GameAudio, 'play' | 'windmillTick'>;
  /** Set by the host after createWorld (the sample's order); read when a firework bursts. */
  rig: Pick<Rig, 'addTrauma'> | null;
  renderer: { getPixelRatio(): number };
  /** Written by createWorld: the field's origin and size in metres and tiles; `y` the ground height in metres where it is not 0 (the lesson strip). */
  /** `ownNumbers`: the field draws its own tile numbers (the lesson strip's planter box), so nothing else may paint a second set. */
  field?: { x0: number; z0: number; cols: number; rows: number; y?: number; ownNumbers?: boolean };
  /** Written by createWorld: named points in metres. */
  points: Record<string, THREE.Vector3>;
  env?: Env;
  /** D1: null when the page shows no crops sign; harvest sparkles then rise and fade. */
  ui: { counterScreenPos(): { x: number; y: number } | null };
  demo?: { running: boolean } | null;
}

/** D1: a built part (the island or an islet): the island worker's arrays and the light its plants read. */
export interface WorldPart {
  solid: MeshArrays | null;
  water: MeshArrays | null;
  bits: readonly Bit[];
  light: Pick<VoxelWorld, 'lightAt'>;
}

export interface WorldIsland extends WorldPart {
  anchors: Kit['anchors'];
  glows: Kit['glows'];
  inventory: Kit['inventory'];
  fall: FallBox;
  petals: Island['petals'];
  coop: Island['coop'];
}

export interface WorldIslet extends WorldPart {
  at: readonly [number, number, number];
  fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

/** D1: the run's plot: createField's field in blocks, ctx.field in metres, and the pad's soil faces. */
export interface WorldField {
  crop: FieldGeometry;
  ctx: { x0: number; z0: number; cols: number; rows: number };
  pad: MeshArrays;
}

/** D1: the host's cursor in NDC; `seen` once it has moved over the scene. */
export interface WorldPointer {
  x: number;
  y: number;
  seen: boolean;
}

export interface WorldInput {
  island: WorldIsland;
  islets: readonly WorldIslet[];
  field: WorldField;
  pointer: WorldPointer;
}

export interface BlockyWorld {
  name: string;
  bossy: Bossy;
  /** D3: the current crop field (a new one after setField). */
  readonly field: CropField;
  life: Life;
  island: WorldIsland;
  materials: BlockyMaterials;
  /** D1: everything the world added to the scene. */
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: 'ripe' | 'sprout' | 'mixed' | string): void;
  /** D3: re-tills the pad and re-lays the crop field for another plot; ctx.field is updated in place. */
  setField(field: WorldField): void;
  /** D3: tile stages for the host's replay (0 empty, 1 sprout, 2 growing, 3 ripe). */
  crops: {
    /** A planted tile's next stage, with the pop. */
    grow(c: number, r: number, stage: number): void;
    /** Every tile at once, without the pop; wheat where no crop is named. */
    preset(stageAt: (c: number, r: number) => number, cropAt?: (c: number, r: number) => FieldCrop): void;
  };
  /** Crops of a harvest are in the air or the count stands over Bossy: the frame loop goes on. */
  readonly harvesting: boolean;
  inventory(): Record<string, number>;
  /** D1: takes the world out of the scene; the host frees what `roots` hold. */
  dispose(): void;
}

export function createWorld(ctx: WorldContext, input: WorldInput): BlockyWorld;
