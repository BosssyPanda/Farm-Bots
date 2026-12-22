/** Types for kit.mjs (the shared 3D parts and motions of the Basics tutorial). Keep in step with the implementation. */
import * as THREE from 'three';
import type { BlockyMaterials } from '../blocky/materials.mjs';
import type { Particles } from '../blocky/shared/fx.mjs';
import type { Tweens, EaseFn } from '../blocky/shared/util.mjs';
import type { GeoBuilder } from '../blocky/voxels.mjs';

export const INK: string;
export const CREAM: string;
export const YELLOW: string;
export const SIGN: string;
export const HOT: string;
export type TileKind = 'type' | 'name' | 'eq' | 'value' | 'end';
export const KIND: Record<TileKind, { hex: number; fg: string }>;
export const EASE: Record<'linear' | 'inCubic' | 'outCubic' | 'inOutCubic' | 'outQuad' | 'inOutSine' | 'outBack' | 'outElastic' | 'bounceOut' | 'inQuad' | 'outSine', EaseFn>;
/** Width of a code tile for a text (metres). */
export function tileWidth(text: string): number;

export interface KitEnv {
  materials: BlockyMaterials;
  tweens: Tweens;
  reduced: boolean | (() => boolean);
  pools?: { soft: Particles };
}

/** Every part: root stands on y = 0 and faces +z. */
export interface Part {
  root: THREE.Group;
}
/** Where a part goes: position, turn about y, uniform scale, and the parent (default: the step group). */
export interface Place {
  x?: number;
  y?: number;
  z?: number;
  ry?: number;
  s?: number;
  parent?: THREE.Object3D;
}
export interface LabelOptions {
  bg?: string;
  fg?: string;
  border?: string | false;
  mono?: boolean;
  /** Letter height in metres. */
  size?: number;
  ring?: string | null;
  draw?: (g: CanvasRenderingContext2D, w: number, h: number) => void;
}
export interface Label {
  mesh: THREE.Mesh;
  w: number;
  h: number;
  set(text: string | number, extra?: LabelOptions): void;
}
export interface PlatePart extends Part {
  face: THREE.Mesh;
  label: Label;
  w: number;
  h: number;
  set: Label['set'];
}
export interface TilePart extends Part {
  w: number;
  h: number;
  text: string;
  label: Label;
  setHot(on: boolean): void;
}
export interface CratePart extends Part {
  frame: THREE.Group;
  lid: THREE.Group;
  name: string;
  CW: number;
  CD: number;
  H: number;
  readonly valuePlate: PlatePart | null;
  readonly isOpen: boolean;
  open(): Promise<boolean>;
  close(): Promise<boolean>;
  /** The old value hops out; a new plate drops in. */
  putValue(text: string, kind?: TileKind): Promise<PlatePart>;
  setValue(text: string, kind?: TileKind): PlatePart;
}
export interface AnimalPart extends Part {
  body: THREE.Group;
  head: THREE.Group;
  legs: THREE.Group[];
  kind: string;
  size: { w: number; h: number; d: number };
  faceTo(x: number, z: number, duration?: number): Promise<boolean>;
  /** Walks on a straight line, legs swinging; turns to +z at the end unless faceFront: false. */
  walkTo(to: { x: number; z: number }, o?: { duration?: number; faceFront?: boolean; ry?: number }): Promise<boolean>;
  hopTo(to: { x?: number; y?: number; z?: number }, o?: MotionOptions & { h?: number }): Promise<boolean>;
  jump(): Promise<boolean>;
  nod(): Promise<boolean>;
}
export interface HenPart extends Part {
  head: THREE.Group;
  bodyG: THREE.Group;
  squat(): Promise<boolean>;
  peck(): Promise<boolean>;
  faceTo(x: number, z: number): Promise<boolean>;
}
export interface CropPart extends Part {
  kind: string;
  grow(duration?: number): Promise<boolean>;
}
export interface FieldPart extends Part {
  size: number;
  cols: number;
  rows: number;
  posts: { cols: unknown[]; rows: unknown[] };
  /** Tile centre in the field's frame (add the field root's position for group coordinates). */
  at(c: number, r: number): { x: number; z: number };
  /** The tile's box in group coordinates (use it as a spot). */
  box(c: number, r: number): THREE.Box3;
  light(c: number, r: number, on?: boolean): void;
  setCrop(c: number, r: number, kind: string, s?: number): CropPart;
  clearCrop(c: number, r: number): void;
}

export interface MotionOptions {
  duration?: number;
  ease?: EaseFn;
  delay?: number;
  onUpdate?: (e: number) => void;
}

/** What a step gets as ctx.kit: the parts, the motions and the click helpers, bound to the step's group. */
export interface KitScope {
  group: THREE.Group;
  THREE: typeof THREE;
  M: THREE.Material;
  rnd: () => number;
  EASE: typeof EASE;
  KIND: typeof KIND;
  readonly dead: boolean;
  /** A linear colour from a hex with a little variation (for GeoBuilder boxes). */
  col(hex: number, jitter?: number): number[];
  // plumbing
  mk(fn: (b: GeoBuilder) => void, material?: THREE.Material, castShadow?: boolean): THREE.Mesh;
  grp(name?: string, into?: THREE.Object3D | null): THREE.Group;
  place<T extends THREE.Object3D>(g: T, o?: Place): T;
  mount<T extends THREE.Object3D>(g: T, o?: Place): T;
  box(w: number, h: number, d: number, colour: number | number[], o?: Place & { emissive?: number }): THREE.Mesh;
  // motions (all return a Promise: true when it ended, false when the step was freed first; they jump to the end when reduced)
  tween(target: object, props: Record<string, number>, o?: MotionOptions): Promise<boolean>;
  run(duration: number, fn: (e: number) => void, o?: { ease?: EaseFn; delay?: number }): Promise<boolean>;
  wait(seconds: number): Promise<boolean>;
  slide(obj: THREE.Object3D, to: { x?: number; y?: number; z?: number }, o?: MotionOptions): Promise<boolean>;
  swing(obj: THREE.Object3D, to: { x?: number; y?: number; z?: number }, o?: MotionOptions): Promise<boolean>;
  scaleTo(obj: THREE.Object3D, to: number | { x?: number; y?: number; z?: number }, o?: MotionOptions): Promise<boolean>;
  puff(x: number, y: number, z: number, n?: number): void;
  squash(obj: THREE.Object3D, amount?: number, duration?: number): Promise<boolean>;
  /** Falls in from `from` metres above its place with weight (bounce, puff, squash). The object is hidden until `delay` ends. */
  drop(obj: THREE.Object3D, o?: { from?: number; delay?: number; duration?: number; puff?: boolean; squash?: number }): Promise<boolean>;
  hop(obj: THREE.Object3D, to: { x?: number; y?: number; z?: number }, o?: { h?: number; duration?: number; land?: boolean }): Promise<boolean>;
  roll(obj: THREE.Object3D, to: { x?: number; z?: number }, o?: { duration?: number; radius?: number }): Promise<boolean>;
  shake(obj: THREE.Object3D, o?: { axis?: 'x' | 'y' | 'z'; amp?: number; duration?: number; waves?: number }): Promise<boolean>;
  glow(obj: THREE.Object3D, o?: { w?: number; d?: number; duration?: number }): Promise<boolean>;
  // painted things
  label(text: string | number, w: number, h: number, o?: LabelOptions): Label;
  plate(text: string | number, w: number, h: number, o?: LabelOptions & Place & { bodyHex?: number }): PlatePart;
  tag(text: string | number, o?: Place & { w?: number; h?: number; mono?: boolean; string?: number }): Part & { label: Label; set: Label['set']; w: number; h: number };
  tile(text: string, kind: TileKind, o?: Place & { hot?: boolean }): TilePart;
  layout(texts: string[], x0: number): { c: number; w: number }[];
  rail(x0: number, x1: number, z: number, o?: Place): Part & { top: number };
  slots(cs: { c: number; w: number }[], z: number, hot?: number, o?: Place): Part;
  sign(text: string, w: number, h: number, o?: Place & LabelOptions & { post?: number; blob?: boolean }): Part & { board: THREE.Group; label: Label; set: Label['set']; w: number; h: number };
  flipBoard(text: string | number, o?: Place & { w?: number; h?: number; post?: number; bg?: string; fg?: string; mono?: boolean; size?: number }): Part & { face: THREE.Group; label: Label; value: string; w: number; h: number; set(t: string | number): void; flip(t: string | number): Promise<boolean> };
  hangingBoard(text: string, w: number, h: number, o?: Place & { chain?: number; mono?: boolean }): Part & { board: THREE.Group; label: Label; set: Label['set']; w: number; h: number };
  // animals and things
  egg(o?: Place & { hex?: number }): Part;
  nest(o?: Place & { eggs?: number }): Part & { eggs: THREE.Group[] };
  tray(n: number, o?: Place & { gap?: number }): Part & { length: number; top: number; hollow(i: number): { x: number; z: number } };
  plank(len: number, o?: Place & { name?: string }): Part & { top: number; namePlate: PlatePart | null };
  crate(name: string, o?: Place & { value?: string | number | null; kind?: TileKind; open?: boolean; lift?: number; w?: number; d?: number }): CratePart;
  basket(name: string, o?: Place & { w?: number; d?: number }): Part & { name: string; w: number; d: number; h: number; slot: THREE.Vector3; shake(o?: object): Promise<boolean> };
  bale(n: number, o?: Place & { hot?: boolean }): Part & { label: Label; w: number; d: number; h: number; set: Label['set'] };
  animal(kind: 'sheep' | 'cow' | 'goat' | 'pig', o?: Place): AnimalPart;
  sheep(o?: Place): AnimalPart;
  cow(o?: Place): AnimalPart;
  goat(o?: Place): AnimalPart;
  pig(o?: Place): AnimalPart;
  hen(o?: Place & { s?: number }): HenPart;
  crop(kind: 'wheat' | 'carrot' | 'pumpkin' | 'sunflower' | 'cabbage', o?: Place): CropPart;
  pumpkin(o?: Place): Part;
  fence(x0: number, x1: number, z: number, o?: Place & { gap?: [number, number] }): Part;
  gate(o?: Place & { w?: number; h?: number }): Part & { leaf: THREE.Group; w: number; h: number; readonly isOpen: boolean; open(): Promise<boolean>; close(): Promise<boolean> };
  flagpole(o?: Place & { h?: number; text?: string; raised?: boolean }): Part & { flag: THREE.Group; label: Label; top: number; flagH: number; setText(t: string): void; raise(text?: string): Promise<boolean>; lower(): Promise<boolean>; reset(): void };
  scale(o?: Place): Part & { pan: THREE.Group; needle: THREE.Group; landing: THREE.Vector3; setNeedle(v: number): void; weigh(v: number): Promise<boolean> };
  numberPost(text: string, o?: Place & { h?: number; bg?: string; ring?: string }): Part & { plate: PlatePart; set: Label['set'] };
  field(cols: number, rows: number, o?: Place & { tile?: number }): FieldPart;
  trough(o?: Place & { w?: number }): Part & { w: number };
  wagon(text: string | null, o?: Place & { w?: number }): Part & { w: number; tag: PlatePart | null; floor: THREE.Vector3 };
  engine(name: string, o?: Place): Part & { w: number; plate: PlatePart };
  hanger(h?: number, o?: Place & { arm?: number }): Part & { tip: THREE.Group };
  // light, arrows, shadows
  blob(x: number, z: number, w: number, d: number, alpha?: number, o?: { parent?: THREE.Object3D | null }): THREE.Mesh;
  halo(x: number, z: number, w: number, d: number, o?: { y?: number; pulse?: boolean; parent?: THREE.Object3D }): THREE.Mesh;
  arrow(x: number, y: number, z: number, rotZ?: number, scale?: number, o?: { bob?: number; parent?: THREE.Object3D }): THREE.Group;
  hideArrows(): void;
  // clicking
  /** The box of an object (or a Box3, or a function returning one) in the step group's coordinates. */
  boxOf(what: THREE.Object3D | THREE.Box3 | (() => THREE.Box3), pad?: number): THREE.Box3;
  /** A spot for Step.spots(): the box is read afresh on every call. */
  hit(id: string, label: string, what: THREE.Object3D | THREE.Box3 | (() => THREE.Box3), pad?: number): { id: string; label: string; readonly box: THREE.Box3 };
  tileWidth: typeof tileWidth;
  dispose(): void;
}

export interface Kit {
  scope(group: THREE.Group): KitScope;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function createKit(env: KitEnv): Kit;
