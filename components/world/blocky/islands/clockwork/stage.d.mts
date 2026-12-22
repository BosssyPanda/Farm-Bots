/** Types for stage.mjs (Clockwork Workshop's Assembly Floor: machines on the parking strip, the wall counter). Keep in step with the implementation. */
import type * as THREE from 'three';

export const STRIP: { readonly slots: number; readonly x0: number; readonly pitch: number; readonly z: number };
export function slotX(i: number): number;
/** The characters a number plate can show (the sign included). */
export const PLATE_CHARS: number;
export function plateText(n: number): string;
/** True when `n` is a whole number a plate can show: at most `PLATE_CHARS` characters. */
export function fitsPlate(n: number): boolean;

export interface StageMachine {
  group: THREE.Group;
  body: THREE.Mesh;
  plate: THREE.Mesh;
  /** The number on the plate, or null when none is shown. */
  value: number | null;
  setValue(n: number | null): void;
}

export interface CounterDigit {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  shown: string;
}

export interface StageCounter {
  digits: CounterDigit[];
  /** Sets both digits at once: a whole number 0..99, or null for "00". */
  show(n: number | null): void;
  textOf(n: number | null): string;
  /** Both digits dark (a result the two digits cannot show). */
  setBlank(on: boolean): void;
}

export interface ClockworkStage {
  group: THREE.Group;
  machines: StageMachine[];
  goldPlates: THREE.Mesh[];
  counter: StageCounter;
  slotX(i: number): number;
  digitGeometry(ch: string): THREE.BufferGeometry;
  update(dt: number, t: number): void;
}

export function createClockworkStage(parts: { scene: THREE.Scene; materials: unknown }): ClockworkStage;
