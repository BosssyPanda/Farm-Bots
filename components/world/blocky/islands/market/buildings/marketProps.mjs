// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/marketProps.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Market Town yard props (island 2). One block = half a metre; y = 0 is the ground surface; +z is SOUTH (toward the
// camera), +x is EAST. Every prop is a function (kit, at, opts) where at = { x, z } or two numbers (x, z); the prop is
// centred on that block, and opts.rot (0..3) turns it a quarter turn about that block's centre.
//
// Home Farm already has (blocky/buildings/props.js and smalls.js, reused by the island, NOT rebuilt here): barrel, crate
// (a plain one), woodpile, hayBale, hayStack, cart (hay or pumpkin load), trough (water), signpost, laundryLine, toolRack,
// beehive, scarecrow, pumpkin, flowerRow, flowerPatch, grassTufts, steppingStones, rock, well, lampPost, fenceRun, coop.
//
// Local coordinates inside a prop: u runs east, v runs south (toward the camera) before rotation, both measured from the
// CENTRE of the prop's block (so u = 0, v = 0 is the middle of the block). Block cells are addressed by whole numbers
// (cell i covers u from i - 0.5 to i + 0.5).

import { hash3 } from '../../../shared/util.mjs';

// ---------------------------------------------------------------- local frame with rotation
function frame(kit, x, z, rot = 0) {
  const r = ((rot | 0) % 4 + 4) % 4;
  const tp = (u, v) => (r === 0 ? [u, v] : r === 1 ? [-v, u] : r === 2 ? [-u, -v] : [v, -u]);
  const cx = x + 0.5;
  const cz = z + 0.5;
  const box = (u0, v0, u1, v1) => {
    const [a, b] = tp(u0, v0);
    const [c, d] = tp(u1, v1);
    return [cx + Math.min(a, c), cz + Math.min(b, d), cx + Math.max(a, c), cz + Math.max(b, d)];
  };
  const f = {
    kit,
    set(i, y, j, name) {
      const [a, b] = tp(i, j);
      kit.set(x + a, y, z + b, name);
    },
    fill(i0, y0, j0, i1, y1, j1, name) {
      for (let i = Math.min(i0, i1); i <= Math.max(i0, i1); i++)
        for (let j = Math.min(j0, j1); j <= Math.max(j0, j1); j++)
          for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) f.set(i, y, j, name);
    },
    detail(u0, y0, v0, u1, y1, v1, color, opts) {
      const [ax, az, bx, bz] = box(u0, v0, u1, v1);
      kit.detail(ax, y0, az, bx, y1, bz, color, opts);
    },
    // A flat slab drawn as unit tiles, so the picture tool's painter order stays right for big low boxes.
    slab(u0, y0, v0, u1, y1, v1, color, opts) {
      const nu = Math.max(1, Math.round(Math.abs(u1 - u0)));
      const nv = Math.max(1, Math.round(Math.abs(v1 - v0)));
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++)
          f.detail(u0 + ((u1 - u0) * i) / nu, y0, v0 + ((v1 - v0) * j) / nv, u0 + ((u1 - u0) * (i + 1)) / nu, y1, v0 + ((v1 - v0) * (j + 1)) / nv, color, opts);
    },
    // A swaying cube centred on (u, v), sitting on y, sizes along u / y / v.
    bit(u, y, v, su, sy, sv, color, sway) {
      const [ax, az, bx, bz] = box(u - su / 2, v - sv / 2, u + su / 2, v + sv / 2);
      kit.bit((ax + bx) / 2, y, (az + bz) / 2, bx - ax, sy, bz - az, color, sway);
    },
    // World position of a local point (for anchors and lanterns).
    pt(u, v) {
      const [a, b] = tp(u, v);
      return [cx + a, cz + b];
    },
  };
  return f;
}

// at = { x, z }: the block the prop is centred on.
function pos(at) {
  return typeof at === 'number' ? [at, zArg] : [at.x, at.z];
}

const K = 0.74; // soft-cornered drum: each corner is cut by 0.26 of the radius (a true octagon would be 0.586)

// A flat-sided octagonal drum standing on y0..y1, centred on (u, v), half-width r. Five boxes that never overlap.
function disc(f, u, v, y0, y1, r, color, opts) {
  const a = r * K;
  f.detail(u - a, y0, v - r, u + a, y1, v - a, color, opts);
  f.detail(u - r, y0, v - a, u - a, y1, v + a, color, opts);
  f.detail(u - a, y0, v - a, u + a, y1, v + a, color, opts);
  f.detail(u - a, y0, v + a, u + a, y1, v + r, color, opts);
  f.detail(u + a, y0, v - a, u + r, y1, v + a, color, opts);
}

// A larger round top (table tops, cloths): stacked strips about a third of a block thick, each as wide as the circle is there.
function roundDisc(f, u, v, y0, y1, r, color, opts) {
  const n = Math.max(4, Math.round((2 * r) / 0.36));
  const t = (2 * r) / n;
  for (let i = 0; i < n; i++) {
    const vc = -r + t * (i + 0.5);
    const w = Math.sqrt(Math.max(0.0001, r * r - vc * vc)) * 0.99;
    f.detail(u - w, y0, v - r + t * i, u + w, y1, v - r + t * (i + 1), color, opts);
  }
}

// The same drum cut in half: only the part toward -v of the centre line remains.
function discHalf(f, u, v, y0, y1, r, color) {
  const a = r * K;
  f.detail(u - a, y0, v - r, u + a, y1, v - a, color);
  f.detail(u - r, y0, v - a, u - a, y1, v, color);
  f.detail(u - a, y0, v - a, u + a, y1, v, color);
  f.detail(u + a, y0, v - a, u + r, y1, v, color);
}

// An octagonal disc standing in the u-y plane (a wheel), from v0 to v1.
function discUY(f, cu, cy, r, v0, v1, color) {
  const a = r * K;
  f.detail(cu - a, cy + a, v0, cu + a, cy + r, v1, color);
  f.detail(cu - a, cy - r, v0, cu + a, cy - a, v1, color);
  f.detail(cu - r, cy - a, v0, cu - a, cy + a, v1, color);
  f.detail(cu - a, cy - a, v0, cu + a, cy + a, v1, color);
  f.detail(cu + a, cy - a, v0, cu + r, cy + a, v1, color);
}

// A cart wheel: dark rim, lighter inner disc, cross spokes and a brass hub, all proud on the outer side only.
function wheel(f, cu, cy, r, vIn, vOut) {
  const out = vOut > vIn ? 1 : -1;
  const lo = Math.min(vIn, vOut);
  const hi = Math.max(vIn, vOut);
  discUY(f, cu, cy, r, lo, hi, 'plank');
  const face = (d0, d1) => (out > 0 ? [hi + d0, hi + d1] : [lo - d1, lo - d0]);
  const [a0, a1] = face(0, 0.05);
  discUY(f, cu, cy, r * 0.74, a0, a1, 'timber');
  const [b0, b1] = face(0.05, 0.11);
  f.detail(cu - r * 0.74, cy - 0.1, b0, cu + r * 0.74, cy + 0.1, b1, 'plank');
  f.detail(cu - 0.1, cy - r * 0.74, b0, cu + 0.1, cy + r * 0.74, b1, 'plank');
  const [c0, c1] = face(0.05, 0.2);
  f.detail(cu - 0.22, cy - 0.22, c0, cu + 0.22, cy + 0.22, c1, 'brass');
}

// A diagonal rod made of a chain of small cubes (preview-friendly stand-in for a slanted member).
function strut(f, u0, y0, v0, u1, y1, v1, w, color) {
  const len = Math.max(Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(v1 - v0));
  const n = Math.max(1, Math.ceil(len / (w * 0.75)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = u0 + (u1 - u0) * t;
    const y = y0 + (y1 - y0) * t;
    const v = v0 + (v1 - v0) * t;
    f.detail(u - w / 2, y - w / 2, v - w / 2, u + w / 2, y + w / 2, v + w / 2, color);
  }
}

// ---------------------------------------------------------------- sackPile
// 5 grain sacks on a pallet: two standing in a back row with a third lying across them, two in front (one tied, one open
// and full of grain), spilled grain and a scoop. Footprint 5 x 3 blocks (u -2.3..2.3, v -1.4..1.3), 3.3 blocks tall.
// A standing sack: three tapering tiers, a tied neck and a floppy ear (or, with fold, a folded cuff and no ear).
function sack(f, cu, cv, y, o = {}) {
  const w = o.w ?? 0.58;
  const d = o.d ?? 0.48;
  const c = o.color || 'sand';
  const lean = o.lean ?? 1;
  f.detail(cu - w, y, cv - d, cu + w, y + 0.45, cv + d, c);
  f.detail(cu - w + 0.05, y + 0.45, cv - d + 0.04, cu + w - 0.05, y + 0.85, cv + d - 0.04, c);
  if (o.open) {
    const t = 0.13;
    const a = w - 0.05;
    const b = d - 0.04;
    f.detail(cu - a, y + 0.85, cv + b - t, cu + a, y + 1.3, cv + b, c);
    f.detail(cu - a, y + 0.85, cv - b, cu + a, y + 1.3, cv - b + t, c);
    f.detail(cu - a, y + 0.85, cv - b + t, cu - a + t, y + 1.3, cv + b - t, c);
    f.detail(cu + a - t, y + 0.85, cv - b + t, cu + a, y + 1.3, cv + b - t, c);
    f.detail(cu - a + t, y + 0.85, cv - b + t, cu + a - t, y + 1.18, cv + b - t, 'wheat');
    f.detail(cu - 0.35, y + 1.18, cv - 0.2, cu + 0.35, y + 1.4, cv + 0.2, 'wheat');
    f.detail(cu - 0.15, y + 1.4, cv - 0.1, cu + 0.15, y + 1.5, cv + 0.1, 'wheat');
  } else if (o.fold) {
    f.detail(cu - w + 0.12, y + 0.85, cv - d + 0.1, cu + w - 0.12, y + 1.05, cv + d - 0.1, c);
    f.detail(cu - w + 0.06, y + 1.05, cv - d + 0.04, cu + w - 0.06, y + 1.22, cv + d - 0.04, c);
    f.detail(cu - w + 0.06, y + 1.0, cv + d - 0.04, cu + w - 0.06, y + 1.06, cv + d, 'rope');
  } else {
    f.detail(cu - 0.42, y + 0.85, cv - 0.33, cu + 0.42, y + 1.1, cv + 0.33, c);
    f.detail(cu - 0.36, y + 1.1, cv - 0.3, cu + 0.36, y + 1.22, cv + 0.3, 'rope');
    f.detail(cu - 0.3 + lean * 0.05, y + 1.22, cv - 0.24, cu + 0.3 + lean * 0.05, y + 1.5, cv + 0.24, c);
    f.detail(cu - 0.2 + lean * 0.2, y + 1.5, cv - 0.18, cu + 0.2 + lean * 0.2, y + 1.68, cv + 0.18, c);
  }
  // stencilled patch, a stitched seam
  f.detail(cu - 0.28, y + 0.28, cv + d, cu + 0.28, y + 0.7, cv + d + 0.04, o.label || 'cloth_red');
  f.detail(cu - 0.14, y + 0.4, cv + d + 0.04, cu + 0.14, y + 0.58, cv + d + 0.07, 'paper');
  f.detail(cu + w - 0.02, y + 0.1, cv - 0.04, cu + w + 0.03, y + 0.8, cv + 0.04, 'rope');
}

// A sack lying along u: body, a tied end with an ear on the +u side.
function sackLying(f, cu, cv, y, c = 'path') {
  f.detail(cu - 0.75, y, cv - 0.45, cu + 0.5, y + 0.85, cv + 0.45, c);
  f.detail(cu - 0.7, y + 0.85, cv - 0.4, cu + 0.45, y + 0.98, cv + 0.4, c);
  f.detail(cu + 0.5, y + 0.2, cv - 0.3, cu + 0.62, y + 0.7, cv + 0.3, 'rope');
  f.detail(cu + 0.62, y + 0.28, cv - 0.2, cu + 0.95, y + 0.64, cv + 0.2, c);
  f.detail(cu - 0.2, y + 0.25, cv + 0.45, cu + 0.2, y + 0.65, cv + 0.49, 'awning_plum');
  f.detail(cu - 0.08, y + 0.34, cv + 0.49, cu + 0.08, y + 0.52, cv + 0.52, 'paper');
}

export function sackPile(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  // pallet: bearers under a plank deck
  for (const v of [-1.2, -0.1, 1.0]) f.slab(-2.3, 0, v, 2.3, 0.14, v + 0.2, 'timber');
  f.slab(-2.4, 0.14, -1.4, 2.4, 0.3, 1.3, 'plank_dark');
  const y = 0.3;
  sack(f, -1.35, -0.7, y, { color: 'cloth', lean: -1 });
  sack(f, 0, -0.75, y, { label: 'cloth_blue', d: 0.52 });
  sack(f, 1.35, -0.7, y, { label: 'awning_teal' });
  sackLying(f, -1.0, 0.6, y);
  sack(f, 0.85, 0.6, y, { open: true, w: 0.62, d: 0.52 });
  // spilled grain and a scoop leaning on the open sack
  f.detail(1.45, y, 0.9, 1.95, y + 0.1, 1.28, 'wheat');
  f.detail(1.05, y, 1.2, 1.5, y + 0.08, 1.45, 'wheat');
  f.detail(1.8, y, 1.3, 2.05, y + 0.06, 1.5, 'wheat');
  f.detail(0.1, y, 1.05, 0.55, y + 0.06, 1.25, 'wheat');
  f.detail(-0.1, y, 0.95, 0.5, y + 0.3, 1.2, 'plank');
  f.detail(-0.2, y + 0.3, 0.95, 0.15, y + 0.52, 1.1, 'plank_dark');
  kit.count('sackPiles');
}

// ---------------------------------------------------------------- cheeseStand
// A small table 6 x 3 blocks, 2 blocks high, with a striped cloth skirt: stacks of cheese wheels, one wheel cut open, a
// wedge, a knife and a chalk sign. u -3..3, v -1.5..1.6, 3.9 blocks tall (sign).
export function cheeseStand(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  for (const u of [-2.45, 2.45])
    for (const v of [-1.25, 1.25]) f.detail(u - 0.15, 0, v - 0.15, u + 0.15, 1.7, v + 0.15, 'timber');
  f.slab(-2.7, 1.7, -1.5, 2.7, 2.0, 1.5, 'plank');
  // striped skirt along the front and both ends
  for (let i = 0; i < 5; i++) f.detail(-2.7 + i * 1.08, 0.8, 1.5, -1.62 + i * 1.08, 1.7, 1.6, i % 2 ? 'cream' : 'awning_teal');
  f.detail(-2.8, 0.8, -1.5, -2.7, 1.7, 1.5, 'awning_teal');
  f.detail(2.7, 0.8, -1.5, 2.8, 1.7, 1.5, 'awning_teal');
  // stacks of wheels, alternating two shades of rind
  const stack = (u, v, n, r, h, wedge) => {
    for (let i = 0; i < n; i++) {
      const y0 = 2.0 + i * h;
      const y1 = y0 + h;
      if (wedge && i === n - 1) {
        // top wheel with its front-right quarter cut away, showing cream
        const a = r * K;
        discHalf(f, u, v, y0, y1, r, 'cheese');
        f.detail(u - a, y0, v, u, y1, v + r, 'cheese');
        f.detail(u - r, y0, v, u - a, y1, v + a, 'cheese');
        f.detail(u, y0, v, u + 0.05, y1, v + r, 'cream');
        f.detail(u, y0, v, u + r, y1, v + 0.05, 'cream');
        continue;
      }
      disc(f, u, v, y0, y0 + 0.09, r + 0.04, 'ginger');
      disc(f, u, v, y0 + 0.09, y1, r, i % 2 ? 'ramp_yellow' : 'cheese');
    }
  };
  stack(-1.65, -0.45, 3, 1.0, 0.55, true);
  stack(0.6, -0.5, 2, 0.9, 0.55);
  stack(2.0, -0.55, 4, 0.55, 0.42);
  // a wheel cut open: the front half is gone, the inside is cream with eyes
  discHalf(f, -1.5, 0.75, 2.0, 2.55, 0.8, 'cheese');
  f.detail(-2.3, 2.0, 0.75, -0.7, 2.55, 0.8, 'cream');
  for (const [u, y] of [[-2.0, 2.12], [-1.45, 2.3], [-1.0, 2.1]]) f.detail(u, y, 0.8, u + 0.14, y + 0.14, 0.84, 'cheese');
  // wedge on a board, with a knife
  f.detail(-0.2, 2.0, 0.5, 1.2, 2.1, 1.35, 'plank');
  f.detail(0.0, 2.1, 0.6, 0.85, 2.38, 1.25, 'cheese');
  f.detail(0.1, 2.38, 0.62, 0.7, 2.6, 1.0, 'cheese');
  f.detail(0.0, 2.1, 1.25, 0.85, 2.38, 1.29, 'cream');
  f.detail(0.9, 2.1, 0.75, 2.0, 2.2, 0.88, 'steel');
  f.detail(2.0, 2.1, 0.7, 2.4, 2.3, 0.92, 'timber');
  // a chalk sign on a stake in front of the table's right end
  f.detail(3.3, 0, 1.0, 3.45, 1.9, 1.15, 'plank_dark');
  f.detail(2.75, 1.6, 0.9, 3.95, 2.5, 1.2, 'timber');
  f.detail(2.82, 1.67, 1.2, 3.88, 2.43, 1.24, 'chalk_green');
  f.detail(2.98, 2.1, 1.24, 3.7, 2.2, 1.27, 'white');
  f.detail(2.98, 1.82, 1.24, 3.4, 1.92, 1.27, 'flower_yellow');
  kit.count('cheeseStands');
}

// ---------------------------------------------------------------- melonPyramid
// A low pyramid of melons on a crate tray: 4 x 3, 3 x 2, 2, 1. Each melon is a green cube with two darker stripes and a
// stem. A cut melon and a price flag in front. Footprint 6 x 5 (u -2.7..2.7, v -2.1..2.9), 4.5 blocks tall.
function melon(f, u, y, v, s = 0.92, gold = false) {
  const h = s / 2;
  if (gold) {
    f.detail(u - h, y, v - h, u + h, y + s, v + h, 'ramp_yellow');
    f.detail(u - 0.06, y + s, v - 0.06, u + 0.06, y + s + 0.2, v + 0.06, 'stem');
    return;
  }
  f.detail(u - h, y, v - h, u + h, y + s, v + h, 'melon');
  f.detail(u - 0.22, y, v - h - 0.025, u - 0.1, y + s + 0.025, v + h + 0.025, 'melon_stripe');
  f.detail(u + 0.14, y, v - h - 0.025, u + 0.26, y + s + 0.025, v + h + 0.025, 'melon_stripe');
  f.detail(u - h - 0.025, y, v - 0.06, u + h + 0.025, y + s * 0.62, v + 0.06, 'melon_stripe');
  f.detail(u - 0.06, y + s + 0.025, v - 0.06, u + 0.06, y + s + 0.2, v + 0.06, 'stem');
}

export function melonPyramid(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  // slatted tray
  f.slab(-2.7, 0, -2.1, 2.7, 0.2, 2.1, 'crate_dark');
  for (const u of [-2.7, 2.45]) f.detail(u, 0.2, -2.1, u + 0.25, 0.65, 2.1, 'crate');
  for (const v of [-2.1, 1.85]) f.detail(-2.45, 0.2, v, 2.45, 0.65, v + 0.25, 'crate');
  const y0 = 0.2;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) melon(f, -1.5 + i, y0, -1 + j);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) melon(f, -1 + i, y0 + 0.92, -0.5 + j);
  for (let i = 0; i < 2; i++) melon(f, -0.5 + i, y0 + 1.84, 0);
  melon(f, 0, y0 + 2.76, 0);
  // a cut melon in front of the tray, red inside, and a leaf
  f.detail(1.0, 0, 2.2, 2.0, 0.55, 2.9, 'melon');
  f.detail(1.0, 0.55, 2.2, 2.0, 0.6, 2.9, 'berry');
  f.detail(1.15, 0.55, 2.35, 1.3, 0.65, 2.5, 'timber');
  f.detail(1.6, 0.55, 2.5, 1.75, 0.65, 2.65, 'timber');
  // price flag on a stick
  f.detail(-2.0, 0, 2.45, -1.9, 1.3, 2.55, 'plank_dark');
  f.detail(-2.05, 1.3, 2.4, -0.95, 1.9, 2.45, 'paper');
  f.detail(-1.8, 1.55, 2.45, -1.2, 1.65, 2.48, 'berry');
  {
    const [mx, mz] = f.pt(0, 0);
    kit.anchor('melonTop', mx, y0 + 3.7, mz);
  }
  kit.count('melonPyramids');
}

// ---------------------------------------------------------------- signboard
// An A-frame chalkboard, 2.6 blocks tall (1.3 m), 3 blocks wide, leaning back in four steps. The writing faces south.
// Chalk lines, a coin and a tiny flower pot. u -1.4..1.4, v -1.1..1.6.
export function signboard(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  const H = 0.65;
  for (let i = 0; i < 4; i++) {
    const y0 = i * H;
    const y1 = y0 + H;
    const fv = 1.2 - i * 0.22; // front face plane
    // stiles
    for (const [a, b] of [[-1.35, -1.07], [1.07, 1.35]]) f.detail(a, y0, fv - 0.24, b, y1, fv, 'timber');
    // panel, set back from the stiles
    f.detail(-1.07, y0, fv - 0.2, 1.07, y1, fv - 0.07, 'chalk_green');
    // back legs, stepping the other way
    const bv = -0.1 - i * 0.2;
    for (const [a, b] of [[-1.35, -1.12], [1.12, 1.35]]) f.detail(a, y0, bv - 0.2, b, y1, bv, 'plank_dark');
    // spacer between front and back at the step
    for (const [a, b] of [[-1.35, -1.07], [1.07, 1.35]]) f.detail(a, y0 + 0.02, bv, b, y1 - 0.02, fv - 0.24, 'plank_dark');
  }
  // top rail, bottom ledge for chalk
  f.detail(-1.4, 2.6, 0.12, 1.4, 2.78, 0.4, 'timber');
  f.detail(-1.38, 0.0, 1.23, 1.38, 0.22, 1.5, 'timber');
  f.detail(-1.1, 0.22, 1.3, -0.55, 0.3, 1.42, 'white');
  // the writing, always on the south face of each slab
  const fv = (i) => 1.2 - i * 0.22;
  f.detail(-0.8, 2.0, fv(3) - 0.07, 0.8, 2.12, fv(3) - 0.03, 'flower_yellow');
  f.detail(-0.95, 1.62, fv(2) - 0.07, 0.55, 1.72, fv(2) - 0.03, 'white');
  f.detail(0.7, 1.6, fv(2) - 0.07, 0.95, 1.74, fv(2) - 0.03, 'white');
  f.detail(-0.95, 1.28, fv(1) - 0.07, 0.3, 1.38, fv(1) - 0.03, 'white');
  f.detail(0.55, 1.26, fv(1) - 0.07, 0.95, 1.4, fv(1) - 0.03, 'flower_pink');
  f.detail(-0.95, 0.9, fv(1) - 0.07, 0.0, 1.0, fv(1) - 0.03, 'white');
  f.detail(0.4, 0.82, fv(1) - 0.07, 0.95, 1.08, fv(1) - 0.03, 'flower_yellow');
  f.detail(-0.95, 0.5, fv(0) - 0.07, 0.5, 0.58, fv(0) - 0.03, 'white');
  // a tiny flower pot beside it
  f.detail(1.65, 0, 0.9, 2.15, 0.45, 1.4, 'roof_terra');
  f.detail(1.6, 0.45, 0.85, 2.2, 0.6, 1.45, 'roof_terra_cap');
  f.bit(1.9, 0.6, 1.15, 0.5, 0.5, 0.5, 'flower_red', 0.7);
  f.bit(1.75, 0.6, 1.0, 0.3, 0.3, 0.3, 'leaf', 0.5);
  kit.count('signboards');
}

// ---------------------------------------------------------------- parasolStall
// A small two-wheel handcart with a teal counter, a round parasol in saffron and cream over it, crates of fruit.
// Meant to stand alone on an islet. Parasol 9 blocks across (u -4..4, v -5..3), cart u -5.2..2.9; 9.2 blocks tall.
// Anchor parasolTop = the finial.
export function parasolStall(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  const cu = 0.3;
  // chassis, bed, axle
  f.detail(-2.4, 1.15, -1.45, 2.8, 1.4, -1.1, 'timber');
  f.detail(-2.4, 1.15, 1.1, 2.8, 1.4, 1.45, 'timber');
  f.detail(-2.5, 1.4, -1.6, 2.9, 1.62, 1.6, 'plank');
  f.detail(cu - 0.15, 1.1, -1.85, cu + 0.15, 1.5, 1.85, 'iron');
  wheel(f, cu, 1.3, 1.3, 1.62, 2.0);
  wheel(f, cu, 1.3, 1.3, -1.62, -2.0);
  // shafts and a prop leg
  for (const v of [-0.8, 0.8]) {
    f.detail(-5.2, 1.0, v - 0.12, -2.5, 1.22, v + 0.12, 'timber');
  }
  f.detail(-4.25, 0, -0.9, -3.95, 1.0, -0.6, 'timber');
  f.detail(-4.25, 0, 0.6, -3.95, 1.0, 0.9, 'timber');
  // counter: teal front and back boards with cream trim, low ends
  f.detail(-2.5, 1.62, 1.35, 2.9, 2.75, 1.6, 'awning_teal');
  f.detail(-2.55, 2.75, 1.3, 2.95, 2.95, 1.65, 'cream');
  f.detail(-2.5, 1.62, -1.6, 2.9, 3.6, -1.35, 'awning_teal');
  f.detail(-2.55, 3.6, -1.65, 2.95, 3.8, -1.3, 'cream');
  f.detail(-2.5, 1.62, -1.35, -2.25, 2.4, 1.35, 'awning_teal');
  f.detail(2.65, 1.62, -1.35, 2.9, 2.4, 1.35, 'awning_teal');
  // goods: crates with fruit, a basket of apples
  fruitCrate(f, -1.2, 0.35, 1.62, 'pumpkin', { s: 0.8 });
  fruitCrate(f, 1.75, 0.35, 1.62, 'ramp_red', { s: 0.8 });
  f.detail(-1.1, 1.62, -0.95, -0.2, 2.05, -0.2, 'plank');
  for (let i = 0; i < 3; i++) f.detail(-1.05 + i * 0.28, 2.0, -0.85, -0.82 + i * 0.28, 2.3, -0.4, 'ramp_green');
  // pole (set into the bed at the back) and the parasol: a shallow stepped dome of thin round layers whose rings alternate
  // saffron and cream, with a scalloped valance hanging from the rim
  const pu = 0;
  const pv = -1;
  f.detail(pu - 0.17, 1.62, pv - 0.17, pu + 0.17, 8.3, pv + 0.17, 'plank_dark');
  f.detail(pu - 0.3, 1.62, pv - 0.3, pu + 0.3, 2.0, pv + 0.3, 'brass');
  const [pcx, pcz] = f.pt(pu, pv);
  const rings = [[6.6, 4.4, 'awning_saffron'], [6.95, 3.6, 'cream'], [7.3, 2.8, 'awning_saffron'], [7.65, 2.0, 'cream'], [8.0, 1.2, 'awning_saffron']];
  for (const [y, r, color] of rings) roundDisc(f, pu, pv, y, y + 0.35, r, color);
  const n = 28;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.1;
    const ru = pu + Math.cos(a) * 3.95;
    const rv = pv + Math.sin(a) * 3.95;
    if (k % 2) f.detail(ru - 0.3, 6.1, rv - 0.3, ru + 0.3, 6.6, rv + 0.3, 'cream');
    else f.detail(ru - 0.3, 6.25, rv - 0.3, ru + 0.3, 6.6, rv + 0.3, 'awning_saffron');
  }
  f.detail(pu - 0.3, 8.35, pv - 0.3, pu + 0.3, 8.8, pv + 0.3, 'brass');
  f.detail(pu - 0.15, 8.8, pv - 0.15, pu + 0.15, 9.15, pv + 0.15, 'brass');
  kit.anchor('parasolTop', pcx, 9.15, pcz);
  kit.count('parasolStalls');
}

// ---------------------------------------------------------------- outdoorTable
// A round table with a cream cloth, 2 stools, 2 mugs and a small vase. Footprint 7 x 5 (u -3.2..3.1, v -1.9..1.9),
// 3 blocks tall.
export function outdoorTable(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  // pedestal, cross foot
  f.detail(-0.25, 0.2, -0.25, 0.25, 1.45, 0.25, 'timber');
  f.detail(-1.0, 0, -0.2, 1.0, 0.2, 0.2, 'timber');
  f.detail(-0.2, 0, -1.0, 0.2, 0.2, 1.0, 'timber');
  roundDisc(f, 0, 0, 1.45, 1.57, 1.45, 'plank');
  roundDisc(f, 0, 0, 1.57, 1.72, 1.5, 'cream');
  roundDisc(f, 0, 0, 1.72, 1.76, 0.8, 'awning_teal');
  // stools
  for (const [u, v] of [[-2.2, 0.45], [2.15, -0.5]]) {
    roundDisc(f, u, v, 0.85, 1.05, 0.64, 'plank');
    for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) f.detail(u + a - 0.08, 0, v + b - 0.08, u + a + 0.08, 0.85, v + b + 0.08, 'plank_dark');
  }
  // mugs
  const mug = (u, v, handleSide) => {
    f.detail(u - 0.2, 1.76, v - 0.2, u + 0.2, 2.3, v + 0.2, 'steel');
    f.detail(u - 0.2, 2.3, v - 0.2, u + 0.2, 2.45, v + 0.2, 'white');
    f.detail(u + handleSide * 0.2, 1.88, v - 0.07, u + handleSide * 0.34, 2.2, v + 0.07, 'steel');
  };
  mug(-0.75, 0.55, -1);
  mug(0.7, -0.6, 1);
  // vase with a flower, and a small plate with a loaf
  f.detail(-0.12, 1.76, -0.12, 0.12, 2.1, 0.12, 'window');
  f.detail(-0.1, 1.76, -0.1, 0.1, 2.08, 0.1, 'leaf_light');
  f.bit(0, 2.1, 0, 0.34, 0.34, 0.34, 'flower_red', 0.6);
  f.bit(0.2, 2.0, 0.1, 0.22, 0.22, 0.22, 'flower_yellow', 0.6);
  disc(f, 0.15, 0.7, 1.76, 1.82, 0.42, 'white');
  f.detail(-0.05, 1.82, 0.62, 0.35, 2.05, 0.8, 'bread');
  kit.count('outdoorTables');
}

// ---------------------------------------------------------------- breadRack
// A 3-shelf open rack, 6 x 2.4 blocks, under a plum-and-cream striped awning: round loaves, baguettes, tin loaves.
// u -3..3, v -1.2..2.0 (awning), 6.2 blocks tall.
export function breadRack(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  // back board and four posts
  f.detail(-3, 0.3, -1.2, 3, 4.5, -0.95, 'plank_dark');
  for (const u of [-3, 2.7])
    for (const v of [-1.2, 1.0]) f.detail(u, 0, v, u + 0.3, 4.7, v + 0.2, 'timber');
  // shelves
  for (const y of [0.9, 2.1, 3.3]) {
    f.slab(-2.7, y, -0.95, 2.7, y + 0.18, 1.2, 'plank_dark');
    f.detail(-2.7, y + 0.18, 1.05, 2.7, y + 0.3, 1.2, 'timber'); // little front lip
  }
  const boule = (u, v, y, r = 0.55) => {
    disc(f, u, v, y, y + 0.42, r, 'bread');
    disc(f, u, v, y + 0.42, y + 0.56, r * 0.74, 'bread');
    f.detail(u - 0.28, y + 0.56, v - 0.04, u + 0.28, y + 0.6, v + 0.04, 'cream');
    f.detail(u - 0.04, y + 0.56, v - 0.28, u + 0.04, y + 0.6, v + 0.28, 'cream');
  };
  // bottom shelf: round loaves
  for (let i = 0; i < 5; i++) boule(-2.0 + i * 1.0, 0.1 + (i % 2) * 0.1, 1.08);
  // middle: baguettes lying front to back, with scoring
  for (let i = 0; i < 7; i++) {
    const u = -2.4 + i * 0.8;
    f.detail(u - 0.17, 2.28, -0.8, u + 0.17, 2.64, 1.0, i % 3 === 2 ? 'ginger' : 'bread');
    for (const v of [-0.4, 0.05, 0.5]) f.detail(u - 0.12, 2.64, v, u + 0.12, 2.68, v + 0.1, 'cream');
  }
  // top: tin loaves with domed tops, and rolls
  for (let i = 0; i < 3; i++) {
    const u = -2.0 + i * 1.5;
    f.detail(u - 0.55, 3.48, -0.2, u + 0.55, 3.86, 0.7, 'bread');
    f.detail(u - 0.5, 3.86, -0.15, u + 0.5, 4.06, 0.65, 'ginger');
  }
  for (let i = 0; i < 2; i++) disc(f, 2.0 + i * 0.1, -0.3 + i * 0.9, 3.48, 3.8, 0.34, 'bread');
  // striped awning: back step high, front step low, plain valance
  for (let i = 0; i < 6; i++) {
    const c = i % 2 ? 'cream' : 'awning_plum';
    const u0 = -3.1 + i;
    f.detail(u0, 4.85, -1.3, u0 + 1, 5.15, -0.1, c);
    f.detail(u0, 4.6, -0.1, u0 + 1, 4.9, 1.0, c);
    f.detail(u0, 4.35, 1.0, u0 + 1, 4.65, 1.55, c);
    f.detail(u0, 3.95, 1.5, u0 + 1, 4.4, 1.6, c);
  }
  // hanging plaque with a loaf, under the east end of the awning
  f.detail(1.85, 3.95, 1.6, 2.95, 4.3, 1.64, 'plank_dark');
  f.detail(1.95, 3.45, 1.6, 2.05, 3.95, 1.64, 'rope');
  f.detail(2.75, 3.45, 1.6, 2.85, 3.95, 1.64, 'rope');
  f.detail(1.9, 2.95, 1.62, 2.9, 3.5, 1.68, 'chalk_green');
  f.detail(2.15, 3.1, 1.68, 2.65, 3.3, 1.71, 'bread');
  f.detail(2.25, 3.3, 1.68, 2.55, 3.38, 1.71, 'bread');
  kit.count('breadRacks');
}

// ---------------------------------------------------------------- spiceTable
// A table 7 x 3 with five dished heaps of spice, small flags, jars and a brass scoop. u -3.5..3.5, v -1.5..1.6, 3.4 tall.
export function spiceTable(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  for (const u of [-3.25, 3.25])
    for (const v of [-1.25, 1.25]) f.detail(u - 0.15, 0, v - 0.15, u + 0.15, 1.7, v + 0.15, 'timber');
  f.detail(-3.5, 1.7, -1.5, 3.5, 2.0, 1.5, 'plank');
  // cloth apron in plum and cream
  for (let i = 0; i < 7; i++) f.detail(-3.5 + i, 0.9, 1.5, -2.5 + i, 1.7, 1.6, i % 2 ? 'cream' : 'awning_plum');
  f.detail(-3.6, 0.9, -1.5, -3.5, 1.7, 1.5, 'awning_plum');
  f.detail(3.5, 0.9, -1.5, 3.6, 1.7, 1.5, 'awning_plum');
  const heaps = ['awning_saffron', 'ramp_red', 'ramp_green', 'cream', 'awning_plum'];
  heaps.forEach((c, i) => {
    const u = -2.8 + i * 1.4;
    const v = 0.1 + (i % 2) * 0.15;
    f.detail(u - 0.62, 2.0, v - 0.62, u + 0.62, 2.28, v + 0.62, 'plank_dark');
    f.detail(u - 0.5, 2.28, v - 0.5, u + 0.5, 2.52, v + 0.5, c);
    f.detail(u - 0.36, 2.52, v - 0.36, u + 0.36, 2.76, v + 0.36, c);
    f.detail(u - 0.2, 2.76, v - 0.2, u + 0.2, 2.98, v + 0.2, c);
    // flag on a pin, colour keyed to the heap
    f.detail(u + 0.45, 2.28, v + 0.55, u + 0.55, 3.15, v + 0.65, 'plank');
    f.detail(u + 0.05, 2.9, v + 0.56, u + 0.55, 3.15, v + 0.62, c === 'cream' ? 'paper' : c);
  });
  // brass scoop in the saffron heap
  f.detail(-3.0, 2.85, 0.15, -2.1, 2.95, 0.3, 'brass');
  f.detail(-3.05, 2.7, 0.1, -2.85, 2.95, 0.35, 'brass');
  // back row of lidded jars
  [-2.6, -1.4, 1.4, 2.6].forEach((u, i) => {
    f.detail(u - 0.3, 2.0, -1.2, u + 0.3, 2.5 + (i % 2) * 0.2, -0.6, 'metal');
    f.detail(u - 0.34, 2.5 + (i % 2) * 0.2, -1.24, u + 0.34, 2.66 + (i % 2) * 0.2, -0.56, 'brass');
  });
  // chalk price slate on the apron
  f.detail(-0.5, 0.95, 1.6, 0.5, 1.45, 1.66, 'chalk_green');
  f.detail(-0.3, 1.1, 1.66, 0.3, 1.2, 1.69, 'white');
  kit.count('spiceTables');
}

// ---------------------------------------------------------------- flowerCart
// A painted two-wheel cart piled with flowers. Shafts point west (-u). Footprint u -5..2.6, v -2..2, 4.4 blocks tall.
export function flowerCart(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  f.detail(-2.4, 1.1, -1.4, 2.4, 1.35, -1.1, 'timber');
  f.detail(-2.4, 1.1, 1.1, 2.4, 1.35, 1.4, 'timber');
  f.detail(-2.4, 1.35, -1.4, 2.4, 1.55, 1.4, 'plank');
  f.detail(-0.15, 1.1, -1.8, 0.15, 1.5, 1.8, 'iron');
  wheel(f, 0, 1.3, 1.3, 1.4, 1.75);
  wheel(f, 0, 1.3, 1.3, -1.4, -1.75);
  for (const v of [-0.8, 0.8]) f.detail(-5, 1.0, v - 0.12, -2.4, 1.22, v + 0.12, 'timber');
  f.detail(-4.2, 0, -0.9, -3.9, 1.0, -0.6, 'timber');
  f.detail(-4.2, 0, 0.6, -3.9, 1.0, 0.9, 'timber');
  // painted boards
  f.detail(-2.4, 1.55, 1.15, 2.4, 2.55, 1.4, 'awning_teal');
  f.detail(-2.4, 1.55, -1.4, 2.4, 2.55, -1.15, 'awning_teal');
  f.detail(-2.4, 1.55, -1.15, -2.15, 2.55, 1.15, 'awning_teal');
  f.detail(2.15, 1.55, -1.15, 2.4, 2.55, 1.15, 'awning_teal');
  f.detail(-2.45, 2.55, -1.45, 2.45, 2.72, 1.45, 'cream');
  // trim dots on the front board
  for (let i = 0; i < 5; i++) f.detail(-1.8 + i * 0.9, 1.85, 1.4, -1.55 + i * 0.9, 2.1, 1.44, 'awning_saffron');
  // heaped flowers: stems fill the box, heads dome up in the middle
  const cols = ['flower_red', 'flower_yellow', 'flower_pink', 'flower_cream'];
  f.detail(-2.1, 1.55, -0.95, 2.1, 2.45, 0.95, 'stem');
  for (let i = -4; i <= 4; i++)
    for (let j = -2; j <= 2; j++) {
      const h = hash3(i * 5, 3, j * 7);
      const dome = 1 - Math.abs(i) / 5.5 - Math.abs(j) / 5;
      const y = 2.45 + 0.45 + dome * 0.75 + h * 0.3;
      const c = cols[Math.floor(hash3(i + 9, j + 4, 2) * 4)];
      f.bit(i * 0.5, 2.4, j * 0.45, 0.18, y - 2.4, 0.18, 'stem', 0.5);
      f.bit(i * 0.5, y, j * 0.45, 0.5, 0.36, 0.5, c, 0.8);
    }
  // a bucket of tall stems hanging off the shaft side, and a small price slate
  f.detail(-3.2, 0, 1.3, -2.5, 0.7, 2.0, 'plank');
  f.detail(-3.25, 0.7, 1.25, -2.45, 0.85, 2.05, 'iron');
  f.bit(-2.95, 0.85, 1.65, 0.25, 0.9, 0.25, 'stem', 0.5);
  f.bit(-2.95, 1.7, 1.65, 0.45, 0.35, 0.45, 'flower_red', 0.8);
  f.bit(-2.75, 0.85, 1.55, 0.25, 0.7, 0.25, 'stem', 0.5);
  f.bit(-2.75, 1.5, 1.55, 0.4, 0.3, 0.4, 'flower_yellow', 0.8);
  kit.count('flowerCarts');
}

// ---------------------------------------------------------------- fruitCrates
// 2 or 3 slatted crates (opts.count, default 3) with heaped fruit tops; opts.fruit is a colour name (default ramp_red).
// Two on the ground, one bridging them. Footprint u -2.8..2.8, v -0.9..1.9, 2.6 blocks tall. Two loose fruit in front.
function fruitCrate(f, cu, cv, y, fruit, o = {}) {
  const s = o.s ?? 1;
  const w = 1.25 * s;
  const d = 0.85 * s;
  const h = 1.0;
  f.detail(cu - w + 0.1, y + 0.05, cv - d + 0.1, cu + w - 0.1, y + h - 0.05, cv + d - 0.1, 'crate_dark');
  for (const [b0, b1] of [[0.05, 0.45], [0.55, 0.95]]) {
    f.detail(cu - w, y + b0, cv + d - 0.1, cu + w, y + b1, cv + d, 'crate');
    f.detail(cu - w, y + b0, cv - d, cu + w, y + b1, cv - d + 0.1, 'crate');
    f.detail(cu - w, y + b0, cv - d + 0.1, cu - w + 0.1, y + b1, cv + d - 0.1, 'crate');
    f.detail(cu + w - 0.1, y + b0, cv - d + 0.1, cu + w, y + b1, cv + d - 0.1, 'crate');
  }
  for (const su of [-1, 1])
    for (const sv of [-1, 1]) {
      const a = su < 0 ? cu - w : cu + w - 0.2;
      const b = sv < 0 ? cv - d : cv + d - 0.2;
      f.detail(a, y, b, a + 0.2, y + h, b + 0.2, 'crate_dark');
    }
  // heaped fruit
  const nu = Math.max(3, Math.round(4 * s));
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < 3; j++) {
      const u = cu + (i - (nu - 1) / 2) * (2.2 * s / nu * 1.12);
      const v = cv + (j - 1) * 0.5 * s;
      const hh = 0.28 + hash3(Math.round((cu + u) * 7), Math.round(y * 5), j + Math.round(cv * 3)) * 0.14 + (j === 1 ? 0.08 : 0);
      f.detail(u - 0.26 * s, y + h - 0.22, v - 0.24 * s, u + 0.26 * s, y + h + hh, v + 0.24 * s, fruit);
    }
  f.detail(cu - 0.3 * s, y + h + 0.3, cv + 0.12, cu - 0.08 * s, y + h + 0.42, cv + 0.34 * s, 'leaf');
}

export function fruitCrates(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  const fruit = opts.fruit || 'ramp_red';
  const count = opts.count === 2 ? 2 : 3;
  fruitCrate(f, -1.55, 0.45, 0, fruit);
  fruitCrate(f, 1.55, 0.5, 0, fruit);
  if (count === 3) fruitCrate(f, 0, -0.1, 1.0, fruit);
  // two loose fruit, a slate price flag
  f.detail(-0.6, 0, 1.55, -0.1, 0.48, 2.0, fruit);
  f.detail(0.2, 0, 1.65, 0.7, 0.45, 2.1, fruit);
  f.detail(0.3, 0.45, 1.8, 0.45, 0.58, 1.95, 'stem');
  f.detail(2.55, 0, 1.55, 2.65, 1.35, 1.65, 'plank_dark');
  f.detail(2.3, 1.35, 1.5, 3.0, 1.85, 1.57, 'chalk_green');
  f.detail(2.45, 1.52, 1.57, 2.85, 1.62, 1.6, 'white');
  kit.count('fruitCrates');
}

// ---------------------------------------------------------------- weighingTable
// A table with a brass balance: base plate, pillar with a scale plate, beam, two hung pans (iron weights on one, apples on
// the other), a row of brass weights and a ledger. u -2.5..2.5, v -1.5..1.6, 5.6 blocks tall.
export function weighingTable(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  for (const u of [-2.25, 2.25])
    for (const v of [-1.25, 1.25]) f.detail(u - 0.15, 0, v - 0.15, u + 0.15, 1.7, v + 0.15, 'timber');
  f.detail(-2.5, 1.7, -1.5, 2.5, 2.0, 1.5, 'plank');
  // drawer front with brass knobs
  f.detail(-1.6, 1.0, 1.35, 1.6, 1.7, 1.5, 'plank_dark');
  f.detail(-0.1, 1.25, 1.5, 0.1, 1.45, 1.58, 'brass');
  // balance: foot, pillar, plate, beam
  f.detail(-0.7, 2.0, -0.45, 0.7, 2.15, 0.45, 'brass');
  f.detail(-0.16, 2.15, -0.16, 0.16, 4.4, 0.16, 'brass');
  f.detail(-0.4, 2.7, 0.16, 0.4, 3.5, 0.2, 'cream');
  for (const u of [-0.25, 0, 0.25]) f.detail(u - 0.02, 2.95, 0.2, u + 0.02, 3.25, 0.22, 'ink');
  f.detail(-0.03, 2.45, 0.22, 0.03, 3.25, 0.26, 'iron');
  f.detail(-0.2, 4.4, -0.22, 0.2, 4.62, 0.22, 'brass');
  f.detail(-1.8, 4.5, -0.1, -0.2, 4.62, 0.1, 'brass');
  f.detail(0.2, 4.5, -0.1, 1.8, 4.62, 0.1, 'brass');
  for (const u of [-1.8, 1.8]) f.detail(u - 0.1, 4.42, -0.1, u + 0.1, 4.7, 0.1, 'brass');
  // pans with hangers
  for (const s of [-1, 1]) {
    const cu = s * 1.7;
    f.detail(cu - 0.03, 3.5, -0.03, cu + 0.03, 4.45, 0.03, 'iron');
    f.detail(cu - 0.5, 3.45, -0.05, cu + 0.5, 3.52, 0.05, 'iron');
    for (const a of [-0.48, 0.48]) f.detail(cu + a - 0.025, 2.75, -0.025, cu + a + 0.025, 3.45, 0.025, 'iron');
    disc(f, cu, 0, 2.65, 2.75, 0.7, 'brass');
    disc(f, cu, 0, 2.75, 2.9, 0.7, 'brass');
  }
  // goods: weights left, apples right
  f.detail(-2.0, 2.9, -0.2, -1.6, 3.25, 0.2, 'iron');
  f.detail(-1.7, 2.9, -0.15, -1.35, 3.15, 0.2, 'iron');
  f.detail(1.45, 2.9, -0.25, 1.95, 3.35, 0.2, 'ramp_red');
  f.detail(1.55, 2.9, 0.1, 1.95, 3.25, 0.5, 'ramp_red');
  f.detail(1.5, 3.35, -0.1, 1.6, 3.5, 0, 'stem');
  // row of brass weights, ledger and a quill
  [0.3, 0.38, 0.46, 0.54].forEach((s, i) => f.detail(-2.2 + i * 0.5, 2.0, 0.85, -2.2 + i * 0.5 + s, 2.0 + s * 1.2, 0.85 + s, 'brass'));
  f.detail(0.8, 2.0, 0.4, 2.0, 2.12, 1.25, 'cloth_red');
  f.detail(0.88, 2.12, 0.46, 1.95, 2.18, 1.2, 'paper');
  f.detail(1.6, 2.18, 0.55, 1.65, 2.9, 0.6, 'white');
  kit.count('weighingTables');
}

// ---------------------------------------------------------------- berryBed
// A planted bed 8 x 3 blocks inside a low plank frame: four bushes 2 blocks tall (two blocks wide), zig-zagged, dotted with
// berries, a few seedlings, two stakes. u -4.5..3.5 (bed), v -1.5..1.5. Soil is laid at y = -1.
export function berryBed(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  for (let i = -4; i <= 3; i++) for (let j = -1; j <= 1; j++) f.set(i, -1, j, 'soil');
  // frame
  f.slab(-4.75, 0, -1.75, 3.75, 0.5, -1.5, 'plank_dark');
  f.slab(-4.75, 0, 1.5, 3.75, 0.5, 1.75, 'plank_dark');
  f.slab(-4.75, 0, -1.5, -4.5, 0.5, 1.5, 'plank_dark');
  f.slab(3.5, 0, -1.5, 3.75, 0.5, 1.5, 'plank_dark');
  f.slab(-4.8, 0.5, -1.8, 3.8, 0.58, -1.45, 'plank');
  f.slab(-4.8, 0.5, 1.45, 3.8, 0.58, 1.8, 'plank');
  // bushes: zig-zag, 2 x 2 footprint, two blocks tall
  for (let b = 0; b < 4; b++) {
    const i0 = -4 + b * 2;
    const j0 = b % 2 === 0 ? -1 : 0;
    for (let i = i0; i <= i0 + 1; i++)
      for (let j = j0; j <= j0 + 1; j++) {
        f.set(i, 0, j, 'leaf_dark');
        const trim = i === i0 + (b % 2) && j === j0 + 1 - (b % 2) && hash3(b, 2, 9) < 0.7;
        if (!trim) f.set(i, 1, j, b % 2 ? 'leaf' : 'hedge');
      }
    // berries around the sides and on top
    const bu0 = i0 - 0.5;
    const bv0 = j0 - 0.5;
    for (let k = 0; k < 11; k++) {
      const t = hash3(b * 13, k, 5);
      const t2 = hash3(b, k * 3, 8);
      const side = k % 4;
      const y = 0.3 + t * 1.55;
      let u;
      let v;
      if (side === 0) { u = bu0 + 0.2 + t2 * 1.6; v = bv0 + 2.06; }
      else if (side === 1) { u = bu0 + 2.06; v = bv0 + 0.2 + t2 * 1.6; }
      else if (side === 2) { u = bu0 - 0.06; v = bv0 + 0.2 + t2 * 1.6; }
      else { u = bu0 + 0.2 + t2 * 1.6; v = bv0 - 0.06; }
      f.bit(u, y, v, 0.26, 0.26, 0.26, 'berry', 0.3);
    }
    f.bit(bu0 + 0.6, 2.0, bv0 + 0.7, 0.28, 0.26, 0.28, 'berry', 0.3);
    f.bit(bu0 + 1.4, 2.0, bv0 + 1.4, 0.28, 0.26, 0.28, 'berry', 0.3);
  }
  // seedlings in the gaps, two stakes with a tag
  for (const [i, j] of [[-4, 1], [-3, 1], [-2, -1], [-1, -1], [0, 1], [1, 1], [2, -1], [3, -1]]) {
    f.bit(i, 0, j, 0.28, 0.5, 0.28, 'leaf_light', 0.8);
    f.bit(i + 0.2, 0, j - 0.1, 0.22, 0.34, 0.22, 'leaf', 0.8);
  }
  f.detail(-4.55, 0.5, 1.55, -4.45, 1.9, 1.65, 'plank_dark');
  f.detail(-4.75, 1.4, 1.5, -4.25, 1.85, 1.57, 'paper');
  f.detail(-4.6, 1.55, 1.57, -4.4, 1.7, 1.59, 'berry');
  kit.count('berryBeds');
}

// ---------------------------------------------------------------- flowerStrip
// A planted strip 8 x 2 blocks of tall flowers in two rows, heights rippling. opts.pennant puts a small gold pennant on the
// tallest flower of each row. u -4.5..3.5, v -1.5..0.5; flowers up to 5 blocks tall. Soil is laid at y = -1.
export function flowerStrip(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  const cols = ['flower_pink', 'flower_yellow', 'flower_cream', 'flower_red'];
  for (let i = -4; i <= 3; i++) for (let j = -1; j <= 0; j++) f.set(i, -1, j, 'soil');
  for (let row = 0; row < 2; row++) {
    const j = row - 1;
    // choose the tallest of the row
    let tall = 0;
    let best = -1;
    for (let c = 0; c < 8; c++) {
      const h = hash3(c * 11 + row * 5, 7, 3);
      if (h > best) { best = h; tall = c; }
    }
    for (let c = 0; c < 8; c++) {
      const i = c - 4;
      const h = 2.6 + hash3(c * 11 + row * 5, 7, 3) * 1.1 + (c === tall ? 0.7 : 0);
      const petal = cols[(c + row * 2) % 4];
      const heart = petal === 'flower_yellow' ? 'flower_red' : 'flower_yellow';
      f.bit(i, 0, j, 0.2, h, 0.2, 'stem', 0.5);
      // leaf pairs along the stem
      f.bit(i, 0.7, j, 0.85, 0.22, 0.22, 'leaf', 0.3);
      f.bit(i, 1.5 + (c % 2) * 0.2, j, 0.22, 0.22, 0.8, 'leaf', 0.3);
      f.bit(i, h - 0.1, j, 0.9, 0.34, 0.9, petal, 0.8);
      f.bit(i, h + 0.24, j, 0.5, 0.2, 0.5, heart, 0.8);
      if (opts.pennant && c === tall) {
        f.bit(i, h + 0.24, j, 0.1, 1.5, 0.1, 'plank_dark', 0.8);
        const y = h + 0.24 + 1.5;
        f.bit(i + 0.45, y - 0.2, j, 0.9, 0.2, 0.1, 'brass', 1.2);
        f.bit(i + 0.32, y - 0.4, j, 0.64, 0.2, 0.1, 'brass', 1.2);
        f.bit(i + 0.2, y - 0.6, j, 0.4, 0.2, 0.1, 'brass', 1.2);
      }
    }
  }
  kit.count('flowerStrips');
}

// ---------------------------------------------------------------- rimCrane
// An iron truss crane on a stone plinth, 8 blocks tall, with a counterweight on the east and a jib 8 blocks long pointing
// WEST over the island's rim. A rope runs from the tip to a bridle that holds a wicker basket of goods. u -8.4..2.5,
// v -1.5..1.5 (plinth), 8 blocks tall. Anchors: rimCraneTip (pulley), rimCraneBasket (basket centre), rimCraneMast.
export function rimCrane(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  // plinth, collar, mast
  f.fill(-1, 0, -1, 1, 0, 1, 'stone');
  f.detail(-1.5, 0, -1.5, 1.5, 0.4, 1.5, 'cobble');
  f.detail(-0.8, 0.4, -0.8, 0.8, 1.0, 0.8, 'iron');
  f.detail(-0.4, 1.0, -0.4, 0.4, 8.0, 0.4, 'iron');
  for (const y of [2.5, 5.0]) f.detail(-0.55, y, -0.55, 0.55, y + 0.2, 0.55, 'brass');
  // jib: top and bottom chords, verticals, diagonals
  f.detail(-8.1, 7.6, -0.2, 2.4, 8.0, 0.2, 'iron');
  f.detail(-6.8, 6.55, -0.17, -0.4, 6.8, 0.17, 'iron');
  for (const u of [-2.0, -4.0, -6.0]) f.detail(u - 0.08, 6.8, -0.08, u + 0.08, 7.6, 0.08, 'iron');
  strut(f, -0.4, 6.8, 0, -2.0, 7.6, 0, 0.16, 'iron');
  strut(f, -2.0, 6.8, 0, -4.0, 7.6, 0, 0.16, 'iron');
  strut(f, -4.0, 6.8, 0, -6.0, 7.6, 0, 0.16, 'iron');
  strut(f, -6.0, 6.8, 0, -8.0, 7.6, 0, 0.16, 'iron');
  strut(f, -8.0, 7.6, 0, -6.8, 6.8, 0, 0.16, 'iron');
  // knee brace from the mast up to the jib
  strut(f, -0.4, 4.4, 0, -4.8, 6.7, 0, 0.3, 'iron');
  strut(f, 0.4, 5.0, 0, 2.2, 7.6, 0, 0.26, 'iron');
  // counterweight block hanging under the east end
  f.detail(1.1, 6.0, -0.55, 2.4, 7.6, 0.55, 'stone');
  f.detail(1.1, 6.0, -0.55, 2.4, 6.3, 0.55, 'rock');
  f.detail(1.65, 7.6, -0.08, 1.8, 7.6, 0.08, 'iron');
  // pulley and rope at the tip
  f.detail(-8.4, 6.7, -0.12, -7.7, 7.6, 0.12, 'iron');
  f.detail(-8.3, 6.45, -0.3, -7.8, 6.95, 0.3, 'brass');
  f.detail(-8.1, 4.7, -0.07, -8.0, 6.45, 0.07, 'rope');
  // bridle ring, hook and four cords to the basket rim
  f.detail(-8.28, 4.45, -0.16, -7.82, 4.7, 0.16, 'brass');
  const rimY = 3.1;
  for (const [a, b] of [[-1.0, 0], [1.0, 0], [0, -1.0], [0, 1.0]]) strut(f, -8.05, 4.45, 0, -8.05 + a, rimY, b, 0.11, 'rope');
  // basket: wicker drum with a band, rim, and cargo
  disc(f, -8.05, 0, 1.6, 2.5, 1.25, 'plank');
  disc(f, -8.05, 0, 2.5, 2.7, 1.3, 'plank_dark');
  disc(f, -8.05, 0, 2.7, 3.1, 1.25, 'plank');
  f.detail(-8.3, 1.6, 1.15, -7.8, 3.1, 1.35, 'rope');
  f.detail(-9.0, 1.6, 0.9, -8.75, 3.1, 1.12, 'rope');
  f.detail(-7.35, 1.6, 0.9, -7.1, 3.1, 1.12, 'rope');
  f.detail(-8.95, 3.1, -0.7, -8.15, 3.8, 0.1, 'cloth');
  f.detail(-8.75, 3.8, -0.5, -8.35, 4.0, -0.1, 'rope');
  f.detail(-7.95, 3.1, -0.2, -7.2, 3.6, 0.7, 'melon');
  f.detail(-8.0, 3.1, 0.55, -7.5, 3.45, 0.95, 'ramp_red');
  f.detail(-8.6, 3.1, 0.2, -8.2, 3.35, 0.7, 'ramp_red');
  // winch at the foot of the mast
  f.detail(0.55, 1.0, -0.6, 1.5, 1.8, 0.6, 'timber');
  f.detail(0.6, 1.2, -0.7, 1.45, 1.6, 0.7, 'rope');
  f.detail(1.4, 1.35, 0.7, 1.55, 1.5, 1.3, 'iron');
  f.detail(1.3, 1.35, 1.2, 1.55, 1.9, 1.3, 'iron');
  const [tx, tz] = f.pt(-8.05, 0);
  kit.anchor('rimCraneTip', tx, 6.7, tz);
  kit.anchor('rimCraneBasket', tx, 2.4, tz);
  const [mx, mz] = f.pt(0, 0);
  kit.anchor('rimCraneMast', mx, 8.0, mz);
  kit.count('rimCranes');
}

// ---------------------------------------------------------------- stringLightPole
// A 7-block timber pole on a cobble foot with a cross arm and two hanging lantern bulbs, a brass finial, a little bunting.
// u -1.8..1.8, 7.4 blocks tall. Returns the two bulb positions.
export function stringLightPole(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  f.set(0, 0, 0, 'cobble');
  f.detail(-0.2, 1, -0.2, 0.2, 7.0, 0.2, 'timber');
  f.detail(-0.3, 1, -0.3, 0.3, 1.35, 0.3, 'plank_dark');
  f.detail(-0.28, 5.9, -0.28, 0.28, 6.0, 0.28, 'iron');
  // cross arm with a brace on each side
  f.detail(-1.75, 6.55, -0.12, 1.75, 6.8, 0.12, 'timber');
  strut(f, -0.2, 5.7, 0, -1.0, 6.55, 0, 0.17, 'timber');
  strut(f, 0.2, 5.7, 0, 1.0, 6.55, 0, 0.17, 'timber');
  f.detail(-0.28, 7.0, -0.28, 0.28, 7.12, 0.28, 'iron');
  f.detail(-0.22, 7.12, -0.22, 0.22, 7.5, 0.22, 'brass');
  // cords and lanterns
  const bulbs = [];
  for (const u of [-1.55, 1.55]) {
    f.detail(u - 0.04, 6.0, -0.04, u + 0.04, 6.55, 0.04, 'iron');
    const [bx, bz] = f.pt(u, 0);
    kit.lantern(bx, 5.36, bz);
    bulbs.push([bx, 5.36, bz]);
  }
  // a swag of bunting between the pole and each bulb
  const flags = ['awning_teal', 'awning_saffron', 'awning_plum', 'cream'];
  for (const s of [-1, 1])
    for (let k = 0; k < 2; k++) f.bit(s * (0.55 + k * 0.5), 6.1 - k * 0.04, 0.12, 0.3, 0.38, 0.06, flags[(k + (s > 0 ? 2 : 0)) % 4], 1);
  kit.anchor('stringLightA', ...bulbs[0]);
  kit.anchor('stringLightB', ...bulbs[1]);
  kit.count('stringLightPoles');
  return bulbs;
}

// ---------------------------------------------------------------- hayTrough
// A raised trough 4 x 2 blocks on trestle legs, heaped with hay, hay on the ground and a pitchfork leaning on it.
// u -2.2..2.2, v -1..1.9, 2.4 blocks tall.
export function hayTrough(kit, at, opts = {}) {
  const [x, z] = pos(at);
  const f = frame(kit, x, z, opts.rot);
  for (const u of [-1.6, 1.6]) {
    f.detail(u - 0.15, 0, -0.85, u + 0.15, 0.8, -0.55, 'timber');
    f.detail(u - 0.15, 0, 0.55, u + 0.15, 0.8, 0.85, 'timber');
    f.detail(u - 0.15, 0.3, -0.85, u + 0.15, 0.45, 0.85, 'timber');
  }
  f.detail(-2, 0.8, -1, 2, 1.0, 1, 'plank_dark');
  f.detail(-2, 1.0, -1, 2, 1.8, -0.75, 'plank_dark');
  f.detail(-2, 1.0, 0.75, 2, 1.8, 1, 'plank_dark');
  f.detail(-2, 1.0, -0.75, -1.75, 1.8, 0.75, 'plank_dark');
  f.detail(1.75, 1.0, -0.75, 2, 1.8, 0.75, 'plank_dark');
  // iron straps round the trough
  for (const u of [-1.1, 1.1]) f.detail(u - 0.08, 1.0, 1.0, u + 0.08, 1.8, 1.04, 'iron');
  f.detail(-2.05, 1.8, -1.05, 2.05, 1.95, 1.05, 'plank_dark');
  // hay: packed fill, a heap, loose bits
  f.detail(-1.75, 1.0, -0.75, 1.75, 1.75, 0.75, 'wheat');
  f.detail(-1.55, 1.75, -0.65, 1.55, 2.1, 0.65, 'hay');
  f.detail(-1.0, 2.1, -0.45, 0.9, 2.35, 0.4, 'hay');
  for (let i = 0; i < 16; i++) {
    const u = -1.6 + (i % 8) * 0.45;
    const v = -0.5 + Math.floor(i / 8) * 0.8 + hash3(i, 3, 3) * 0.3;
    f.bit(u, 2.0, v, 0.5, 0.1, 0.09, 'hay', 1);
    f.bit(u + 0.1, 2.1, v + 0.12, 0.09, 0.25 + hash3(i, 5, 1) * 0.2, 0.09, 'hay', 1);
  }
  f.bit(1.1, 1.15, 1.08, 0.5, 0.12, 0.2, 'hay', 1);
  f.bit(-0.8, 1.2, 1.1, 0.5, 0.1, 0.18, 'hay', 1);
  // spilled hay on the ground
  f.detail(-1.6, 0, 1.2, -0.6, 0.12, 1.8, 'hay');
  f.detail(0.4, 0, 1.3, 1.5, 0.1, 1.9, 'hay');
  f.detail(-0.3, 0, 1.5, 0.2, 0.18, 1.8, 'hay');
  // pitchfork
  f.detail(2.45, 0, 1.0, 2.58, 3.2, 1.13, 'timber');
  f.detail(2.35, 3.2, 1.0, 2.68, 3.32, 1.13, 'iron');
  for (const u of [2.35, 2.5, 2.62]) f.detail(u, 3.32, 1.02, u + 0.06, 3.7, 1.1, 'iron');
  kit.count('hayTroughs');
}

// ---------------------------------------------------------------- picture layout
// All props in a tidy gallery, at least 3 blocks apart. Rows run north to south.
export function build(kit, at = { x: 0, z: 0 }) {
  const X = at.x;
  const Z = at.z;
  const put = (fn, dx, dz, opts) => fn(kit, { x: X + dx, z: Z + dz }, opts);
  // row 1: stalls and wares
  put(sackPile, -24, -20);
  put(cheeseStand, -14, -20);
  put(melonPyramid, -3, -20);
  put(breadRack, 6, -20);
  put(spiceTable, 17, -20);
  put(weighingTable, 27, -20);
  // row 2: seating, carts, crates
  put(signboard, -26, -8);
  put(outdoorTable, -16, -8);
  put(flowerCart, -3, -8);
  put(fruitCrates, 9, -8, { fruit: 'ramp_red' });
  put(fruitCrates, 18, -8, { fruit: 'pumpkin', count: 2 });
  put(fruitCrates, 27, -8, { fruit: 'ramp_green' });
  // row 3: beds, strips, poles, trough
  put(berryBed, -22, 4);
  put(flowerStrip, -8, 4);
  put(flowerStrip, 4, 4, { pennant: true });
  put(stringLightPole, 13, 4);
  put(stringLightPole, 21, 4);
  put(hayTrough, 30, 4);
  // row 4: the crane at the rim, and the lone parasol stall that stands on its islet
  put(parasolStall, -14, 20);
  put(rimCrane, 16, 20);
}
