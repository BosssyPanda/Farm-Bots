// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/buildings/gardenprops.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// Garden props of the Hedge Maze island: the entrance arch, the fountain, the Topiary Tree, the Quicksort Row, the Gourd Patch and the
// small yard things (bench, urn, sundial, wheelbarrow, topiary ball, shear rack, hose reel, cypress, lamp post, spiral topiary).
// Every function is build-style: fn(kit, at, opts) with at = { x, z } the block the footprint is centred on (see each header). One block
// is half a metre; y = 0 is the first course above the ground; +z south. opts.hedge / opts.cap pick the hedge colours (option B swaps them).
// Anchors are absolute blocks and named in each function.

const HEDGE = (o) => o.hedge || 'hedge';
const CAP = (o) => o.cap || 'leaf_light';

// ---------------------------------------------------------------- entrance arch: 8 wide (x) x 2 deep (z) x 9 tall (4.5 m)
// Two marble posts (2 x 2 blocks, 7 tall, brass caps, a lantern each) carry a hedge arch; the opening is 4 blocks wide and 6 high.
// The arch faces south (Bossy walks through it northward). at = the middle of the 8 cells (cells at.x-4 .. at.x+3).
// Anchors: arch_lantern0 (west), arch_lantern1 (east), arch_gate (the middle of the opening on the ground).
export function entranceArch(kit, at, o = {}) {
  const h = HEDGE(o);
  const x0 = at.x - 4;
  const x1 = at.x + 3;
  const z0 = at.z - 1;
  const z1 = at.z;
  // marble posts, footing course in stone
  for (const px of [x0, x1 - 1]) {
    kit.fill(px, 0, z0, px + 1, 0, z1, 'stone');
    kit.fill(px, 1, z0, px + 1, 6, z1, 'marble');
    kit.fill(px, 7, z0, px + 1, 7, z1, 'brass'); // cap
    kit.detail(px - 0.15, 1, z0 - 0.15, px + 2.15, 1.4, z1 + 1.15, 'marble'); // plinth lip
    kit.detail(px - 0.1, 6.6, z0 - 0.1, px + 2.1, 7, z1 + 1.1, 'marble'); // capital lip
    kit.detail(px + 0.45, 2, z0 - 0.06, px + 1.55, 5.5, z0, 'stone'); // a recessed panel on the front
  }
  // hedge arch: a deep bar over the opening and hedge shoulders down to the posts, rounded corners
  const ox0 = x0 + 2; // opening x0 .. x1 - 2
  const ox1 = x1 - 2;
  kit.fill(x0 + 2, 7, z0, x1 - 2, 8, z1, h);
  kit.fill(x0, 8, z0, x1, 8, z1, h);
  kit.fill(x0 + 1, 9, z0, x1 - 1, 9, z1, CAP(o));
  kit.fill(x0, 8, z0, x1, 8, z1, h);
  // arch shoulders spring from the posts (clip the inner lower corners of the bar into a curve)
  kit.set(ox0, 7, z0, h);
  kit.set(ox0, 7, z1, h);
  kit.set(ox1, 7, z0, h);
  kit.set(ox1, 7, z1, h);
  kit.fill(ox0 + 1, 7, z0, ox1 - 1, 7, z1, 'air');
  kit.set(ox0, 6, z0, h);
  kit.set(ox0, 6, z1, h);
  kit.set(ox1, 6, z0, h);
  kit.set(ox1, 6, z1, h);
  // a topiary finial in gold-green on the crown and a ball on each post
  kit.blob(at.x, 10.2, at.z - 0.3, 1.3, CAP(o));
  kit.fill(at.x - 1, 9, z0, at.x, 9, z1, CAP(o));
  for (const px of [x0 + 1, x1 - 0]) kit.blob(px, 8.6, at.z - 0.2, 1.1, h, {});
  // lanterns hang from iron hooks on the front of each post
  for (const [i, lx] of [[0, x0 + 2.4], [1, x1 - 0.4]]) {
    kit.detail(lx - 0.08, 3.5, z1 + 1.0, lx + 0.08, 5.2, z1 + 1.16, 'iron');
    kit.lantern(lx, 3.2, z1 + 1.15);
    kit.anchor(`arch_lantern${i}`, lx, 3.2, z1 + 1.15);
  }
  kit.anchor('arch_gate', at.x, 0, at.z);
  kit.count('entrance arch');
}

// ---------------------------------------------------------------- fountain: 8 x 8 blocks (4 m) basin, 4 tall at the pedestal top
// Marble basin ring, water, a pedestal with two stacked bowls; the jet is a particle effect that starts at the anchor
// fountain_jet (absolute blocks, the top of the pedestal). at = the middle of the basin.
export function fountain(kit, at, o = {}) {
  const x0 = at.x - 4;
  const z0 = at.z - 4;
  for (let z = z0; z < z0 + 8; z++) {
    for (let x = x0; x < x0 + 8; x++) {
      const d = Math.hypot(x + 0.5 - at.x, z + 0.5 - at.z);
      if (d >= 4.1) continue;
      if (d >= 3.1) {
        kit.set(x, 0, z, 'marble');
        kit.set(x, 1, z, d >= 3.55 ? 'marble' : 'air');
      } else {
        kit.set(x, -1, z, 'water');
        kit.set(x, -2, z, 'stone');
      }
    }
  }
  // lip on the rim: a thin brass-free moulding
  kit.detail(at.x - 3.2, 1.0, at.z - 3.2, at.x + 3.2, 1.2, at.z + 3.2, 'marble');
  // pedestal and bowls
  kit.fill(at.x - 1, 0, at.z - 1, at.x, 3, at.z, 'marble');
  kit.cyl(at.x, at.z, 3, 3, 2.6, 'marble');
  kit.cyl(at.x, at.z, 4, 4, 2.0, 'water');
  kit.fill(at.x - 1, 4, at.z - 1, at.x, 4, at.z, 'marble');
  kit.fill(at.x - 1, 5, at.z - 1, at.x, 6, at.z, 'marble');
  kit.cyl(at.x, at.z, 7, 7, 1.7, 'marble');
  kit.set(at.x - 1, 8, at.z - 1, 'brass');
  kit.anchor('fountain_jet', at.x, 8.6, at.z);
  kit.anchor('fountain', at.x, 0, at.z);
  kit.count('fountain');
}

// ---------------------------------------------------------------- Topiary Tree: a binary tree of 7 hedge spheres, 3 levels, 5 m (10 blocks)
// Footprint 10 x 10 blocks (cells at.x-5 .. at.x+4), 10 tall. Anchors topiaryNode0..6 (absolute blocks, sphere centres) in the order a
// traversal would visit them: 0 root, 1 left child, 2 its left, 3 its right, 4 right child, 5 its left, 6 its right.
export function topiaryTree(kit, at, o = {}) {
  const h = HEDGE(o);
  const cap = CAP(o);
  // trunk
  kit.fill(at.x - 1, 0, at.z - 1, at.x, 1, at.z, 'stone'); // a stone pot
  kit.fill(at.x - 1, 2, at.z - 1, at.x, 3, at.z, 'timber');
  const nodes = [
    [0, 4.6, 0, 2.3], // root
    [-2.2, 7.0, 0, 1.75],
    [-3.8, 9.0, 0, 1.2],
    [-0.6, 9.0, 0, 1.2],
    [2.2, 7.0, 0, 1.75],
    [0.6, 9.0, 0, 1.2],
    [3.8, 9.0, 0, 1.2],
  ];
  const links = [[0, 1], [0, 4], [1, 2], [1, 3], [4, 5], [4, 6]];
  for (const [a, b] of links) {
    const A = nodes[a];
    const Bn = nodes[b];
    const n = 5;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = at.x + A[0] + (Bn[0] - A[0]) * t;
      const y = A[1] + (Bn[1] - A[1]) * t;
      kit.detail(x - 0.18, y - 0.18, at.z - 0.18, x + 0.18, y + 0.18, at.z + 0.18, 'timber');
    }
  }
  nodes.forEach(([dx, y, dz, r], i) => {
    kit.blob(at.x + dx, y, at.z + dz, r, h);
    kit.blob(at.x + dx, y + r * 0.35, at.z + dz, r * 0.72, cap, { add: true });
    kit.anchor(`topiaryNode${i}`, at.x + dx, y, at.z + dz);
  });
  kit.count('topiary tree');
}

// ---------------------------------------------------------------- Quicksort Row: 8 hedge pillars 0.5 m wide, 1.0 to 4.0 m tall, shuffled
// Footprint 16 x 2 blocks (cells at.x-8 .. at.x+7, z at.z-1 .. at.z); pillar i stands at x = at.x - 7 + 2 i, one block wide.
// One pillar carries a gold ring (the pivot). Anchors quicksort0..7 (absolute blocks, top of each pillar) and quicksortPivot.
export const QUICKSORT_HEIGHTS = [6, 3, 8, 2, 5, 7, 4, 5]; // blocks, shuffled; the pivot is the last 5
export function quicksortRow(kit, at, o = {}) {
  const h = HEDGE(o);
  kit.fill(at.x - 8, 0, at.z - 1, at.x + 7, 0, at.z, 'stone');
  QUICKSORT_HEIGHTS.forEach((ht, i) => {
    const x = at.x - 7 + 2 * i;
    const z = at.z - 1 + (i % 2 ? 0 : 0);
    kit.fill(x, 1, z, x, ht - 1, z, h);
    kit.set(x, ht, z, CAP(o));
    kit.anchor(`quicksort${i}`, x + 0.5, ht + 1, z + 0.5);
  });
  // the pivot ring: a gold collar round the last pillar
  const pi = QUICKSORT_HEIGHTS.length - 1;
  const px = at.x - 7 + 2 * pi;
  kit.detail(px - 0.25, 2.5, at.z - 1 - 0.25, px + 1.25, 3.0, at.z - 1 + 1.25, 'hat');
  kit.anchor('quicksortPivot', px + 0.5, 2.75, at.z - 0.5);
  kit.count('quicksort pillars', QUICKSORT_HEIGHTS.length);
}

// ---------------------------------------------------------------- Gourd Patch: 6 x 4 tiles (12 x 8 blocks) of soil with a low hedge border and gourds
// Footprint 14 x 10 blocks (border included), cells at.x-7 .. at.x+6 and at.z-5 .. at.z+4. Anchors gourdPatch (the middle).
export function gourdPatch(kit, at, o = {}) {
  const h = HEDGE(o);
  const x0 = at.x - 6;
  const z0 = at.z - 4;
  kit.fill(x0, -1, z0, x0 + 11, -1, z0 + 7, 'soil');
  kit.walls(at.x - 7, 0, at.z - 5, at.x + 6, 0, at.z + 4, h);
  kit.walls(at.x - 7, 1, at.z - 5, at.x + 6, 1, at.z + 4, CAP(o));
  // gaps in the border where the rows are reached (south side)
  kit.clear(at.x - 1, 0, at.z + 4, at.x, 1, at.z + 4);
  // gourds: pumpkins and melons, a merged pair, vines
  const gourds = [[-5, -3, 1, 'pumpkin'], [-3, -2, 1, 'melon'], [-1, -3, 1, 'pumpkin'], [1, -2, 2, 'pumpkin'], [4, -3, 1, 'melon_stripe'], [-5, 0, 1, 'melon'],
    [-3, 1, 1, 'pumpkin'], [0, 0, 1, 'melon_stripe'], [3, 1, 1, 'pumpkin'], [-4, 3, 1, 'pumpkin'], [-1, 3, 1, 'melon'], [2, 3, 2, 'pumpkin'], [5, 2, 1, 'melon']];
  for (const [dx, dz, s, c] of gourds) {
    kit.fill(at.x + dx, 0, at.z + dz, at.x + dx + s - 1, s - 1, at.z + dz + s - 1, c);
    if (s === 1) kit.bit(at.x + dx + 0.5, 1, at.z + dz + 0.5, 0.2, 0.25, 0.2, 'stem', 0.6);
    else kit.bit(at.x + dx + 1, 2, at.z + dz + 1, 0.25, 0.3, 0.25, 'stem', 0.6);
  }
  for (const [dx, dz] of [[-4, -1], [-2, 0], [0, -2], [2, -1], [4, 0], [-3, 2], [1, 2], [4, 3], [-6, 1]]) kit.bit(at.x + dx + 0.5, 0.05, at.z + dz + 0.5, 0.7, 0.14, 0.4, 'leaf_dark', 0.5);
  kit.anchor('gourdPatch', at.x, 0, at.z);
  kit.count('gourds', gourds.length);
}

// ---------------------------------------------------------------- Hedge Cutter parking mark and tool shed handled in the plan; small yard things below
// bench: 4 x 1.. marble bench, 4 wide (x) x 2 deep (z), 2 tall. facing 's' (seat toward +z) or 'n', 'e', 'w'.
export function bench(kit, at, o = {}) {
  const face = o.face || 's';
  const alongX = face === 's' || face === 'n';
  const [w, d] = alongX ? [4, 2] : [2, 4];
  const x0 = at.x - Math.floor(w / 2);
  const z0 = at.z - Math.floor(d / 2);
  // legs at the ends, seat slab, a back on the far side
  if (alongX) {
    kit.fill(x0, 0, z0, x0, 0, z0 + 1, 'marble');
    kit.fill(x0 + 3, 0, z0, x0 + 3, 0, z0 + 1, 'marble');
    kit.detail(x0, 1, z0, x0 + 4, 1.25, z0 + 2, 'marble');
    const bz = face === 's' ? z0 : z0 + 1.7;
    kit.detail(x0 + 0.1, 1.25, bz, x0 + 3.9, 2.1, bz + 0.3, 'marble');
  } else {
    kit.fill(x0, 0, z0, x0 + 1, 0, z0, 'marble');
    kit.fill(x0, 0, z0 + 3, x0 + 1, 0, z0 + 3, 'marble');
    kit.detail(x0, 1, z0, x0 + 2, 1.25, z0 + 4, 'marble');
    const bx = face === 'e' ? x0 : x0 + 1.7;
    kit.detail(bx, 1.25, z0 + 0.1, bx + 0.3, 2.1, z0 + 3.9, 'marble');
  }
  kit.count('benches');
}

// urn: 1 x 1 block, 3 tall: a marble urn on a plinth with a green plume
export function urn(kit, at, o = {}) {
  kit.set(at.x, 0, at.z, 'marble');
  kit.detail(at.x + 0.1, 1, at.z + 0.1, at.x + 0.9, 2.1, at.z + 0.9, 'marble');
  kit.detail(at.x - 0.05, 2.1, at.z - 0.05, at.x + 1.05, 2.4, at.z + 1.05, 'marble');
  kit.bit(at.x + 0.5, 2.4, at.z + 0.5, 0.7, 0.7, 0.7, o.flower || 'leaf', 1.1);
  kit.bit(at.x + 0.5, 2.9, at.z + 0.5, 0.4, 0.4, 0.4, o.flower2 || 'flower_cream', 1.4);
  kit.count('urns');
}

// topiary ball: 2 x 2 blocks, 3 tall, on a stone foot
export function topiaryBall(kit, at, o = {}) {
  kit.fill(at.x, 0, at.z, at.x, 0, at.z, 'stone');
  kit.blob(at.x + 0.5, 1.9, at.z + 0.5, 1.45, HEDGE(o));
  kit.blob(at.x + 0.5, 2.4, at.z + 0.5, 0.9, CAP(o), { add: true });
  kit.count('topiary balls');
}

// sundial: 2 x 2 blocks, 3 tall: a marble column with a brass dial and a gnomon
export function sundial(kit, at) {
  kit.fill(at.x, 0, at.z, at.x + 1, 0, at.z + 1, 'stone');
  kit.fill(at.x, 1, at.z, at.x, 1, at.z, 'marble');
  kit.detail(at.x - 0.2, 2, at.z - 0.2, at.x + 1.2, 2.3, at.z + 1.2, 'brass');
  kit.detail(at.x + 0.5, 2.3, at.z + 0.2, at.x + 0.65, 2.9, at.z + 0.95, 'brass');
  kit.count('sundials');
}

// wheelbarrow: 3 x 1.5 blocks, 1.5 tall: timber tray, one wheel, two handles, a pile of cuttings
export function wheelbarrow(kit, at) {
  kit.detail(at.x + 0.4, 0.5, at.z, at.x + 2.0, 1.0, at.z + 1.3, 'plank_dark');
  kit.detail(at.x + 0.5, 1.0, at.z + 0.1, at.x + 1.9, 1.3, at.z + 1.2, 'leaf');
  kit.detail(at.x + 0.2, 0.0, at.z + 0.45, at.x + 0.5, 0.7, at.z + 0.85, 'iron'); // wheel
  kit.detail(at.x + 2.0, 0.55, at.z + 0.1, at.x + 3.1, 0.7, at.z + 0.25, 'timber'); // handles
  kit.detail(at.x + 2.0, 0.55, at.z + 1.05, at.x + 3.1, 0.7, at.z + 1.2, 'timber');
  kit.detail(at.x + 1.6, 0.0, at.z + 0.1, at.x + 1.8, 0.55, at.z + 0.3, 'timber');
  kit.detail(at.x + 1.6, 0.0, at.z + 1.0, at.x + 1.8, 0.55, at.z + 1.2, 'timber');
  kit.count('wheelbarrows');
}

// shear rack: 3 x 1 blocks, 2.5 tall: a timber frame with three pairs of long shears
export function shearRack(kit, at) {
  kit.detail(at.x, 0, at.z, at.x + 0.2, 2.2, at.z + 0.3, 'timber');
  kit.detail(at.x + 2.8, 0, at.z, at.x + 3.0, 2.2, at.z + 0.3, 'timber');
  kit.detail(at.x, 2.0, at.z, at.x + 3.0, 2.25, at.z + 0.3, 'timber');
  kit.detail(at.x, 1.0, at.z, at.x + 3.0, 1.15, at.z + 0.3, 'timber');
  for (let i = 0; i < 3; i++) {
    kit.detail(at.x + 0.4 + i * 0.85, 1.1, at.z + 0.32, at.x + 0.55 + i * 0.85, 1.9, at.z + 0.42, 'steel');
    kit.detail(at.x + 0.3 + i * 0.85, 0.5, at.z + 0.32, at.x + 0.4 + i * 0.85, 1.1, at.z + 0.42, 'iron');
    kit.detail(at.x + 0.6 + i * 0.85, 0.5, at.z + 0.32, at.x + 0.7 + i * 0.85, 1.1, at.z + 0.42, 'iron');
  }
  kit.count('shear racks');
}

// hose reel: 2 x 1.5 blocks, 2 tall: a green drum on iron legs with a loop of hose
export function hoseReel(kit, at) {
  kit.detail(at.x, 0, at.z, at.x + 0.2, 1.4, at.z + 1.3, 'iron');
  kit.detail(at.x + 1.8, 0, at.z, at.x + 2.0, 1.4, at.z + 1.3, 'iron');
  kit.detail(at.x + 0.2, 0.6, at.z + 0.1, at.x + 1.8, 1.5, at.z + 1.2, 'shutter_green');
  kit.detail(at.x + 0.3, 0.7, at.z + 1.2, at.x + 1.7, 1.4, at.z + 1.3, 'leaf_dark');
  kit.detail(at.x + 2.0, 0.0, at.z + 0.5, at.x + 2.8, 0.15, at.z + 0.7, 'shutter_green');
  kit.count('hose reels');
}

// cypress: 2 x 2 blocks at the foot, a slim dark column. height in blocks (12 = 6 m)
export function cypress(kit, at, o = {}) {
  const ht = o.height || 12;
  const c = o.colour || 'hedge_yew';
  kit.fill(at.x, 0, at.z, at.x, 1, at.z, 'timber');
  for (let y = 2; y < ht; y++) {
    const t = (y - 2) / (ht - 2);
    const r = 1.6 * (1 - Math.pow(t, 1.6)) + 0.35;
    kit.cyl(at.x + 0.5, at.z + 0.5, y, y, Math.max(0.6, r), c);
  }
  kit.set(at.x, ht, at.z, c);
  kit.count('cypress');
}

// lamp post: 1 block, 6 tall (3 m): iron with a lantern; light spreads 12 blocks. Returns the lantern centre.
export function lampPost(kit, at) {
  kit.fill(at.x, 0, at.z, at.x, 0, at.z, 'stone');
  const cx = at.x + 0.5;
  const cz = at.z + 0.5;
  kit.detail(cx - 0.12, 1, cz - 0.12, cx + 0.12, 5, cz + 0.12, 'iron');
  kit.detail(cx - 0.22, 1, cz - 0.22, cx + 0.22, 1.5, cz + 0.22, 'iron');
  kit.detail(cx - 0.4, 5.4, cz - 0.4, cx + 0.4, 5.5, cz + 0.4, 'iron');
  kit.lantern(cx, 5.0, cz);
  kit.count('lamp posts');
  return [cx, 5.0, cz];
}

// spiral topiary: a hedge cone of 4 discs wound as a spiral band, 6 blocks tall, for the islet
export function spiralTopiary(kit, at, o = {}) {
  const h = HEDGE(o);
  kit.fill(at.x - 1, 0, at.z - 1, at.x, 0, at.z, 'stone');
  for (let y = 1; y < 12; y++) {
    const r = 2.6 - (y - 1) * 0.2;
    if (r < 0.5) break;
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const phase = (y * 0.55) % (Math.PI * 2);
      const keep = Math.cos(a - phase) > -0.15;
      if (!keep) continue;
      const x = Math.round(at.x + Math.cos(a) * r);
      const z = Math.round(at.z + Math.sin(a) * r);
      kit.set(x, y, z, k % 7 === 0 ? CAP(o) : h);
    }
    kit.cyl(at.x, at.z, y, y, Math.max(0.6, r - 0.9), h);
  }
  kit.set(at.x - 1, 12, at.z - 1, 'hat');
  kit.count('spiral topiary');
}
