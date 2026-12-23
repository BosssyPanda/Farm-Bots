/** Types for skilltree/frame.mjs. Keep in step with the implementation. */
export const FOV: number;
/** Pixels the bottom sign with its numbers and the top signs cover. */
export const COVER: { bottom: number; top: number };
export interface BranchView {
  position: [number, number, number];
  target: [number, number, number];
  dist: number;
  /** Unit vector along the branch, outward (to the right of the picture). */
  right: [number, number, number];
  /** Unit vector from the branch to the camera. */
  toCam: [number, number, number];
  fov: number;
}
export function branchView(i: number, counts: readonly number[], aspect: number, height?: number): BranchView;
export function screenOf(view: BranchView, aspect: number, p: readonly number[]): { x: number; y: number; depth: number };
