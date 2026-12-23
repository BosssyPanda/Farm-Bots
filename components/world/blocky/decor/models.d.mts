/** Types for decor/models.mjs. Keep in step with the implementation. */
export type DecorBox = [number, number, number, number, number, number, string, number?];
export interface DecorGroup {
  pivot: [number, number, number];
  boxes: DecorBox[];
  fn(t: number): { rx?: number; ry?: number; rz?: number; ox?: number; oy?: number; oz?: number };
}
export interface DecorDef {
  w: number;
  d: number;
  st: DecorBox[];
  groups: DecorGroup[];
}
export const DECOR_SIZES: Record<string, never>;
export const DECOR_MODEL_IDS: string[];
export function decorModel(id: string): DecorDef;
