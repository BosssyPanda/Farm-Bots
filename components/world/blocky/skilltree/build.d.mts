/** Types for skilltree/build.mjs. Keep in step with the implementation. */
import type { MeshArrays } from '../voxels-core.mjs';

export const THETA: (i: number) => number;
export const branchLength: (n: number) => number;
export const levelsFor: (n: number) => number[];
export interface TopicSpot {
  root: [number, number, number];
  /** The marker's centre, in blocks. */
  at: [number, number, number];
  stalk: [number, number, number];
}
export function topicSpot(i: number, n: number, k: number): TopicSpot;
export interface BranchFrame {
  dx: number;
  dz: number;
  length: number;
  root: [number, number, number];
  mid: [number, number, number];
  tip: [number, number, number];
}
export function branchPoint(i: number, n: number, t: number): [number, number, number];
export function branchFrame(i: number, n: number): BranchFrame;
export interface BuiltBranch extends BranchFrame {
  index: number;
  count: number;
  topics: [number, number, number][];
}
export interface BuiltTree {
  base: MeshArrays;
  /** One mesh of leaves for each branch. */
  foliage: MeshArrays[];
  anchors: { branches: BuiltBranch[]; bossy: [number, number, number] };
}
export function buildSkillTree(options: { counts: readonly number[] }): BuiltTree;
