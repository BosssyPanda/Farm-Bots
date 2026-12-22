// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/buildings/lhProps.js). Changes: D0, D25. To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse: lamp posts, the wind-bent sea pine, the yard clutter (22 pieces), sea-grass tufts and rim rocks, and the islets' own props.
// Blocks (0.5 m); every function takes (kit, x, z, opts) with the cell (x, z), grass level y = 0. Everything is small and plain-coloured.
//
//   lampPost(kit, x, z)            3 m tall (iron post, brass cap, warm lantern, brass ring). Returns the lantern centre [x, y, z].
//   seaPine(kit, x, z, { seed, lean, height })   wind-bent: the trunk leans east, the foliage streams east in flat pads. Footprint about 8 x 6, up to 10 tall
//   scatter(kit, land, option, rnd)              the 22 yard props round the cottage, the boathouse and the deck rim, 14 sea-grass tufts, rim rocks
//   isletProps(kit, name, option)                the bell buoy on its rock (islet 'bell') and the teal beacon pole (islet 'beacon')
// Yard clutter counts (brief): 4 lobster crates, 3 barrels, 3 coiled ropes, 2 anchors, 4 buoys, 1 net rack, 1 bench, 1 bell post, 3 stacked lamp cases.

import * as bprops from '../../../buildings/props.mjs';
import { hash2 } from '../../../shared/util.mjs';

export function lampPost(kit, x, z) {
  kit.set(x, 0, z, 'cobble');
  kit.detail(x + 0.34, 1, z + 0.34, x + 0.66, 4.7, z + 0.66, 'iron');
  kit.detail(x + 0.22, 1, z + 0.22, x + 0.78, 1.5, z + 0.78, 'iron');
  kit.detail(x + 0.2, 4.7, z + 0.2, x + 0.8, 4.9, z + 0.8, 'brass'); // ring under the lantern
  kit.lantern(x + 0.5, 5.4, z + 0.5); // glowing cube y 4.95..5.85 under a small iron cap
  kit.detail(x + 0.12, 5.85, z + 0.12, x + 0.88, 6.05, z + 0.88, 'brass'); // the brass cap
  kit.detail(x + 0.38, 6.05, z + 0.38, x + 0.62, 6.25, z + 0.62, 'brass');
  kit.count('lamp posts');
  return [x + 0.5, 5.4, z + 0.5];
}

export function seaPine(kit, x, z, opts = {}) {
  const { seed = 1, lean = 1.2, height = 10 } = opts;
  const H = height;
  const dxAt = (y) => Math.round(lean * Math.pow(y / H, 1.5) * 3.2);
  for (let y = 0; y < H; y++) {
    const ox = dxAt(y);
    const w = y < 3 ? 2 : 1;
    kit.fill(x + ox, y, z, x + ox + w - 1, y, z + w - 1, 'log');
    if (y === 0) kit.set(x - 1, 0, z, 'log');
  }
  const tx = x + dxAt(H);
  const pad = (cx, cy, cz, r, ry) => kit.blob(cx, cy, cz, r, 'leaf_dark', { ry, add: true });
  pad(tx + 1.5, H + 0.4, z + 0.5, 3.2, 1.35);
  pad(tx + 3.2, H - 1.8, z - 0.2 + (seed % 2), 2.7, 1.2);
  pad(tx + 0.6, H - 3.6, z + 1.0 - (seed % 3) * 0.6, 2.3, 1.1);
  pad(tx + 4.6, H - 0.2, z + 1.2, 1.8, 1.0);
  kit.blob(tx + 2.2, H + 1.7, z + 0.6, 1.6, 'leaf', { ry: 0.8, add: true });
  kit.count('sea pines');
  return { top: [tx + 1.5, H + 2, z + 0.5] };
}

function crate(kit, x, z, y = 0) {
  kit.fill(x, y, z, x + 1, y + 1, z + 1, 'plank');
  kit.detail(x - 0.02, y + 0.4, z - 0.02, x + 2.02, y + 0.6, z + 2.02, 'timber');
  kit.detail(x + 0.8, y + 0.0, z - 0.03, x + 1.2, y + 2.0, z + 0.0, 'timber');
  kit.count('lobster crates');
}
function coil(kit, x, z) {
  for (let i = 0; i < 3; i++) {
    const s = 0.8 - i * 0.12;
    kit.detail(x + 0.5 - s, i * 0.35, z + 0.5 - s, x + 0.5 + s, i * 0.35 + 0.35, z + 0.5 + s, 'rope');
  }
  kit.detail(x + 0.4, 1.05, z + 0.4, x + 0.6, 1.15, z + 0.6, 'timber');
  kit.count('coiled ropes');
}
function anchor(kit, x, z, rot = 0) {
  const a = (x0, y0, z0, x1, y1, z1) => (rot ? kit.detail(z0, y0, x0, z1, y1, x1, 'iron') : kit.detail(x0, y0, z0, x1, y1, z1, 'iron'));
  const o = rot ? z : x;
  const p = rot ? x : z;
  void o; void p;
  kit.detail(x + 0.4, 0.0, z + 0.4, x + 0.6, 2.3, z + 0.6, 'iron'); // shank
  kit.detail(x + 0.0, 1.9, z + 0.42, x + 1.0, 2.1, z + 0.58, 'iron'); // stock
  kit.detail(x + 0.35, 2.3, z + 0.35, x + 0.65, 2.55, z + 0.65, 'iron'); // ring
  kit.detail(x - 0.25, 0.0, z + 0.42, x + 1.25, 0.25, z + 0.58, 'iron'); // crown
  kit.detail(x - 0.25, 0.25, z + 0.42, x - 0.05, 0.75, z + 0.58, 'iron'); // flukes
  kit.detail(x + 1.05, 0.25, z + 0.42, x + 1.25, 0.75, z + 0.58, 'iron');
  void a;
  kit.count('anchors');
}
function buoy(kit, x, z) {
  kit.fill(x, 0, z, x + 1, 1, z + 1, 'signal_red');
  kit.detail(x - 0.04, 0.9, z - 0.04, x + 2.04, 1.3, z + 2.04, 'white');
  kit.detail(x + 0.4, 2, z + 0.4, x + 1.6, 2.3, z + 1.6, 'signal_red');
  kit.detail(x + 0.85, 2.3, z + 0.85, x + 1.15, 2.9, z + 1.15, 'iron');
  kit.count('buoys');
}
function netRack(kit, x, z) {
  for (const px of [0, 6]) kit.detail(x + px, 0, z + 0.2, x + px + 0.4, 4.4, z + 0.6, 'timber');
  kit.detail(x, 4.0, z + 0.2, x + 6.4, 4.4, z + 0.6, 'timber');
  for (let i = 0; i < 6; i++) kit.detail(x + 0.4 + i, 1.2 + (i % 2) * 0.2, z + 0.35, x + 1.4 + i, 4.0, z + 0.45, i % 2 ? 'rope' : 'cloth');
  kit.count('net racks');
}
function bench(kit, x, z) {
  kit.detail(x, 1.0, z, x + 4, 1.25, z + 1.2, 'plank');
  for (const px of [0.3, 3.4]) kit.detail(x + px, 0, z + 0.1, x + px + 0.3, 1.0, z + 1.1, 'plank_dark');
  kit.detail(x, 1.6, z + 0.1, x + 4, 2.4, z + 0.3, 'plank');
  kit.count('benches');
}
function bellPost(kit, x, z) {
  kit.detail(x + 0.3, 0, z + 0.3, x + 0.7, 5.0, z + 0.7, 'timber');
  kit.detail(x - 0.9, 4.6, z + 0.35, x + 1.9, 4.9, z + 0.65, 'timber');
  kit.detail(x + 0.55, 3.0, z + 0.45, x + 1.35, 4.6, z + 0.55, 'iron');
  kit.detail(x + 0.5, 3.0, z + 0.2, x + 1.5, 4.0, z + 0.8, 'brass'); // the bell
  kit.detail(x + 0.45, 2.85, z + 0.15, x + 1.55, 3.1, z + 0.85, 'brass');
  kit.count('bell posts');
}
function lampCases(kit, x, z) {
  kit.fill(x, 0, z, x + 1, 1, z + 1, 'crate_dark');
  kit.fill(x, 2, z, x + 1, 3, z + 1, 'crate_dark');
  kit.fill(x + 2, 0, z + 0, x + 3, 1, z + 1, 'crate_dark');
  for (const [cx, cy] of [[x, 1.98], [x, 0.98], [x + 2, 0.98]]) kit.detail(cx - 0.02, cy, z - 0.02, cx + 2.02, cy + 0.1, z + 2.02, 'brass');
  kit.detail(x + 2.3, 2.0, z + 0.3, x + 2.7, 2.6, z + 0.7, 'beacon', { emissive: 1 }); // one spare lamp on top
  kit.detail(x + 2.2, 2.0, z + 0.2, x + 2.8, 2.1, z + 0.8, 'brass');
  kit.count('lamp cases');
}

export function scatter(kit, land, option, rnd) {
  const on = (x, z, fn) => { if (land.isLand(x, z) && land.ground(x, z) === 0) fn(); };
  // cottage yard (cottage x -38..-27, z 1..10; door south)
  on(-25, 3, () => bprops.barrel(kit, -25, 3));
  on(-25, 6, () => bprops.barrel(kit, -25, 6));
  on(-24, 4, () => bprops.barrel(kit, -24, 4, { rot: 1 }));
  on(-26, 12, () => bench(kit, -26, 12));
  on(-40, 3, () => crate(kit, -40, 3));
  on(-40, 5, () => crate(kit, -40, 5));
  on(-33, 12, () => coil(kit, -33, 12));
  on(-30, 13, () => anchor(kit, -30, 13));
  on(-36, 12, () => bellPost(kit, -37, 12));
  on(-27, 11, () => buoy(kit, -28, 11));
  // boathouse yard (shed x 27..36, z 20..27; jetty south-east)
  on(26, 29, () => crate(kit, 26, 29));
  on(28, 29, () => crate(kit, 28, 29));
  on(24, 27, () => crate(kit, 24, 27, 0));
  on(30, 30, () => coil(kit, 30, 30));
  on(25, 22, () => buoy(kit, 24, 22));
  on(22, 25, () => buoy(kit, 22, 25));
  on(26, 17, () => netRack(kit, 25, 17));
  on(36, 20, () => anchor(kit, 37, 20));
  on(34, 28, () => buoy(kit, 33, 29));
  // deck rim: lamp cases by the east gap, a coil and a barrel by the south rail
  on(14, 14, () => lampCases(kit, 14, 14));
  on(-8, 19, () => coil(kit, -8, 19));
  on(3, 19, () => bprops.barrel(kit, 3, 19));
  // sea-grass tufts (14) and rocks on the rim; no blossom
  let tufts = 0;
  for (let i = 0; i < 400 && tufts < 14; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 0.78 + rnd() * 0.14;
    const x = Math.round(Math.cos(a) * land.rx * r);
    const z = Math.round(Math.sin(a) * land.rz * r);
    if (!land.isLand(x, z)) continue;
    const y = land.ground(x, z);
    if (y > 0 && land.topName(x, z) !== 'stone') {
      // tufts on raised ground sit lifted: bits take absolute y, so draw them with a one-cell column of leaf_light instead
      kit.set(x, y, z, 'leaf_light');
      kit.set(x, y + 1, z, 'leaf_light');
      tufts++;
      continue;
    }
    if (y === 0 && land.free(x, z)) {
      bprops.grassTufts(kit, x + 0.5, z + 0.5, 3);
      tufts++;
    }
  }
  kit.count('sea-grass tufts', tufts);
  for (const [x, z, s] of [[-44, 10, 0], [-42, -12, 0], [-14, -34, 1], [20, -33, 0], [42, 8, 1], [36, 30, 0], [-8, 32, 0], [10, 33, 1]]) {
    if (land.isLand(x, z)) {
      const g = land.ground(x, z);
      bprops.rock(Object.assign(Object.create(kit), { set: (a, y, b, n) => kit.set(a, y + g, b, n), detail: (a, y0, b, c, y1, d, n, o) => kit.detail(a, y0 + g, b, c, y1 + g, d, n, o) }), x, z, { small: !!s });
    }
  }
}

export function isletProps(kit, name, option, moving = null) {
  if (name === 'bell') {
    // a bell buoy on a rock: iron frame, red float, brass bell
    kit.fill(-1, 0, -1, 1, 1, 1, 'rock');
    kit.fill(-1, 2, 0, 0, 2, 1, 'stone');
    kit.detail(-0.8, 2.2, -0.3, 0.8, 3.0, 1.3, 'signal_red');
    kit.detail(-0.6, 3.0, -0.1, 0.6, 3.2, 1.1, 'white');
    for (const [sx, sz] of [[-0.7, -0.2], [0.5, -0.2], [-0.7, 1.0], [0.5, 1.0]]) kit.detail(sx, 3.0, sz, sx + 0.2, 6.2, sz + 0.2, 'iron');
    kit.detail(-0.8, 6.0, -0.3, 0.8, 6.3, 1.3, 'iron');
    // D25: with `moving` the bell is not baked: it goes to moving.bell as { pivot, boxes } (islet blocks) so the world can swing it
    const bell = (x0, y0, z0, x1, y1, z1) => (moving ? (moving.bell ||= { pivot: [0, 6.0, 0.5], boxes: [] }).boxes.push([x0, y0, z0, x1, y1, z1, 'brass', 0]) : kit.detail(x0, y0, z0, x1, y1, z1, 'brass'));
    bell(-0.4, 4.4, 0.1, 0.4, 5.6, 0.9);
    bell(-0.5, 4.3, 0.0, 0.5, 4.5, 1.0);
  } else {
    // a tiny teal beacon pole
    kit.fill(0, 0, 0, 1, 0, 1, 'rock');
    kit.detail(0.4, 1, 0.4, 0.8, 8.4, 0.8, 'iron');
    kit.detail(0.15, 8.4, 0.15, 1.05, 9.5, 1.05, 'teal_glow', { emissive: 1 });
    kit.detail(0.05, 9.5, 0.05, 1.15, 9.75, 1.15, 'brass');
    kit.light(0, 9, 0, 11);
    kit.glows.push([0.6, 9, 0.6]);
  }
  void hash2;
}
