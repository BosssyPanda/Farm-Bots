// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/trees.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Trees and bushes for Home Farm, built from half-metre blocks.
// Every tree is a trunk plus a crown made of several overlapping, flattened clumps (never one ball),
// then a shading pass: clump tops turn the lit green, sides and undersides stay the shaded green.
// Shapes come from a PRNG derived from opts.seed only, so the same seed always gives the same tree
// and kit.rnd is never consumed.

import { mulberry32 } from '../shared/util.mjs';

const prng = (seed, salt) => mulberry32(((Math.floor(seed) * 7919) ^ (salt * 104729)) >>> 0 || 1);
const range = (r, a, b) => a + (b - a) * r();
const irange = (r, a, b) => Math.floor(range(r, a, b + 1));

// Track the box a crown occupies so the shading pass only looks there.
function bounds() {
  return { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
}
function grow(b, cx, cy, cz, r, ry) {
  b.x0 = Math.min(b.x0, Math.floor(cx - r - 1));
  b.x1 = Math.max(b.x1, Math.ceil(cx + r + 1));
  b.z0 = Math.min(b.z0, Math.floor(cz - r - 1));
  b.z1 = Math.max(b.z1, Math.ceil(cz + r + 1));
  b.y0 = Math.min(b.y0, Math.floor(cy - ry - 1));
  b.y1 = Math.max(b.y1, Math.ceil(cy + ry + 1));
}

// Recolour a crown: cells of `body` with open sky above become `lit`; the very top layer gets a few `tip` cells
// in small clusters (a hash of x, z picks them, so it is stable and not speckled).
function shade(kit, b, body, lit, tip, tipDepth = 2, litFrom = 0) {
  let top = -Infinity;
  let bottom = Infinity;
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++)
        if (kit.get(x, y, z) === body) {
          top = Math.max(top, y);
          bottom = Math.min(bottom, y);
        }
  // Exposed cells in the lower part of the crown stay in shade, so the crown has a dark belly, not stripes.
  const litMin = bottom + Math.round((top - bottom) * litFrom);
  for (let y = b.y1; y >= b.y0; y--)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++) {
        if (y < litMin || kit.get(x, y, z) !== body || kit.get(x, y + 1, z) !== null) continue;
        const patch = ((Math.floor(x / 2) * 73856093) ^ (Math.floor(z / 2) * 19349663)) >>> 0;
        if (tip && y >= top - tipDepth && patch % 5 < 2) kit.set(x, y, z, tip);
        else kit.set(x, y, z, lit);
      }
}

// Cells of `body` with nothing under them turn `under`: a shaded belly under each clump.
function belly(kit, b, body, under) {
  for (let y = b.y0; y <= b.y1; y++)
    for (let z = b.z0; z <= b.z1; z++)
      for (let x = b.x0; x <= b.x1; x++) if (kit.get(x, y, z) === body && kit.get(x, y - 1, z) === null) kit.set(x, y, z, under);
}

// A thick limb: the line plus copies shifted one block, so it reads as a solid bough, not a dotted line.
function limb(kit, a, b, name, thick) {
  kit.line(a[0], a[1], a[2], b[0], b[1], b[2], name);
  if (thick > 1) {
    kit.line(a[0] + 1, a[1], a[2], b[0] + 1, b[1], b[2], name);
    kit.line(a[0], a[1], a[2] + 1, b[0], b[1], b[2] + 1, name);
  }
}

// ---------------------------------------------------------------- oak
export function oak(kit, x, z, opts = {}) {
  const seed = opts.seed ?? 1;
  const r = prng(seed, 1);
  const trunkTop = irange(r, 10, 11);

  // Trunk 3x3, root flare: a plus of 5 at the base two courses, plus 2 or 3 root spurs on the ground.
  kit.fill(x - 1, 0, z - 1, x + 1, trunkTop + 2, z + 1, 'log');
  kit.fill(x - 2, 0, z - 1, x + 2, 1, z + 1, 'log');
  kit.fill(x - 1, 0, z - 2, x + 1, 1, z + 2, 'log');
  const spurDirs = [[3, 0], [-3, 0], [0, 3], [0, -3]];
  const spurStart = irange(r, 0, 3);
  const spurs = irange(r, 2, 3);
  for (let i = 0; i < spurs; i++) {
    const [dx, dz] = spurDirs[(spurStart + i) % 4];
    kit.set(x + dx, 0, z + dz, 'log');
  }

  // Two or three boughs leaving the trunk at the first-branch height, spread around the compass.
  const crownBox = bounds();
  const clumps = [];
  const nBranch = irange(r, 2, 3);
  const a0 = range(r, 0, Math.PI * 2);
  for (let i = 0; i < nBranch; i++) {
    const a = a0 + (i * Math.PI * 2) / nBranch + range(r, -0.35, 0.35);
    const reach = range(r, 5.5, 7);
    const lift = irange(r, 5, 6);
    const sy = trunkTop - irange(r, 0, 1);
    const ex = Math.round(x + Math.cos(a) * reach);
    const ez = Math.round(z + Math.sin(a) * reach);
    limb(kit, [x, sy, z], [ex, sy + lift, ez], 'log', 2);
    clumps.push([ex + 0.5, sy + lift + 2.5, ez + 0.5, range(r, 4.3, 5.0), range(r, 2.8, 3.2)]);
  }
  // A central top clump over the trunk and fillers between the boughs (5 to 7 in all).
  clumps.push([x + 0.5 + range(r, -1, 1), trunkTop + 9, z + 0.5 + range(r, -1, 1), range(r, 5.0, 5.6), range(r, 3.4, 3.8)]);
  const fillers = irange(r, 2, 7 - clumps.length);
  for (let i = 0; i < fillers; i++) {
    const a = a0 + Math.PI / nBranch + (i * Math.PI * 2) / nBranch + range(r, -0.3, 0.3);
    const d = range(r, 3.5, 5);
    clumps.push([x + 0.5 + Math.cos(a) * d, trunkTop + range(r, 7, 8.5), z + 0.5 + Math.sin(a) * d, range(r, 3.6, 4.4), range(r, 2.6, 3.0)]);
  }
  for (const [cx, cy, cz, cr, cry] of clumps) {
    kit.blob(cx, cy, cz, cr, 'leaf_dark', { ry: cry, add: true });
    grow(crownBox, cx, cy, cz, cr, cry);
  }
  shade(kit, crownBox, 'leaf_dark', 'leaf', 'leaf_light', 2, 0.4);

  const crown = [x + 0.5, trunkTop + 7, z + 0.5];
  if (opts.anchor) kit.anchor(opts.anchor, ...crown);
  kit.count('trees');
  return { crown, radius: 9 };
}

// ---------------------------------------------------------------- cherry blossom
export function blossom(kit, x, z, opts = {}) {
  const seed = opts.seed ?? 1;
  const r = prng(seed, 2);
  const lean = r() < 0.5 ? -1 : 1;
  const leanAxisX = r() < 0.5;
  const height = irange(r, 8, 9);

  // A 2x2 trunk that steps one block sideways every few courses: a gentle lean.
  let ox = 0;
  let oz = 0;
  const step = irange(r, 3, 4);
  for (let y = 0; y <= height; y++) {
    if (y > 0 && y % step === 0) {
      if (leanAxisX) ox += lean;
      else oz += lean;
    }
    kit.fill(x + ox, y, z + oz, x + ox + 1, y, z + oz + 1, 'log');
  }
  // Root flare one course.
  kit.fill(x - 1, 0, z, x + 2, 0, z + 1, 'log');
  kit.fill(x, 0, z - 1, x + 1, 0, z + 2, 'log');

  const topX = x + ox;
  const topZ = z + oz;
  const box = bounds();
  const n = irange(r, 2, 3);
  const a0 = range(r, 0, Math.PI * 2);
  let sum = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i * Math.PI * 2) / n + range(r, -0.4, 0.4);
    const reach = range(r, 4.2, 5.2);
    const cx = topX + 1 + Math.cos(a) * reach;
    const cz = topZ + 1 + Math.sin(a) * reach;
    const cy = height + range(r, 2.6, 3.4);
    limb(kit, [topX, height - 1, topZ], [Math.round(cx - 0.5), Math.round(cy - 1.5), Math.round(cz - 0.5)], 'log', 1);
    // Each cloud is a wide flat puff plus a smaller puff riding on top, off-centre.
    // Each cloud is a wide flat puff with a smaller puff tucked low beside it (outward, so clouds stay
    // apart and never stack into a ball).
    const cr = range(r, 3.2, 3.7);
    kit.blob(cx, cy, cz, cr, 'blossom', { ry: 1.9, add: true });
    const side = a + range(r, -1.2, 1.2);
    const tx = cx + Math.cos(side) * 1.8;
    const tz = cz + Math.sin(side) * 1.8;
    kit.blob(tx, cy + 0.9, tz, cr * 0.6, 'blossom', { ry: 1.5, add: true });
    grow(box, cx, cy + 0.9, cz, cr + 2, 3);
    sum = [sum[0] + cx, sum[1] + cy, sum[2] + cz];
  }
  const crown = [sum[0] / n, sum[1] / n + 1, sum[2] / n];

  // Fallen petals: flat pink chips on the ground, mostly under the clouds.
  const pr = prng(seed, 3);
  const petals = irange(pr, 10, 14);
  for (let i = 0; i < petals; i++) {
    const a = range(pr, 0, Math.PI * 2);
    const d = range(pr, 2, 6.5);
    kit.bit(crown[0] + Math.cos(a) * d, 0.01, crown[2] + Math.sin(a) * d, 0.45, 0.06, 0.35, 'flower_pink', 0);
  }
  if (opts.anchor) kit.anchor(opts.anchor, ...crown);
  kit.count('trees');
  return { crown, radius: 6 };
}

// ---------------------------------------------------------------- round tree
export function roundTree(kit, x, z, opts = {}) {
  const seed = opts.seed ?? 1;
  const r = prng(seed, 4);
  const trunkTop = irange(r, 5, 6);
  kit.fill(x, 0, z, x + 1, trunkTop + 2, z + 1, 'log');
  kit.set(x - 1, 0, z, 'log');
  kit.set(x + 2, 0, z + 1, 'log');

  const cx0 = x + 1;
  const cz0 = z + 1;
  const box = bounds();
  const clumps = [[cx0 + range(r, -0.5, 0.5), trunkTop + 4.5, cz0 + range(r, -0.5, 0.5), range(r, 3.8, 4.4), 3.2]];
  const n = irange(r, 3, 4);
  const a0 = range(r, 0, Math.PI * 2);
  for (let i = 0; i < n; i++) {
    const a = a0 + (i * Math.PI * 2) / n + range(r, -0.3, 0.3);
    const d = range(r, 1.8, 2.4);
    clumps.push([cx0 + Math.cos(a) * d, trunkTop + range(r, 3, 6), cz0 + Math.sin(a) * d, range(r, 2.8, 3.3), range(r, 2.4, 2.9)]);
  }
  clumps.push([cx0 + range(r, -1, 1), trunkTop + 7.2, cz0 + range(r, -1, 1), 2.6, 2.0]);
  for (const [cx, cy, cz, cr, cry] of clumps) {
    kit.blob(cx, cy, cz, cr, 'leaf', { ry: cry, add: true });
    grow(box, cx, cy, cz, cr, cry);
  }
  belly(kit, box, 'leaf', 'leaf_dark');
  shade(kit, box, 'leaf', 'leaf', 'leaf_light', 3, 0.5);
  kit.count('trees');
  return { crown: [cx0, trunkTop + 5, cz0], radius: 5 };
}

// ---------------------------------------------------------------- sapling
export function sapling(kit, x, z, opts = {}) {
  const seed = opts.seed ?? 1;
  const r = prng(seed, 5);
  kit.fill(x, 0, z, x, 3, z, 'log');
  const box = bounds();
  const clumps = [[x + 0.5, 4.8, z + 0.5, 2.1, 1.7]];
  const a = range(r, 0, Math.PI * 2);
  clumps.push([x + 0.5 + Math.cos(a) * 1.2, 4.0, z + 0.5 + Math.sin(a) * 1.2, 1.6, 1.3]);
  clumps.push([x + 0.5 - Math.cos(a) * 0.6, 6.0, z + 0.5 - Math.sin(a) * 0.6, 1.5, 1.2]);
  for (const [cx, cy, cz, cr, cry] of clumps) {
    kit.blob(cx, cy, cz, cr, 'leaf', { ry: cry, add: true });
    grow(box, cx, cy, cz, cr, cry);
  }
  belly(kit, box, 'leaf', 'leaf_dark');
  shade(kit, box, 'leaf', 'leaf', 'leaf_light', 1);
  kit.count('trees');
  return { crown: [x + 0.5, 5, z + 0.5], radius: 2 };
}

// ---------------------------------------------------------------- bush
export function bush(kit, x, z, opts = {}) {
  const seed = opts.seed ?? 1;
  const r = prng(seed, 6);
  const name = opts.color === 'leaf' ? 'leaf' : 'hedge';
  const w = opts.width ?? irange(r, 2, 4);
  const d = opts.depth ?? irange(r, 2, 3);
  const x0 = x - Math.floor((w - 1) / 2);
  const z0 = z - Math.floor((d - 1) / 2);
  // Bottom course full, top course inset at the corners: a soft, low cushion.
  kit.fill(x0, 0, z0, x0 + w - 1, 0, z0 + d - 1, name);
  for (let zz = z0; zz < z0 + d; zz++)
    for (let xx = x0; xx < x0 + w; xx++) {
      const corner = (xx === x0 || xx === x0 + w - 1) && (zz === z0 || zz === z0 + d - 1);
      if (!corner || (w <= 2 && d <= 2)) kit.set(xx, 1, zz, name);
    }
  // A small 2x2 cushion keeps three of its four top blocks; the missing one faces north, away from the camera.
  if (w <= 2 && d <= 2) {
    const gx = x0 + (r() < 0.5 ? 0 : 1);
    kit.clear(gx, 1, z0, gx, 1, z0);
  }
  if (opts.flowers) {
    const fr = prng(seed, 7);
    const tops = [];
    for (let zz = z0; zz < z0 + d; zz++) for (let xx = x0; xx < x0 + w; xx++) if (kit.get(xx, 1, zz) === name) tops.push([xx, zz]);
    // Two to four flower blocks, never side by side, so they read as separate blooms.
    const want = Math.min(4, Math.max(2, Math.round(tops.length / 3)));
    let placed = 0;
    for (let tries = 0; tries < 24 && placed < want && tops.length; tries++) {
      const j = Math.floor(fr() * tops.length);
      const [fx, fz] = tops.splice(j, 1)[0];
      const touching = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => kit.get(fx + dx, 1, fz + dz) === opts.flowers);
      if (touching) continue;
      kit.set(fx, 1, fz, opts.flowers);
      placed++;
    }
  }
  kit.count('bushes');
  return { center: [x0 + w / 2, 1, z0 + d / 2] };
}

// ---------------------------------------------------------------- preview layout
export function build(kit, at) {
  const { x, z } = at;
  oak(kit, x - 12, z - 12, { seed: 3, anchor: 'oak_crown' });
  blossom(kit, x + 8, z - 16, { seed: 11, anchor: 'blossom_petals_1' });
  blossom(kit, x + 16, z - 2, { seed: 27, anchor: 'blossom_petals_2' });
  roundTree(kit, x - 18, z + 8, { seed: 5 });
  roundTree(kit, x - 4, z + 6, { seed: 9 });
  sapling(kit, x + 8, z + 10, { seed: 2 });
  bush(kit, x - 12, z + 18, { seed: 1, width: 4, depth: 3 });
  bush(kit, x - 6, z + 18, { seed: 2, width: 3, depth: 3, flowers: 'flower_red' });
  bush(kit, x, z + 18, { seed: 3, width: 2, depth: 2, color: 'leaf' });
  bush(kit, x + 6, z + 18, { seed: 4, width: 4, depth: 2, flowers: 'flower_yellow' });
}
