/** Types for stageSpec.mjs (Market Town's Sorting Row numbers, in metres). Keep in step with the implementation. */
export interface StageSpec {
  readonly slots: number;
  readonly pitch: number;
  readonly x0: number;
  readonly trayZ: number;
  readonly rect: { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number };
  /** The Row's resting heights in blocks of 0.5 m: the island's display when no run is shown, not run data. */
  readonly start: ReadonlyArray<number>;
  readonly plate: { readonly y: number; readonly z: number };
}
export const STAGE: StageSpec;
/** The x of slot i's tray centre, in metres. */
export function slotX(i: number): number;
export const LEDGER: { readonly a: readonly [number, number, number]; readonly b: readonly [number, number, number]; readonly sag: number; readonly count: number };
export function ledgerPoint(s: number): [number, number, number];
