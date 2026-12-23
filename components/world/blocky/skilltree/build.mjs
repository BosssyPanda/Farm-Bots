// The skill tree (the owner's pick of 23 Dec 2026, "The growing tree"): one big block tree on its own small sky island, 1 branch for each of the
// 9 islands, and for every topic a stalk that hangs from its branch with a marker at its end (the markers are drawn by the scene, markers.mjs,
// because their look follows the player's save). Built from the look sample's tree (skilltree2/tree.mjs) with the game's own kit; units are
// 0.5 m blocks, the island's top at y = 0, the trunk on the vertical axis through x = z = 0. The wood and the island are one mesh; each
// branch's leaves are a mesh of their own, so an island that is still closed can stand bare.
import { VoxelWorld, createKit, bakeLight } from '../grid.mjs';
import { meshWorld } from '../voxels-core.mjs';

const DEG = Math.PI / 180;
/** Clockwise from north, Home Farm to the right (as in the sample). */
export const THETA = (i) => (92 + i * 40) * DEG;
const perp = (dx, dz) => [-dz, dx];
/** Branch length in blocks: long and flat, so a whole branch with its markers fills a window; longer when many topics hang on it. */
export const branchLength = (n) => 52 + Math.max(0, n - 12) * 1.5;
/** The stalk lengths (how far a marker hangs below the branch): topics take them in turn, so neighbours never touch. */
export const levelsFor = (n) => (n > 13 ? [4.2, 9, 13.8] : [4.2, 9]);

function ptOf(i, n) {
  const th = THETA(i);
  const dx = Math.sin(th);
  const dz = -Math.cos(th);
  const base = 19 + (i % 3) * 4;
  const L = branchLength(n) - (i % 2) * 2;
  const rise = 5 + (i % 2) * 2;
  const pt = (t) => [dx * (3 + L * t), base + rise * t + 2.4 * Math.sin(Math.PI * t), dz * (3 + L * t)];
  return { th, dx, dz, L, pt };
}

/** Where topic k of n stands on branch i: the marker's centre and where its stalk leaves the branch. Pure, used by the camera too. */
export function topicSpot(i, n, k) {
  const { dx, dz, pt } = ptOf(i, n);
  const [px, pz] = perp(dx, dz);
  const t = 0.1 + (0.86 * (k + 0.5)) / n;
  const [x, y, z] = pt(t);
  const side = k % 2 ? 1 : -1;
  const drop = levelsFor(n)[k % levelsFor(n).length];
  const fx = Math.round(x + px * 0.4 * side);
  const fz = Math.round(z + pz * 0.4 * side + 2);
  const fy = Math.round(y - drop);
  return { root: [Math.round(x), Math.round(y + 1), Math.round(z)], at: [fx + 0.5, fy + 0.5, fz + 0.5], stalk: [fx, fy, fz] };
}

/** A point of branch i's axis, t from 0 (the trunk) to 1 (the tip), in blocks. */
export function branchPoint(i, n, t) {
  return ptOf(i, n).pt(t);
}

export function branchFrame(i, n) {
  const { dx, dz, L, pt } = ptOf(i, n);
  return { dx, dz, length: L, root: pt(0.02), mid: pt(0.55), tip: pt(1) };
}

export function buildSkillTree({ counts }) {
  const W = new VoxelWorld([-88, -16, -88], [88, 90, 88]);
  const kit = createKit(W, 77);
  const rnd = (() => {
    let s = 12345;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  })();
  // ---- the little sky island
  const R = 25;
  for (let z = -R; z <= R; z++) {
    for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x, z * 1.05) + (Math.sin(x * 0.5) + Math.cos(z * 0.45)) * 0.5;
      if (r > R) continue;
      const depth = Math.floor(9 * Math.pow(1 - r / R, 1.2)) + 3 + ((x * 7 + z * 13) & 1);
      kit.set(x, 0, z, r > R - 1.5 && rnd() < 0.5 ? 'grass_dry' : 'grass');
      kit.set(x, -1, z, 'dirt');
      kit.set(x, -2, z, 'dirt');
      for (let y = -3; y >= -depth; y--) kit.set(x, y, z, y > -5 ? 'dirt' : y & 1 ? 'rock' : 'stone');
    }
  }
  // ---- the trunk, thick, with a root flare
  kit.cyl(0.5, 0.5, 0, 1, 6.2, 'log');
  kit.cyl(0.5, 0.5, 0, 12, 4.6, 'log');
  kit.cyl(0.5, 0.5, 13, 24, 3.7, 'log');
  kit.cyl(0.5, 0.5, 25, 36, 2.9, 'log');
  for (let a = 0; a < 6; a++) {
    const t = a * 60 * DEG + 0.3;
    for (let s = 4; s <= 8; s++) kit.set(Math.round(Math.cos(t) * s), Math.max(0, 5 - s), Math.round(Math.sin(t) * s), 'log');
  }
  const anchors = { branches: [], bossy: [0, 1, 13] };
  const foliageWorlds = [];
  counts.forEach((n, i) => {
    const { dx, dz, pt } = ptOf(i, n);
    const [px, pz] = perp(dx, dz);
    for (let s = 0; s <= 140; s++) {
      const t = s / 140;
      const [x, y, z] = pt(t);
      const r = t < 0.25 ? 1.6 : t < 0.6 ? 1.1 : 0.55;
      kit.fill(Math.round(x - r), Math.round(y - r * 0.9), Math.round(z - r), Math.round(x + r), Math.round(y + r * 0.9), Math.round(z + r), 'log');
    }
    for (let k = 0; k < 4; k++) {
      const t = 0.35 + k * 0.17;
      const [x, y, z] = pt(t);
      const sg = k % 2 ? 1 : -1;
      kit.line(Math.round(x), Math.round(y), Math.round(z), Math.round(x + px * sg * 3), Math.round(y + 2), Math.round(z + pz * sg * 3), 'log');
    }
    const topics = [];
    for (let k = 0; k < n; k++) {
      const spot = topicSpot(i, n, k);
      topics.push(spot.at);
      const [rx, ry, rz] = spot.root;
      const [fx, fy, fz] = spot.stalk;
      kit.line(rx, ry, rz, fx, fy, fz, 'log');
    }
    anchors.branches.push({ index: i, ...branchFrame(i, n), count: n, topics });
    // the leaves: thick clouds in 4 greens above and along the branch and a big one at its end (own world, so a closed island can stand bare)
    const pts = [];
    const GREENS = ['leaf', 'leaf_light', 'leaf_dark', 'hedge'];
    for (let t = 0.1, j = 0; t <= 1.0; t += 0.055, j++) {
      const [x, y, z] = pt(t);
      const side = j % 2 ? 1 : -1;
      pts.push({ x: x + px * side * 1.2, y: y + 2.3 + (j % 3) * 0.5, z: z + pz * side * 1.2, r: 3.4 + (j % 4) * 0.35 - 0.5 * t, ry: 2.4, name: GREENS[j % 4] });
    }
    const tipAt = pt(1.0);
    pts.push({ x: tipAt[0] + dx * 2, y: tipAt[1] + 2.5, z: tipAt[2] + dz * 2, r: 4.6, ry: 3.1, name: 'leaf' });
    pts.push({ x: tipAt[0] - dx * 1, y: tipAt[1] + 4.6, z: tipAt[2] - dz * 1, r: 3.2, ry: 2.2, name: 'leaf_light' });
    const min = [Math.floor(Math.min(...pts.map((p) => p.x - p.r)) - 2), Math.floor(Math.min(...pts.map((p) => p.y - p.ry)) - 2), Math.floor(Math.min(...pts.map((p) => p.z - p.r)) - 2)];
    const max = [Math.ceil(Math.max(...pts.map((p) => p.x + p.r)) + 2), Math.ceil(Math.max(...pts.map((p) => p.y + p.ry)) + 2), Math.ceil(Math.max(...pts.map((p) => p.z + p.r)) + 2)];
    const FW = new VoxelWorld(min, max);
    const fk = createKit(FW, 900 + i);
    for (const p of pts) fk.blob(p.x, p.y, p.z, p.r, p.name, { ry: p.ry, add: true });
    foliageWorlds.push(FW);
  });
  // a crown on top so the old tree is alive
  for (const [x, y, z, r, ry] of [[0, 40, 0, 7.5, 4.4], [4.5, 38, 2, 5, 3.4], [-4.5, 38.5, -2, 5, 3.4], [1, 43, -3, 4.4, 3]]) kit.blob(x, y, z, r, 'leaf', { ry, add: true });
  bakeLight(W);
  const mesh = meshWorld(W);
  for (const [x0, y0, z0, x1, y1, z1, color, opts] of kit.details) {
    const [warm, cool] = W.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: opts.emissive || 0, warm: opts.emissive ? 1 : warm, cool });
  }
  const foliage = foliageWorlds.map((FW) => {
    bakeLight(FW);
    return meshWorld(FW).solid.toArrays();
  });
  return { base: mesh.solid.toArrays(), foliage, anchors };
}
