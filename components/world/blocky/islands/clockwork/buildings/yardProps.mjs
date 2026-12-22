// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/yardProps.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop: yard props. Every function is (kit, at, opts = {}); at = { x, z } is the cell the prop's footprint is centred on
// (a w x d footprint covers at.x - floor(w/2) .. at.x + w - 1 - floor(w/2)). y 0 = first course above the ground. Free details are cut
// into pieces of at most 1.2 blocks (wrap). Footprint (x w, z d) / height in blocks:
//   gearHeap 4 x 4 / 3 · oilDrum 2 x 2 / 2 · tyreStack 3 x 3 / 3 · anvil 3 x 2 / 3 · wheelbarrow 4 x 2 / 2 · ladder 2 x 1 / 8 (leaning, +z lean)
//   rustTractor 7 x 4 / 5 (on four sleeper blocks) · lampPost 1 x 1 / 7 (iron post, caged lantern; anchor lampLantern) · brassPad 4 x 4 / 0.5
//   flowerBed 12 x 4 / 2 (6 x 2 m) · railTrack(kit, x0, x1, z): 2 wide, from x0 to x1 · maple (copper crown, 11 x 11 / ~16, = roundTree recoloured)
//   crateStack 2 x 2 / 4 · gearPost 1 x 1 / 3 (a post with a small gear)

import { wrap, gearXY } from '../kitUtil.mjs';
import * as trees from '../../../buildings/trees.mjs';
import * as home from '../../../buildings/props.mjs';

export const barrel = home.barrel;
export const crate = home.crate;

const cell = (at, w, d) => ({ x0: at.x - Math.floor(w / 2), z0: at.z - Math.floor(d / 2) });

export function gearHeap(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cells4(at);
  kit.fill(x0 + 1, 0, z0 + 1, x0 + 2, 0, z0 + 2, 'iron');
  kit.fill(x0, 0, z0 + 1, x0, 0, z0 + 2, 'iron');
  kit.fill(x0 + 3, 0, z0 + 1, x0 + 3, 0, z0 + 2, 'iron');
  kit.fill(x0 + 1, 0, z0, x0 + 2, 0, z0, 'iron');
  const cols = ['brass', 'copper_cw', 'steel', 'brass', 'steel_blue', 'copper_cw'];
  const spots = [[0.1, 1, 0.2, 1.7], [2.0, 1, 0.1, 1.6], [0.9, 1, 1.9, 1.8], [2.3, 1, 2.1, 1.5], [1.0, 1.4, 0.9, 1.7], [1.7, 1.8, 1.5, 1.2]];
  spots.forEach(([dx, y, dz, s], i) => {
    kit.detail(x0 + dx, y, z0 + dz, x0 + dx + s, y + 0.35, z0 + dz + s, cols[i]);
    kit.detail(x0 + dx + s * 0.35, y + 0.35, z0 + dz + s * 0.35, x0 + dx + s * 0.65, y + 0.55, z0 + dz + s * 0.65, 'iron');
    for (const [ax, az] of [[0, 0.5], [1, 0.5], [0.5, 0], [0.5, 1]]) kit.detail(x0 + dx + ax * s - 0.12, y, z0 + dz + az * s - 0.12, x0 + dx + ax * s + 0.12, y + 0.3, z0 + dz + az * s + 0.12, cols[i]);
  });
  kit.count('gear heaps');
}
const cells4 = (at) => cell(at, 4, 4);

export function oilDrum(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const c = opts.colour || 'steel_blue';
  kit.cyl(at.x, at.z, 0, 1, 1.02, c);
  kit.detail(at.x - 1.0, 0.4, at.z - 1.0, at.x + 1.0, 0.6, at.z + 1.0, 'iron');
  kit.detail(at.x - 1.0, 1.4, at.z - 1.0, at.x + 1.0, 1.6, at.z + 1.0, 'iron');
  kit.detail(at.x - 0.3, 2.0, at.z - 0.3, at.x + 0.3, 2.12, at.z + 0.3, 'brass');
  kit.count('oil drums');
}

export function tyreStack(rawKit, at) {
  const kit = wrap(rawKit);
  const cx = at.x + 0.5;
  const cz = at.z + 0.5;
  kit.cyl(cx, cz, 0, 0, 1.75, 'ink', { hollow: true });
  kit.cyl(cx, cz, 1, 1, 1.75, 'iron', { hollow: true });
  kit.cyl(cx, cz, 2, 2, 1.75, 'ink', { hollow: true });
  kit.fill(at.x, 0, at.z, at.x, 0, at.z, 'ink');
  kit.detail(cx - 0.35, 2.9, cz - 0.35, cx + 0.35, 3.0, cz + 0.35, 'steel');
  kit.count('tyre stacks');
}

export function anvil(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cell(at, 3, 2);
  kit.fill(x0 + 1, 0, z0, x0 + 2, 1, z0 + 1, 'log');
  kit.detail(x0 + 0.8, 2, z0 + 0.2, x0 + 2.2, 2.5, z0 + 1.8, 'iron');
  kit.detail(x0 + 1.1, 2.5, z0 + 0.5, x0 + 1.9, 2.8, z0 + 1.5, 'iron');
  kit.detail(x0 + 0.5, 2.8, z0 + 0.3, x0 + 2.5, 3.05, z0 + 1.7, 'steel');
  kit.detail(x0 + 2.5, 2.8, z0 + 0.7, x0 + 3.0, 3.0, z0 + 1.3, 'steel');
  kit.detail(x0 + 0.4, 0.9, z0 - 0.5, x0 + 0.8, 1.1, z0 - 0.2, 'iron'); // tongs on the ground
  kit.count('anvils');
}

export function wheelbarrow(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cell(at, 4, 2);
  kit.detail(x0 + 0.5, 0.9, z0 + 0.1, x0 + 2.5, 1.5, z0 + 1.9, 'steel_blue');
  kit.detail(x0 + 0.6, 1.5, z0 + 0.2, x0 + 2.4, 1.8, z0 + 1.8, 'iron');
  kit.detail(x0 + 0.7, 1.55, z0 + 0.4, x0 + 2.2, 1.8, z0 + 1.6, 'wheat'); // a load of straw? no: sand-coloured grit
  kit.detail(x0 + 2.5, 0.2, z0 + 0.8, x0 + 3.0, 1.0, z0 + 1.2, 'iron'); // wheel
  kit.detail(x0 + 2.6, 0.1, z0 + 0.7, x0 + 3.0, 0.9, z0 + 0.8, 'ink');
  kit.detail(x0 - 0.5, 1.2, z0 + 0.3, x0 + 0.6, 1.35, z0 + 0.5, 'plank');
  kit.detail(x0 - 0.5, 1.2, z0 + 1.5, x0 + 0.6, 1.35, z0 + 1.7, 'plank');
  kit.detail(x0 + 0.6, 0, z0 + 0.2, x0 + 0.8, 1.0, z0 + 0.4, 'plank_dark');
  kit.detail(x0 + 0.6, 0, z0 + 1.6, x0 + 0.8, 1.0, z0 + 1.8, 'plank_dark');
  kit.count('wheelbarrows');
}

export function ladder(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const x = at.x + 0.3;
  const z = at.z;
  const lean = opts.lean ?? 0.9; // metres of lean toward -z, in blocks
  for (const dx of [0, 1.1]) {
    for (let k = 0; k < 8; k++) kit.detail(x + dx, k, z + 0.9 - (lean * k) / 8 - 0.1, x + dx + 0.18, k + 1, z + 1.0 - (lean * k) / 8 + 0.1, 'plank');
  }
  for (let k = 0; k < 7; k++) kit.detail(x, k + 0.8, z + 0.9 - (lean * (k + 0.8)) / 8, x + 1.28, k + 0.95, z + 1.0 - (lean * (k + 0.8)) / 8 + 0.05, 'plank_dark');
  kit.count('ladders');
}

export function rustTractor(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cell(at, 7, 4);
  for (const [dx, dz] of [[0, 0], [6, 0], [0, 3], [6, 3]]) kit.fill(x0 + dx, 0, z0 + dz, x0 + dx, 0, z0 + dz, 'timber'); // blocks it stands on
  kit.fill(x0 + 1, 1, z0 + 1, x0 + 5, 2, z0 + 2, 'brick'); // body
  kit.fill(x0 + 4, 1, z0 + 1, x0 + 6, 2, z0 + 2, 'copper_cw'); // hood
  kit.fill(x0 + 1, 3, z0 + 1, x0 + 2, 3, z0 + 2, 'plank_dark'); // seat
  kit.detail(x0 + 1.0, 3.0, z0 + 1.0, x0 + 1.4, 4.4, z0 + 2.0, 'iron');
  kit.detail(x0 + 5.0, 3.0, z0 + 1.4, x0 + 5.3, 4.8, z0 + 1.7, 'iron'); // exhaust
  kit.detail(x0 + 4.9, 4.8, z0 + 1.3, x0 + 5.4, 5.0, z0 + 1.8, 'iron');
  for (const dz of [-0.45, 3.0]) { // big rear wheels (y-z discs) and small front ones
    kit.detail(x0 + 0.9, 1.0, z0 + dz + 0.9, x0 + 2.5, 3.4, z0 + dz + 1.5, 'iron');
    kit.detail(x0 + 1.3, 1.5, z0 + dz + 0.75, x0 + 2.1, 2.9, z0 + dz + 0.9, 'timber');
    kit.detail(x0 + 4.4, 1.0, z0 + dz + 0.9, x0 + 5.6, 2.3, z0 + dz + 1.5, 'iron');
  }
  kit.detail(x0 + 0.6, 1.0, z0 + 1.2, x0 + 5.8, 1.15, z0 + 1.8, 'ink'); // axle shadow
  kit.detail(x0 + 5.8, 1.3, z0 + 1.1, x0 + 6.2, 1.9, z0 + 1.9, 'iron'); // grille
  kit.detail(x0 + 2.5, 2.1, z0 + 0.95, x0 + 3.5, 2.5, z0 + 1.0, 'cream'); // peeling paint patch
  kit.count('rusting tractor');
}

export function lampPost(rawKit, at) {
  const kit = wrap(rawKit);
  const cx = at.x + 0.5;
  const cz = at.z + 0.5;
  kit.set(at.x, 0, at.z, 'iron');
  kit.detail(cx - 0.4, 1, cz - 0.4, cx + 0.4, 1.4, cz + 0.4, 'iron');
  kit.detail(cx - 0.14, 1.4, cz - 0.14, cx + 0.14, 5.2, cz + 0.14, 'iron');
  kit.detail(cx - 0.26, 2.6, cz - 0.26, cx + 0.26, 2.8, cz + 0.26, 'brass');
  kit.detail(cx - 0.45, 5.2, cz - 0.45, cx + 0.45, 5.4, cz + 0.45, 'iron'); // table
  kit.lantern(cx, 6.0, cz);
  // the cage: four corner bars and a cap (kit.lantern draws its own small cap at +0.45)
  for (const [dx, dz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) kit.detail(cx + dx - 0.05, 5.4, cz + dz - 0.05, cx + dx + 0.05, 6.5, cz + dz + 0.05, 'iron');
  kit.detail(cx - 0.12, 6.65, cz - 0.12, cx + 0.12, 6.95, cz + 0.12, 'brass');
  kit.anchor('lampLantern', cx, 6.0, cz);
  kit.count('lamp posts');
}

export function brassPad(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cell(at, 4, 4);
  kit.fill(x0, -1, z0, x0 + 3, -1, z0 + 3, 'brass');
  kit.fill(x0 + 1, -1, z0 + 1, x0 + 2, -1, z0 + 2, 'flagstone');
  for (const [dx, dz] of [[0, 0], [3, 0], [0, 3], [3, 3]]) kit.detail(x0 + dx + 0.3, 0, z0 + dz + 0.3, x0 + dx + 0.7, 0.15, z0 + dz + 0.7, 'iron');
  kit.count('brass pads');
}

export function flowerBed(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cell(at, 12, 4);
  const [c1, c2] = opts.colours || ['flower_yellow', 'flower_red'];
  kit.fill(x0, 0, z0, x0 + 11, 0, z0 + 3, 'timber');
  kit.fill(x0 + 1, 0, z0 + 1, x0 + 10, 0, z0 + 2, 'dirt');
  kit.detail(x0 - 0.1, 0.5, z0 - 0.1, x0 + 12.1, 0.8, z0 + 0.15, 'plank_dark');
  kit.detail(x0 - 0.1, 0.5, z0 + 3.85, x0 + 12.1, 0.8, z0 + 4.1, 'plank_dark');
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
    const c = (i + j) % 3 === 0 ? c2 : c1;
    kit.bit(x0 + 1.5 + i, 0.9, z0 + 1.5 + j, 0.4, 0.5, 0.4, c, 1);
    kit.bit(x0 + 1.5 + i, 0.5, z0 + 1.5 + j, 0.15, 0.6, 0.15, 'stem', 1);
  }
  kit.count('flower beds');
}

export function railTrack(rawKit, x0, x1, z) {
  const kit = wrap(rawKit);
  kit.fill(x0, -1, z, x1, -1, z + 1, 'rock');
  for (let x = x0; x <= x1; x += 1) kit.detail(x + 0.1, -0.0, z + 0.05, x + 0.55, 0.12, z + 1.95, 'timber');
  for (const dz of [0.35, 1.5]) kit.detail(x0, 0.12, z + dz, x1 + 1, 0.3, z + dz + 0.15, 'steel');
  kit.count('rail track');
}

export function maple(rawKit, at, opts = {}) {
  const out = trees.roundTree(rawKit, at.x, at.z, opts);
  const R = 7;
  for (let y = 0; y <= 20; y++) for (let z = at.z - R; z <= at.z + R + 2; z++) for (let x = at.x - R; x <= at.x + R + 2; x++) {
    const n = rawKit.get(x, y, z);
    if (n === 'leaf') rawKit.set(x, y, z, 'copper_cw');
    else if (n === 'leaf_dark') rawKit.set(x, y, z, 'brick');
    else if (n === 'leaf_light') rawKit.set(x, y, z, 'pumpkin');
  }
  return out;
}

export function crateStack(rawKit, at) {
  home.crate(rawKit, at.x, at.z);
  const kit = wrap(rawKit);
  kit.fill(at.x - 1, 2, at.z - 1, at.x, 3, at.z, 'crate_dark');
  kit.detail(at.x - 0.8, 3.95, at.z - 0.8, at.x - 0.1, 4.05, at.z - 0.1, 'brass');
}

export function gearPost(rawKit, at) {
  const kit = wrap(rawKit);
  kit.fill(at.x, 0, at.z, at.x, 2, at.z, 'timber');
  gearXY(kit, at.x + 0.5, 3, at.z, 1.5, 'brass', { teeth: 6, spokes: 0, hubName: 'iron' });
}
