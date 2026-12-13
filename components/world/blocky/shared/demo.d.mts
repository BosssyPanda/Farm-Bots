/** Types for shared/demo.mjs (the scripted demo run; dev pages only). Keep in step with the implementation. */
import type { Emitter } from './util.mjs';
import type { Bossy } from '../bossy.mjs';

export interface DemoHost {
  bus: Emitter;
  field: { x0: number; z0: number; cols: number; rows: number };
  world: { bossy: Bossy };
  stepOnce(step: number): void;
}

export interface Demo {
  run(): void;
  update(dt: number): void;
  readonly running: boolean;
  length: number;
  skip(seconds: number): void;
}

export function createDemo(ctx: DemoHost): Demo;
