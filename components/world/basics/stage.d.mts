/** Types for stage.mjs (the 3D stage of the Basics tutorial: Bossy's workbench in the barn). Keep in step with the implementation. */
import type * as THREE from 'three';

/** A clickable 3D thing, in CSS pixels from the canvas's top-left corner. The screen lays a focusable button over it. */
export interface Spot {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Outcome {
  result: 'right' | 'wrong' | 'more';
  /** Fills {n}, {x} and {y} in the approved answers. */
  say?: Record<string, string | number>;
}

/** The step entry of words.json (loosely typed: the screen owns the file's full type). */
export interface WordsStep {
  n: number;
  id: string;
  title: string;
  text: string;
  java: string | null;
  [key: string]: unknown;
}
export interface WordsFile {
  steps: WordsStep[];
  [key: string]: unknown;
}

export interface BasicsStageOptions {
  reduced?: boolean;
  words?: WordsFile | null;
}

export interface BasicsStageStats {
  calls: number;
  triangles: number;
  /** Camera distance in metres (16 at 1440 x 900; larger when the window is too small for the focus area). */
  dist: number;
  shiftX: number;
  shiftY: number;
  width: number;
  height: number;
}

export interface BasicsStage {
  /** Loads steps/<stepId>.mjs, frees the last step and starts the new one. Rejects when the module is missing. Waits for the Fredoka and JetBrains Mono fonts. */
  show(stepId: string, carry?: Record<string, unknown>): Promise<void>;
  /** The player pressed a spot (or a key / typed text: see the contract). Throws before a step is shown. */
  act(spotId: string, data?: unknown): Outcome;
  /** The current clickable spots (empty while a step's intro runs). */
  spots(): Spot[];
  /** The Java line next to the paper, or null. */
  code(): string | null;
  /** True once the shown step's intro has ended: from then on the step takes clicks and keys. False while it plays. */
  ready(): boolean;
  /** What the steps so far hand on (for example the farm name typed in step 6). */
  carry(): Record<string, unknown>;
  setReduced(reduced: boolean): void;
  /** Call after the canvas changed size (a ResizeObserver does it too). */
  resize(): void;
  /** Called when the spots, the code or the carry may have changed. Returns the unsubscribe function. */
  onChange(fn: () => void): () => void;
  /** What the renderer drew last (draw calls, triangles) and how the camera was fitted. For proof packs. */
  stats(): BasicsStageStats;
  dispose(): void;
}

export function createBasicsStage(canvas: HTMLCanvasElement, options?: BasicsStageOptions): BasicsStage;

import type { KitScope } from './kit.mjs';
import type { StageBossy } from './bossy.mjs';

/** What the stage hands createStep(). */
export interface StepContext {
  /** The step's group: origin = middle of the bench top, x right, y up, z to the player. */
  group: THREE.Group;
  kit: KitScope;
  bossy: StageBossy;
  /** True: the kit's motions jump to their end state. Read it live: it can change while a step is shown. */
  readonly reduced: boolean;
  /** What earlier steps handed on. */
  carry: Record<string, unknown>;
  /** Seeded from the step id: the same in every visit. */
  rng: () => number;
  /** This step's entry in words.json (null when no words were given). */
  step: WordsStep | null;
  words: WordsFile | null;
  stepId: string;
}

export interface StepSpot {
  id: string;
  label: string;
  /** In the step group's coordinates. Read afresh whenever the stage asks, so it may move. */
  readonly box: THREE.Box3;
}

export interface Step {
  /** Starts the intro; may return a promise (the stage does not wait for it). */
  enter(): void | Promise<unknown>;
  update(dt: number, t: number): void;
  spots(): StepSpot[];
  act(id: string, data?: unknown): Outcome;
  code(): string | null;
  carry?(): Record<string, unknown>;
  /** True while a motion the player must not interrupt runs (the stage then renders every frame). */
  busy(): boolean;
  dispose(): void;
}

export interface StepModule {
  createStep(ctx: StepContext): Step;
}
