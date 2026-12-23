// Where the camera stands to show one branch of the skill tree, as pure maths (no three): the branch seen from the side, the trunk
// at the left and the tip at the right, far enough away that every marker and the name tag under it fit in the window. Units: blocks.
import { branchFrame, branchPoint, topicSpot } from './build.mjs';

/** The lens, as the island's (blocky/shared: FOV 30). */
export const FOV = 30;
/** Blocks of free room round the markers and under them (the name tags hang there). */
const SIDE = 4;
const ABOVE = 3;
const BELOW = 7;
/** Blocks past the tip kept free for Bossy, who hovers at the branch's free end. */
const BOSSY = 13;
/** The pixels the bottom sign with its numbers and the top signs cover (the world's signs are the same size in any window). */
export const COVER = { bottom: 180, top: 120 };

/**
 * The view of branch `i` (counts: the topics on each branch): camera position, target and the unit vectors of the picture.
 * `aspect` is the window's width over its height, `height` its height in px (the signs take fixed pixels).
 */
export function branchView(i, counts, aspect, height = 900) {
  const n = counts[i];
  const f = branchFrame(i, n);
  const right = [f.dx, 0, f.dz];
  const toCam = [-f.dz, 0, f.dx];
  // extents of what must be seen, along the branch and in height
  let r0 = Infinity;
  let r1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  const take = (x, y, z) => {
    const r = x * right[0] + z * right[2];
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  };
  for (let k = 0; k < n; k++) {
    const [x, y, z] = topicSpot(i, n, k).at;
    take(x, y, z);
  }
  // the branch itself and the leaves on it
  for (let t = 0; t <= 1.001; t += 0.1) {
    const [x, y, z] = branchPoint(i, n, t);
    take(x, y + 3, z);
  }
  r0 -= SIDE;
  r1 += SIDE + BOSSY;
  y0 -= BELOW;
  y1 += ABOVE;
  const tanV = Math.tan((FOV * Math.PI) / 360);
  const usableH = Math.max(0.3, 1 - (COVER.bottom + COVER.top) / height);
  const halfW = (r1 - r0) / 2;
  const halfH = (y1 - y0) / 2;
  // the content's height has to fit in the usable share of the window
  const dist = Math.max(halfH / (tanV * usableH), halfW / (tanV * aspect));
  const centreR = (r0 + r1) / 2;
  const centreY = (y0 + y1) / 2;
  // the middle of the usable band is a little above the window's middle: look lower than the content's middle by that much
  const shiftBlocks = (((COVER.bottom - COVER.top) / 2 / height) * 2 * tanV * dist);
  // a point of the branch's axis at the content's middle along the branch (any depth: the view is sideways)
  const ax = f.root[0] - right[0] * (f.root[0] * right[0] + f.root[2] * right[2]) + right[0] * centreR;
  const az = f.root[2] - right[2] * (f.root[0] * right[0] + f.root[2] * right[2]) + right[2] * centreR;
  const target = [ax, centreY - shiftBlocks, az];
  const position = [target[0] + toCam[0] * dist, target[1], target[2] + toCam[2] * dist];
  return { position, target, dist, right, toCam, fov: FOV };
}

/** Screen position (0..1 each, y down) of a point seen from `view` in a window of `aspect`, by plain perspective. */
export function screenOf(view, aspect, p) {
  const d = [p[0] - view.position[0], p[1] - view.position[1], p[2] - view.position[2]];
  const depth = -(d[0] * view.toCam[0] + d[2] * view.toCam[2]);
  const x = d[0] * view.right[0] + d[2] * view.right[2];
  const tanV = Math.tan((view.fov * Math.PI) / 360);
  const lookY = view.target[1] - view.position[1];
  return { x: 0.5 + x / (2 * tanV * aspect * depth), y: 0.5 - (d[1] - lookY) / (2 * tanV * depth), depth };
}
