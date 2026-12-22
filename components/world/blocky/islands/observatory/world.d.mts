/** Types for world.mjs (the Observatory's world: the island, its dome and owls, the Data Board's readout and the win). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';
import type { ModelLight } from './modelLight.mjs';
import type { BoardCell, BoardReadout } from './stageBoard.mjs';

export type { BoardCell, BoardReadout };

/** The island worker's site data for the Observatory (components/world/islands/observatory/blockyBuild.ts ObservatorySite). */
export interface ObservatoryWorldSite {
  fallBox: { x0: number; x1: number; z0: number; z1: number; axis: 'x' | 'z' };
  lensGlints: ReadonlyArray<ReadonlyArray<number>>;
  landmarkAt: { x: number; z: number };
  mastCell: { x: number; z: number };
  stageAnchors: Record<string, ReadonlyArray<number> | ReadonlyArray<ReadonlyArray<number>>>;
  modelLight: { landmark: ModelLight };
  isletNames: ReadonlyArray<string>;
  isletGlows: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>;
}

export interface ObservatoryWorldInput {
  island: WorldIsland;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: ObservatoryWorldSite;
  pointer: WorldPointer;
}

export interface ObservatoryWorld {
  name: string;
  bossy: Bossy;
  island: WorldIsland;
  materials: BlockyMaterials;
  /** The Data Board's readout: what a run puts on the board. */
  board: BoardReadout;
  /** Set while a stage plays on Bossy and the scan line: the cursor look and the ambient scan rest. `scan` is 0..1 across the readout, or null; `winDelay` is the seconds the board's sequence still needs, which the win's island half waits for. */
  control: { bossyBusy: boolean; scan: number | null; winDelay: number };
  /** Where Bossy stands for his victory loop (x, z in metres). */
  stand: readonly [number, number];
  pools: { solid: Particles; soft: Particles; glow: Particles };
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createObservatoryWorld(ctx: WorldContext, input: ObservatoryWorldInput): ObservatoryWorld;
