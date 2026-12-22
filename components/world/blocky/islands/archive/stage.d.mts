/** Types for stage.mjs (Archive Tower's Result Wall, file tag and wax seal). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { BlockyMaterials } from '../../materials.mjs';

export const FONT_CHARS: string;
export const NAME_MAX_CHARS: number;
export const WALL_MAX_CHARS: number;
export const WALL_COLUMNS: number;
/** The Result Wall's text for a returned literal: the engine's `-1` or `27` (a long's `L` suffix off); anything the font cannot draw is cut. */
export function wallText(literal: string): string;
/** The file name a call's first argument names (the literal "monday.txt", quotes off, upper case for the font, cut to NAME_MAX_CHARS); null when it is no string literal. */
export function fileNameOf(literal: string): string | null;
/** The columns of a text's glyphs as 5 on/off rows, one array per wall column; gaps between glyphs are empty columns. */
export function wallColumns(text: string): number[][];
export type TagBox = [number, number, number, number, number, number, string, boolean?];
/** The file tag's boxes (a plate with a brass rim and the name's glyphs on its front), centred on the origin, in metres. */
export function nameBoxes(name: string): TagBox[];

export type WallTone = 'call' | 'gold' | 'red';

export interface ResultWall {
  group: THREE.Group;
  rest(): void;
  show(text: string, tone: WallTone, reduced: boolean): void;
  /** The pass: cream digits turn gold at once. */
  gild(): void;
  update(dt: number): void;
  readonly busy: boolean;
  state(): { visible: boolean; text: string; tone: string; cells: number };
}
export interface FileTag {
  group: THREE.Group;
  at: THREE.Vector3;
  rest(): void;
  show(name: string, reduced: boolean): void;
  update(dt: number): void;
  readonly busy: boolean;
  state(): { visible: boolean; name: string };
}
export interface WaxSeal {
  group: THREE.Group;
  rest(): void;
  thump(reduced: boolean): void;
  update(dt: number): void;
  readonly busy: boolean;
  state(): { visible: boolean };
}

export interface StageInput {
  scene: THREE.Scene;
  materials: BlockyMaterials;
  anchors?: Record<string, readonly number[]>;
}
export function createResultWall(input: StageInput): ResultWall;
export function createFileTag(input: StageInput & { anchors: Record<string, readonly number[]> }): FileTag;
export function createSeal(input: StageInput & { anchors: Record<string, readonly number[]> }): WaxSeal;
