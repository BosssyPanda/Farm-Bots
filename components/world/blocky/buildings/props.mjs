// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/props.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Yard clutter and field furniture for Home Farm. One block = half a metre, y = 0 is the ground surface.
// Every prop is placed on the ground at (x, z); opts.rot (0..3) turns it a quarter turn at a time.
// Local coordinates: u runs east, v runs south (toward the camera) before rotation.

import { hash3 } from '../shared/util.mjs';

// ---------------------------------------------------------------- local frame with rotation
function frame(kit, x, z, rot = 0) {
  const r = ((rot | 0) % 4 + 4) % 4;
  const tp = (u, v) => (r === 0 ? [u, v] : r === 1 ? [-v, u] : r === 2 ? [-u, -v] : [v, -u]);
  const box = (u0, v0, u1, v1) => {
    const [a, b] = tp(u0, v0);
    const [c, d] = tp(u1, v1);
    return [x + Math.min(a, c), z + Math.min(b, d), x + Math.max(a, c), z + Math.max(b, d)];
  };
  const cell = (u, v) => {
    const [x0, z0] = box(u, v, u + 1, v + 1);
    return [x0, z0];
  };
  return {
    set(u, y, v, name) {
      const [cx, cz] = cell(u, v);
      kit.set(cx, y, cz, name);
    },
    add(u, y, v, name) {
      const [cx, cz] = cell(u, v);
      kit.add(cx, y, cz, name);
    },
    fill(u0, y0, v0, u1, y1, v1, name) {
      for (let u = Math.min(u0, u1); u <= Math.max(u0, u1); u++)
        for (let v = Math.min(v0, v1); v <= Math.max(v0, v1); v++)
          for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.set(u, y, v, name);
    },
    detail(u0, y0, v0, u1, y1, v1, color, opts) {
      const [ax, az, bx, bz] = box(u0, v0, u1, v1);
      kit.detail(ax, y0, az, bx, y1, bz, color, opts);
    },
    bit(u, y, v, su, sy, sv, color, sway) {
      const [ax, az, bx, bz] = box(u - su / 2, v - sv / 2, u + su / 2, v + sv / 2);
      kit.bit((ax + bx) / 2, y, (az + bz) / 2, bx - ax, sy, bz - az, color, sway);
    },
    point(u, v) {
      const [px, pz] = tp(u, v);
      return [x + px, z + pz];
    },
  };
}

// ---------------------------------------------------------------- barrel: 2 blocks tall, cut to an octagon, with hoops and a lid
// The octagon is a centre square plus four side slabs that never overlap, and the barrel is stacked in bands
// (stave, hoop, stave, hoop, stave), so every face draws in the right order from any side.
function octagon(f, y0, y1, r, k, color) {
  const a = r * k;
  f.detail(-a, y0, -r, a, y1, -a, color);
  f.detail(-r, y0, -a, -a, y1, a, color);
  f.detail(-a, y0, -a, a, y1, a, color);
  f.detail(-a, y0, a, a, y1, r, color);
  f.detail(a, y0, -a, r, y1, a, color);
}
export function barrel(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  octagon(f, 0, 0.3, 0.82, 0.6, 'plank_dark');
  octagon(f, 0.3, 0.55, 0.9, 0.62, 'iron');
  octagon(f, 0.55, 1.45, 0.88, 0.6, 'plank_dark');
  octagon(f, 1.45, 1.7, 0.9, 0.62, 'iron');
  octagon(f, 1.7, 2, 0.82, 0.6, 'plank_dark');
  octagon(f, 2, 2.08, 0.62, 0.6, 'plank');
  kit.count('barrels');
}

// ---------------------------------------------------------------- crate: 2x2x2 plank with a timber frame and a middle brace
// A timber cube with plank panels laid on its faces; the gaps between the panels are the frame and the brace.
export function crate(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  f.fill(-1, 0, -1, 0, 1, 0, 'timber');
  const p = 0.05;
  const e = 0.75; // panel half-width: leaves a quarter-block frame at each edge
  for (const [y0, y1] of [[0.25, 0.9], [1.1, 1.75]]) {
    f.detail(-e, y0, 1, e, y1, 1 + p, 'plank');
    f.detail(-e, y0, -1 - p, e, y1, -1, 'plank');
    f.detail(1, y0, -e, 1 + p, y1, e, 'plank');
    f.detail(-1 - p, y0, -e, -1, y1, e, 'plank');
  }
  f.detail(-e, 2, -e, e, 2 + p, -0.1, 'plank');
  f.detail(-e, 2, 0.1, e, 2 + p, e, 'plank');
  kit.count('crates');
}

// ---------------------------------------------------------------- woodpile: logs 5 long, 3 high, between two posts
export function woodpile(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  for (let y = 0; y < 3; y++) {
    const u0 = y === 2 ? -1 : -2;
    const u1 = y === 2 ? 1 : 2;
    for (let u = u0; u <= u1; u++) {
      f.set(u, y, -1, 'log');
      f.set(u, y, 0, 'log');
      // the sawn end: a pale square inside a ring of bark, on both ends of the log
      f.detail(u + 0.15, y + 0.15, 1, u + 0.85, y + 0.85, 1.05, 'log_end');
      f.detail(u + 0.15, y + 0.15, -1.05, u + 0.85, y + 0.85, -1, 'log_end');
    }
  }
  // posts holding the stack, with caps
  for (const u of [-2.5, 2.5]) {
    for (const v of [-0.85, 0.35]) f.detail(u - 0.25, 0, v, u + 0.25, 3.5, v + 0.5, 'timber');
    f.detail(u - 0.35, 3.5, -0.95, u + 0.35, 3.75, 0.95, 'plank_dark');
  }
  // an axe chopped into the top log
  f.detail(1.2, 3, 0.15, 1.45, 3.75, 0.4, 'plank');
  f.detail(0.95, 3, 0.05, 1.7, 3.3, 0.5, 'iron');
  kit.count('woodpiles');
}

// ---------------------------------------------------------------- hay bale: 3 long, 2 deep, 2 high, two rope ties
// Each tie is laid as separate strips on the faces so it draws on top of the hay.
export function hayBale(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  f.fill(-1, 0, -1, 1, 1, 0, 'hay');
  const p = 0.05;
  for (const u of [-0.4, 1.15]) {
    f.detail(u, 2, -1, u + 0.25, 2 + p, 1, 'rope');
    f.detail(u, 0, 1, u + 0.25, 2 + p, 1 + p, 'rope');
    f.detail(u, 0, -1 - p, u + 0.25, 2 + p, -1, 'rope');
  }
  kit.count('hayBales');
}

// ---------------------------------------------------------------- hay stack: a tapering mound, thatched crown, a pitchfork beside it
export function hayStack(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  const [cx, cz] = f.point(0.5, 0.5);
  kit.cyl(cx, cz, 0, 1, 3.3, 'hay');
  kit.cyl(cx, cz, 2, 2, 3.0, 'hay');
  kit.cyl(cx, cz, 3, 3, 2.5, 'hay');
  kit.cyl(cx, cz, 4, 4, 1.8, 'thatch');
  kit.cyl(cx, cz, 5, 5, 1.0, 'thatch');
  // a pitchfork standing against the south-east side, head up
  f.detail(2.9, 0, 2.9, 3.15, 4.2, 3.15, 'plank');
  f.detail(2.65, 4.2, 2.9, 3.4, 4.45, 3.15, 'iron');
  for (const u of [2.65, 2.9, 3.15]) f.detail(u, 4.45, 2.9, u + 0.25, 5.1, 3.15, 'iron');
  kit.count('hayStacks');
}

// ---------------------------------------------------------------- cart: 6 by 3 bed on four wheels, shafts to the west
// A wheel: a dark octagonal rim, two light spokes across its outer face, an iron hub. side: +1 south, -1 north.
function wheel(f, cu, v0, v1, side) {
  f.detail(cu - 1, 0.42, v0, cu + 1, 1.58, v1, 'timber');
  f.detail(cu - 0.58, 0, v0, cu + 0.58, 2, v1, 'timber');
  const o = side > 0 ? v1 : v0 - 0.06;
  f.detail(cu - 0.8, 0.88, o, cu + 0.8, 1.12, o + 0.06, 'plank');
  f.detail(cu - 0.12, 0.2, o, cu + 0.12, 1.8, o + 0.06, 'plank');
  f.detail(cu - 0.25, 0.75, Math.min(v0, v1) - 0.15, cu + 0.25, 1.25, Math.max(v0, v1) + 0.15, 'iron');
}
export function cart(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  // bed: u -3..2, v -1..1 at y = 1
  f.fill(-3, 1, -1, 2, 1, 1, 'plank');
  // side boards
  f.detail(-3, 2, 1.7, 3, 2.75, 2, 'plank_dark');
  f.detail(-3, 2, -1, 3, 2.75, -0.7, 'plank_dark');
  f.detail(2.7, 2, -1, 3, 2.75, 2, 'plank_dark');
  f.detail(-3, 2, -1, -2.7, 2.5, 2, 'plank_dark');
  // axles and wheels
  for (const cu of [-1.5, 1.5]) {
    f.detail(cu - 0.15, 0.85, -1.2, cu + 0.15, 1.15, 2.2, 'iron');
    wheel(f, cu, 2.05, 2.35, 1);
    wheel(f, cu, -1.35, -1.05, -1);
  }
  // shafts and their resting foot
  for (const v of [-0.6, 1.35]) {
    f.detail(-7, 1.05, v, -3, 1.3, v + 0.25, 'timber');
    f.detail(-7, 0, v, -6.75, 1.05, v + 0.25, 'timber');
  }
  f.detail(-5.2, 1.05, -0.6, -4.95, 1.3, 1.6, 'timber');
  const load = opts.load;
  if (load === 'hay') {
    f.fill(-2, 2, -1, 1, 2, 1, 'hay');
    f.fill(-1, 3, 0, 0, 3, 0, 'hay');
    f.detail(-2.1, 2, 0.4, -1.85, 3.06, 0.65, 'rope');
    f.detail(0.9, 2, 0.4, 1.15, 3.06, 0.65, 'rope');
  } else if (load === 'pumpkin') {
    for (const [u, v] of [[-2, 0], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, -1]]) {
      f.set(u, 2, v, 'pumpkin');
      f.detail(u + 0.38, 3, v + 0.38, u + 0.62, 3.3, v + 0.62, 'stem');
    }
    f.set(-1, 3, 0, 'pumpkin');
    f.detail(-0.62, 4, 0.38, -0.38, 4.3, 0.62, 'stem');
  }
  kit.count('carts');
}

// ---------------------------------------------------------------- trough: 5 long water trough with a bucket
export function trough(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  f.fill(-2, 0, -1, 2, 1, 1, 'plank_dark');
  f.fill(-1, 1, 0, 1, 1, 0, 'water');
  // end bands and feet
  for (const u of [-1.6, 2.35]) {
    f.detail(u, 0, 2, u + 0.25, 2.05, 2.05, 'iron');
    f.detail(u, 2, -1, u + 0.25, 2.05, 2, 'iron');
  }
  f.detail(-2.4, 0, -1.2, -2, 0.35, 2.2, 'timber');
  f.detail(3, 0, -1.2, 3.4, 0.35, 2.2, 'timber');
  // bucket by the east end
  f.detail(3.6, 0, 1, 4.4, 0.9, 1.8, 'plank');
  f.detail(3.55, 0.55, 0.95, 4.45, 0.75, 1.85, 'iron');
  f.detail(3.75, 0.9, 1.15, 4.25, 0.95, 1.65, 'water');
  kit.count('troughs');
}

// ---------------------------------------------------------------- signpost: a post with one or two pointing boards
// One board points east, the second points south, so both read from the camera.
export function signpost(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  const boards = opts.boards === 1 ? 1 : 2;
  f.detail(-0.25, 0, -0.25, 0.25, 4.6, 0.25, 'timber');
  f.detail(-0.4, 4.6, -0.4, 0.4, 4.85, 0.4, 'plank_dark');
  // east board with arrow tip and a painted stripe
  f.detail(0.25, 3.3, -0.25, 2.75, 4.3, 0, 'plank');
  f.detail(2.75, 3.55, -0.25, 3.25, 4.05, 0, 'plank');
  f.detail(0.6, 3.7, 0, 2.4, 3.9, 0.05, 'cream');
  // a lantern hung from a short west arm
  f.detail(-1.2, 4.1, -0.12, -0.25, 4.35, 0.12, 'timber');
  const [lx, lz] = f.point(-0.9, 0);
  kit.lantern(lx, 3.5, lz);
  if (boards === 2) {
    f.detail(0, 2.1, 0.25, 0.25, 3.1, 2.75, 'plank');
    f.detail(0, 2.35, 2.75, 0.25, 2.85, 3.25, 'plank');
    f.detail(0.25, 2.5, 0.6, 0.3, 2.7, 2.4, 'cream');
  }
  kit.count('signposts');
}

// ---------------------------------------------------------------- laundry line: two posts 8 apart, rope, four cloths
export function laundryLine(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  for (const u of [-4, 4]) {
    f.detail(u - 0.25, 0, -0.25, u + 0.25, 5, 0.25, 'timber');
    f.detail(u - 0.25, 4.5, -0.75, u + 0.25, 4.75, 0.75, 'timber');
  }
  f.detail(-4, 4.4, -0.05, 4, 4.6, 0.15, 'rope');
  // sheet, shirt, small towel, long sheet
  f.detail(-3.3, 2.6, 0, -1.8, 4.4, 0.25, 'cloth');
  // shirt: body and sleeves
  f.detail(-1.2, 2.9, 0, 0.2, 4.4, 0.25, 'cloth_blue');
  f.detail(-1.6, 3.7, 0, 0.6, 4.4, 0.25, 'cloth_blue');
  f.detail(0.9, 3.4, 0, 1.8, 4.4, 0.25, 'cloth_red');
  f.detail(2.2, 2.4, 0, 3.4, 4.4, 0.25, 'cloth');
  f.detail(2.2, 2.4, 0.25, 3.4, 2.65, 0.3, 'cloth_red');
  kit.count('laundryLines');
}

// ---------------------------------------------------------------- tool rack: rail on a wall to the north, three tools
export function toolRack(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  // rail with pegs, fixed to the wall face at v = 0
  f.detail(-2, 3.4, 0, 2, 3.7, 0.3, 'timber');
  // pitchfork, head up
  f.detail(-1.4, 0, 0.3, -1.15, 3.6, 0.55, 'plank');
  f.detail(-1.8, 3.6, 0.3, -0.75, 3.85, 0.55, 'iron');
  for (const u of [-1.8, -1.4, -1]) f.detail(u, 3.85, 0.3, u + 0.25, 4.6, 0.55, 'iron');
  // shovel, blade down
  f.detail(-0.12, 1.1, 0.3, 0.13, 4.1, 0.55, 'plank');
  f.detail(-0.4, 4.1, 0.3, 0.4, 4.35, 0.55, 'plank_dark');
  f.detail(-0.4, 0, 0.3, 0.4, 1.1, 0.55, 'iron');
  // rake, head up, teeth down
  f.detail(1.15, 0, 0.3, 1.4, 3.7, 0.55, 'plank');
  f.detail(0.65, 3.7, 0.3, 1.9, 3.95, 0.6, 'iron');
  for (const u of [0.65, 1.15, 1.65]) f.detail(u, 3.35, 0.35, u + 0.25, 3.7, 0.6, 'iron');
  kit.count('toolRacks');
}

// ---------------------------------------------------------------- beehive: two boxes on legs, a little gable roof, bees
export function beehive(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  for (const [u, v] of [[-0.9, -0.9], [0.65, -0.9], [-0.9, 0.65], [0.65, 0.65]]) f.detail(u, 0, v, u + 0.25, 1, v + 0.25, 'timber');
  f.detail(-1.2, 1, -1.2, 1.2, 1.25, 1.2, 'plank_dark');
  f.fill(-1, 1, -1, 0, 1, 0, 'cream');
  f.fill(-1, 2, -1, 0, 2, 0, 'plaster');
  // entrance slot and landing board
  f.detail(-0.5, 1.25, 1, 0.5, 1.5, 1.04, 'ink');
  f.detail(-0.6, 1.2, 1, 0.6, 1.3, 1.35, 'plank');
  // roof
  f.detail(-1.35, 3, -1.35, 1.35, 3.25, 1.35, 'roof_slate');
  f.detail(-1.35, 3.25, -0.8, 1.35, 3.5, 0.8, 'roof_slate');
  f.detail(-1.35, 3.5, -0.25, 1.35, 3.75, 0.25, 'roof_slate_cap');
  // three bees
  f.bit(0.9, 1.9, 1.7, 0.25, 0.25, 0.25, 'flower_yellow', 2);
  f.bit(-0.6, 2.4, 1.9, 0.25, 0.25, 0.25, 'flower_yellow', 2);
  f.bit(1.4, 2.8, 1.3, 0.25, 0.25, 0.25, 'flower_yellow', 2);
  kit.count('beehives');
}

// ---------------------------------------------------------------- scarecrow: post, crossbar, shirt, pumpkin head, straw hat, a crow
export function scarecrow(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  f.detail(-0.2, 0, -0.2, 0.2, 4, 0.2, 'timber');
  f.detail(-2.2, 3.1, -0.15, 2.2, 3.4, 0.15, 'timber');
  // shirt body and sleeves
  f.detail(-0.7, 1.7, -0.4, 0.7, 3.6, 0.4, 'cloth_blue');
  f.detail(-1.9, 2.9, -0.35, 1.9, 3.6, 0.35, 'cloth_blue');
  f.detail(0.15, 2.2, 0.4, 0.55, 2.6, 0.45, 'cloth_red');
  // straw hands
  for (const s of [-1, 1]) f.detail(s * 1.9, 2.75, -0.25, s * 2.35, 3.5, 0.25, 'thatch');
  // straw from the hem
  f.detail(-0.5, 1.4, -0.3, 0.5, 1.7, 0.3, 'thatch');
  // pumpkin head
  f.detail(-0.55, 3.6, -0.55, 0.55, 4.6, 0.55, 'pumpkin');
  f.detail(-0.35, 4, 0.55, -0.1, 4.25, 0.58, 'ink');
  f.detail(0.1, 4, 0.55, 0.35, 4.25, 0.58, 'ink');
  // hat: brim and crown
  f.detail(-0.9, 4.6, -0.9, 0.9, 4.85, 0.9, 'thatch');
  f.detail(-0.45, 4.85, -0.45, 0.45, 5.4, 0.45, 'thatch');
  f.detail(-0.47, 4.85, -0.47, 0.47, 5.05, 0.47, 'cloth_red');
  // the crow, unimpressed, on the east arm
  f.detail(1.45, 3.6, -0.15, 1.95, 3.95, 0.15, 'ink');
  f.detail(1.3, 3.8, -0.12, 1.55, 4.1, 0.12, 'ink');
  f.detail(1.05, 3.88, -0.05, 1.3, 3.98, 0.05, 'flower_yellow');
  kit.count('scarecrows');
}

// ---------------------------------------------------------------- pumpkin: 2x2x2 rounded, or 1 block when small
export function pumpkin(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  if (opts.small) {
    f.set(0, 0, 0, 'pumpkin');
    f.detail(0.38, 1, 0.38, 0.62, 1.3, 0.62, 'stem');
  } else {
    f.fill(-1, 0, -1, 0, 0, 0, 'pumpkin');
    f.detail(-0.85, 1, -0.85, 0.85, 1.6, 0.85, 'pumpkin');
    f.detail(-0.15, 1.6, -0.15, 0.15, 2.05, 0.15, 'stem');
    f.detail(0.15, 1.6, -0.1, 0.75, 1.72, 0.35, 'leaf');
  }
  kit.count('pumpkins');
}

// ---------------------------------------------------------------- flower row: soil bed, a tulip on every block
// A tulip is about 0.4 m tall, so a full block for stem and another for the head would make it waist-high. The stem is a
// quarter-block post and the head a half-block cup; heights step by a quarter block so the row ripples.
export function flowerRow(kit, x0, z0, x1, z1, colourName = 'flower_red') {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / Math.max(n, 1));
    const z = Math.round(z0 + ((z1 - z0) * i) / Math.max(n, 1));
    kit.set(x, -1, z, 'soil');
    const h = 0.75 + (hash3(x, 41, z) < 0.5 ? 0.25 : 0);
    const cx = x + 0.5;
    const cz = z + 0.5;
    kit.bit(cx, 0, cz, 0.25, h, 0.25, 'stem', 0.6);
    kit.bit(cx, h, cz, 0.5, 0.5, 0.5, colourName, 0.6);
    // a pair of leaves at the foot, across the row
    if (alongX) kit.bit(cx, 0, cz, 0.25, 0.4, 0.75, 'leaf', 0.3);
    else kit.bit(cx, 0, cz, 0.75, 0.4, 0.25, 'leaf', 0.3);
  }
  kit.count('flowerRows');
}

// ---------------------------------------------------------------- flower patch: loose cluster of small swaying flowers
export function flowerPatch(kit, x, z, colourName = 'flower_yellow', n = 7) {
  for (let i = 0; i < n; i++) {
    const a = hash3(x, i, z) * Math.PI * 2;
    const r = Math.sqrt(hash3(z, i + 7, x)) * 1.8;
    const px = x + 0.5 + Math.cos(a) * r;
    const pz = z + 0.5 + Math.sin(a) * r;
    const h = 0.75 + hash3(i, x, z) * 0.6;
    kit.bit(px, 0, pz, 0.25, h, 0.25, 'stem', 1);
    kit.bit(px, h, pz, 0.45, 0.4, 0.45, colourName, 1);
  }
  kit.count('flowerPatches');
}

// ---------------------------------------------------------------- grass tufts: clumps of two or three blades
export function grassTufts(kit, x, z, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = hash3(x, i + 11, z) * Math.PI * 2;
    const r = Math.sqrt(hash3(z, i + 19, x)) * 2.2;
    const cx = x + 0.5 + Math.cos(a) * r;
    const cz = z + 0.5 + Math.sin(a) * r;
    const blades = hash3(i, z, x) < 0.5 ? 2 : 3;
    for (let b = 0; b < blades; b++) {
      const color = (i + b) % 3 === 0 ? 'grass_dry' : 'leaf_light';
      const ox = (b - (blades - 1) / 2) * 0.28;
      const h = 0.5 + hash3(b, i, x + z) * 0.4 + (b === 1 ? 0.2 : 0);
      kit.bit(cx + ox, 0, cz + (b % 2) * 0.12, 0.25, h, 0.25, color, 1);
    }
  }
  kit.count('grassTufts');
}

// ---------------------------------------------------------------- stepping stones: flat cobble set into the ground
// One stone every other block, zigzagging a block to either side of the line, like a walked path.
export function steppingStones(kit, x0, z0, x1, z1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  for (let i = 0, k = 0; i <= n; i += 2, k++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / Math.max(n, 1));
    const z = Math.round(z0 + ((z1 - z0) * i) / Math.max(n, 1));
    const side = k % 2 === 0 ? 0 : 1;
    kit.set(alongX ? x : x + side, -1, alongX ? z + side : z, 'cobble');
  }
  kit.count('steppingStones');
}

// ---------------------------------------------------------------- rock: a small mossy boulder
export function rock(kit, x, z, opts = {}) {
  const f = frame(kit, x, z, opts.rot);
  if (opts.small) {
    f.set(0, 0, 0, 'stone');
    f.detail(0.15, 1, 0.15, 0.85, 1.25, 0.85, 'moss');
  } else {
    // base: three by two with the north-east corner knocked off; top: two blocks, moss on the crown
    for (const [u, v] of [[-1, -1], [0, -1], [-1, 0], [0, 0], [1, 0]]) f.set(u, 0, v, 'stone');
    f.set(-1, 1, -1, 'stone');
    f.set(0, 1, -1, 'stone');
    f.set(-1, 1, 0, 'stone');
    f.detail(-1, 2, -1, 1, 2.25, 0, 'moss');
    f.detail(-1, 2, 0, 0, 2.25, 0.6, 'moss');
  }
  kit.count('rocks');
}

// ---------------------------------------------------------------- catalogue page
export function build(kit, at = { x: 0, z: 0 }) {
  const X = at.x;
  const Z = at.z;
  // row 1 (north): big furniture
  cart(kit, X - 20, Z - 14, { load: 'hay' });
  cart(kit, X - 4, Z - 14, { load: 'pumpkin' });
  woodpile(kit, X + 10, Z - 15);
  hayStack(kit, X + 21, Z - 15);
  // row 2: yard things
  barrel(kit, X - 22, Z - 3);
  barrel(kit, X - 19, Z - 3);
  crate(kit, X - 15, Z - 3);
  crate(kit, X - 15, Z, { rot: 1 });
  hayBale(kit, X - 9, Z - 3);
  hayBale(kit, X - 9, Z + 1, { rot: 1 });
  trough(kit, X - 1, Z - 3);
  beehive(kit, X + 9, Z - 3);
  beehive(kit, X + 13, Z - 3);
  signpost(kit, X + 20, Z - 2);
  // row 3: line, rack against a short wall, scarecrow
  laundryLine(kit, X - 17, Z + 8);
  kit.fill(X - 6, 0, Z + 6, X - 1, 5, Z + 6, 'barn_red');
  toolRack(kit, X - 3, Z + 7);
  scarecrow(kit, X + 6, Z + 8);
  pumpkin(kit, X + 12, Z + 8);
  pumpkin(kit, X + 15, Z + 8, { small: true });
  pumpkin(kit, X + 16, Z + 10, { small: true });
  rock(kit, X + 20, Z + 8);
  rock(kit, X + 21, Z + 12, { small: true });
  // row 4 (south): ground cover
  flowerRow(kit, X - 22, Z + 15, X - 14, Z + 15, 'flower_red');
  flowerRow(kit, X - 22, Z + 17, X - 14, Z + 17, 'flower_yellow');
  flowerPatch(kit, X - 9, Z + 16, 'flower_pink', 8);
  flowerPatch(kit, X - 4, Z + 16, 'flower_cream', 7);
  grassTufts(kit, X + 2, Z + 16, 6);
  steppingStones(kit, X + 8, Z + 16, X + 22, Z + 16);
  kit.anchor('propsCatalogue', X, 0, Z);
}
