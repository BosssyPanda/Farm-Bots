// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/props_harbor.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// Harbor Warehouse (island 3): the NEW harbour props. Blocks are 0.5 m; +z is SOUTH, +x EAST; y = 0 is the first course
// above the deck (the deck surface is the top of y = -1). Every function is (kit, at, opts = {}) and `at` is the block the
// footprint is centred on: a w x d footprint covers cells at.x - floor(w/2) .. at.x + w - 1 - floor(w/2), same in z.
// Sizes below are MEASURED (previews/harbor/measure-props.mjs) as the bounding box of blocks + details; "relative" = minus at.
//
// ALREADY IN HOME FARM, NOT REBUILT (the island plan reuses them): blocky/buildings/props.js: barrel (the 10 barrels), crate,
// cart (the handcart), woodpile, hayBale, hayStack, trough, signpost, laundryLine, toolRack, beehive, scarecrow, pumpkin,
// flowerRow/flowerPatch, grassTufts, steppingStones, rock; smalls.js: well, lampPost (timber post), fenceRun, coop;
// trees.js: oak, blossom, roundTree, sapling, bush.
//
// PROP            footprint (x w, z d)  height   anchors (relative to at; absolute = at + value)
// bollard         2 x 2                 3        bollardHead (0, 3, 0)            opts.rope (default true)
// buoy            2 x 2                 3        buoyLamp (0, 2.8, 0)             opts.lit, opts.y (waterline), opts.parts
// lobsterPot      3 x 2                 2        none
// anchorProp      5 x 3                 2        none
// ropeCoil        3 x 3                 1        none
// harborLamp      1 x 1 base (the cross-arm makes it 2 wide in x: x -0.5..1.5 relative; cage 1 x 1 in z)   7
//                                                lampLantern (+0.5, 5.6, +0.5), perch (+0.5, 7.0, +0.5)   opts.lit (default true)
// mooringPost     2 x 2                 4        perch (0, 4.0, 0)                opts.rope (default true)
// seaBarrel       2 x 2                 3        none
// windPine        <= 7 x 7 (measured 7 x 7 on all four lean cases)   opts.height 10..16 (height is exact)
//                 BASE TRUNK STANDS ON at; with lean > 0 the box is NOT centred: it is shifted toward leanDir by about lean/2
//                 (e.g. S lean 3: x -3..4, z -1..6 relative). The crown streams toward leanDir. anchor crown = trunk top
//                 (tx + 0.5, height - 1, tz + 0.5) absolute, returned plan also has .top, .w, .d, .h.
// cloverStrip     16 x 4 cells (x -8..8, z -2..2 relative), height 0.85 (flower heads)   anchor cloverCentre (0, 0, 0)
//                 opts.ground (lays 'dirt' at y -1 under the bed), opts.leaves === false (kerb only, for planting crops)
// buoyLamp        2 x 2                 10 DOWN  y -10..0 relative to opts.top (default 0 = the underside)
//                 anchor lampCentre (0, top - 9, 0); rope ends in a crane_orange cap (7.55 blocks of rope + 0.45 cap = the 8-block drop
//                 to the 2 x 2 x 2 egg_yolk emissive ball); kit.light level 14 on the ball. opts.top = y of the hook point.
// CLOVER_BED(at)  returns the 64 absolute cells [{x, z}] of the bed (x at.x-8 .. at.x+7, z at.z-2 .. at.z+1).
// build           the gallery (pier_stone floor, two rows plus the clover strip and a beam with two buoy lamps).
//
// MOVABLE PARTS: one. buoyModel(opts) returns { height: 1.5, parts: { buoy: { pivot: [0, 0, 0], boxes } } } in METRES, origin =
// the centre of the 2 x 2 footprint at the waterline (the scene bobs it 0.15 m at 0.3 Hz about that pivot); +z is the ring side;
// boxes on a 0.05 m lattice; opts.lit puts the lamp box in 'lantern' with the emissive flag. buoy() draws the same boxes as
// rest-pose details; the plan calls buoy(kit, at, { parts: false }) so nothing is drawn twice. Everything else is baked.
//
// COLOURS: only PALETTE names; none substituted. Note kit.detail draws the FIRST shade of two-shade colours.
// FREE DETAILS are all cut into pieces of at most 1.2 blocks (wrap()), so the picture tool cannot sort them under blocks.
// SIGHT LINES (game camera about 50 degrees down, from the south): the lobster pot has a mouth on each end and a framed mouth on
// the SOUTH face (0.4 x 0.3 blocks, 0.2 x 0.15 m), nothing sits behind a screen; the clover leaves in the south row stand
// 0.24..0.4 tall behind a 0.6 kerb only 0.4 away, and 0.84 x 0.6 = 0.5 > 0.4, so the south row is partly hidden by the kerb by design
// (flowers 0.85 tall are not). The buoy lamps hang 10 blocks under the island and show only past the underside's edge.

import { PALETTE } from '../../../grid.mjs';

// ================================================================ helpers
// The preview and the game sort boxes by their near corner, so a long thin box can be painted under a block that
// stands behind it. Long details are cut into pieces of at most about one block along their longest side.
function wrap(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const ex = Math.abs(x1 - x0);
    const ey = Math.abs(y1 - y0);
    const ez = Math.abs(z1 - z0);
    const m = Math.max(ex, ey, ez);
    if (m <= 1.2) return rawKit.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = m === ex ? 0 : m === ey ? 1 : 2;
    const n = Math.ceil(m - 1e-9);
    for (let i = 0; i < n; i++) {
      const a = lo.slice();
      const b = hi.slice();
      a[axis] = lo[axis] + (m * i) / n;
      b[axis] = lo[axis] + (m * (i + 1)) / n;
      rawKit.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
    }
  };
  return kit;
}

// Cell range of a w x d footprint centred on at, and its centre in absolute block-edge coordinates.
function frame(at, w, d) {
  const x0 = at.x - Math.floor(w / 2);
  const z0 = at.z - Math.floor(d / 2);
  return { x0, z0, cx: x0 + w / 2, cz: z0 + d / 2 };
}

// A box list entry: [x0, y0, z0, x1, y1, z1, colour, emissive?]
const boxOf = (x0, y0, z0, x1, y1, z1, colour, emi) => [x0, y0, z0, x1, y1, z1, colour, emi ? 1 : 0];

function checkColours(boxes) {
  for (const b of boxes) if (!PALETTE[b[6]]) throw new Error(`unknown colour "${b[6]}"`);
}

// A rounded (octagon-like) slab as non-overlapping boxes, centred on (cx, cz).
function octBoxes(cx, cz, y0, y1, r, colour, emi) {
  const a = Math.round(r * 5) / 10; // arm half-width
  const s = Math.round(r * 8.5) / 10; // corner square reach
  const out = [];
  out.push(boxOf(cx - r, y0, cz - a, cx + r, y1, cz + a, colour, emi));
  if (r - a > 0.05) {
    out.push(boxOf(cx - a, y0, cz - r, cx + a, y1, cz - a, colour, emi));
    out.push(boxOf(cx - a, y0, cz + a, cx + a, y1, cz + r, colour, emi));
  }
  if (s - a > 0.05) {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) out.push(boxOf(cx + (sx > 0 ? a : -s), y0, cz + (sz > 0 ? a : -s), cx + (sx > 0 ? s : -a), y1, cz + (sz > 0 ? s : -a), colour, emi));
  }
  return out;
}

// A flat ring or disc (rIn 0 = disc) as row runs on a 0.25 lattice; keep(x, z) can cut it to an arc.
function discBoxes(cx, cz, y0, y1, rIn, rOut, colour, keep) {
  const st = 0.25;
  const out = [];
  for (let zr = cz - rOut; zr < cz + rOut - 1e-9; zr += st) {
    let run = null;
    for (let xr = cx - rOut; xr < cx + rOut + 1e-9; xr += st) {
      const d = Math.hypot(xr + st / 2 - cx, zr + st / 2 - cz);
      const ok = d <= rOut && d >= rIn && (!keep || keep(xr + st / 2, zr + st / 2));
      if (ok) {
        if (!run) run = xr;
      } else if (run !== null) {
        out.push(boxOf(run, y0, zr, xr, y1, zr + st, colour));
        run = null;
      }
    }
    if (run !== null) out.push(boxOf(run, y0, zr, cx + rOut, y1, zr + st, colour));
  }
  return out;
}

function draw(kit, boxes, dx = 0, dy = 0, dz = 0, k = 1) {
  checkColours(boxes);
  for (const [x0, y0, z0, x1, y1, z1, c, e] of boxes) kit.detail(dx + x0 * k, dy + y0 * k, dz + z0 * k, dx + x1 * k, dy + y1 * k, dz + z1 * k, c, e ? { emissive: 1 } : {});
}

function hash(a, b, c = 0) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ================================================================ bollard 2 x 2 x 3
export function bollard(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { x0, z0, cx, cz } = frame(at, 2, 2);
  const boxes = [];
  boxes.push(boxOf(x0, 0, z0, x0 + 2, 0.3, z0 + 2, 'iron'));
  for (const [bx, bz] of [[0.1, 0.1], [1.6, 0.1], [0.1, 1.6], [1.6, 1.6]]) boxes.push(boxOf(x0 + bx, 0.3, z0 + bz, x0 + bx + 0.3, 0.45, z0 + bz + 0.3, 'steel'));
  boxes.push(...octBoxes(cx, cz, 0.3, 0.8, 0.8, 'iron')); // flared foot
  boxes.push(...octBoxes(cx, cz, 0.8, 2.3, 0.6, 'iron')); // waist
  boxes.push(...octBoxes(cx, cz, 2.3, 2.7, 0.95, 'iron')); // lip
  boxes.push(...octBoxes(cx, cz, 2.7, 3.0, 0.7, 'steel')); // domed top
  draw(kit, boxes);
  if (opts.rope !== false) {
    // two turns round the neck and a tail lying across the plate
    draw(kit, [
      ...octBoxes(cx, cz, 1.3, 1.6, 0.76, 'rope'),
      ...octBoxes(cx, cz, 1.6, 1.9, 0.7, 'rope'),
      ...octBoxes(cx, cz, 1.9, 2.2, 0.76, 'rope'),
      boxOf(cx + 0.4, 0.8, cz + 0.0, cx + 0.7, 1.3, cz + 0.3, 'rope'),
      boxOf(cx + 0.4, 0.8, cz + 0.3, cx + 0.7, 1.0, cz + 1.0, 'rope'),
    ]);
  }
  kit.anchor('bollardHead', cx, 3.0, cz);
  kit.count('bollards');
}

// ================================================================ buoy 2 x 2 x 3 (movable model + baked rest pose)
// Model origin: centre of the footprint at the waterline (y 0 = bottom of the buoy). Metres. One part, pivot at the origin.
function buoyBoxesBlocks(lit) {
  const b = [];
  b.push(...octBoxes(0, 0, 0, 0.3, 0.7, 'crane_orange'));
  b.push(...octBoxes(0, 0, 0.3, 0.9, 0.9, 'crane_orange'));
  b.push(...octBoxes(0, 0, 0.9, 1.5, 1.0, 'white'));
  b.push(...octBoxes(0, 0, 1.5, 2.0, 0.9, 'crane_orange'));
  b.push(...octBoxes(0, 0, 2.0, 2.2, 0.6, 'white'));
  // iron ring on the south face of the belly
  b.push(boxOf(-0.3, 0.35, 0.9, 0.3, 0.45, 1.0, 'iron'));
  b.push(boxOf(-0.3, 0.75, 0.9, 0.3, 0.85, 1.0, 'iron'));
  b.push(boxOf(-0.3, 0.45, 0.9, -0.2, 0.75, 1.0, 'iron'));
  b.push(boxOf(0.2, 0.45, 0.9, 0.3, 0.75, 1.0, 'iron'));
  // mast and the tiny lamp
  b.push(boxOf(-0.1, 2.2, -0.1, 0.1, 2.6, 0.1, 'iron'));
  b.push(boxOf(-0.3, 2.6, -0.3, 0.3, 3.0, 0.3, lit ? 'lantern' : 'metal', lit));
  return b;
}
export function buoyModel(opts = {}) {
  const boxes = buoyBoxesBlocks(!!opts.lit).map(([x0, y0, z0, x1, y1, z1, c, e]) => {
    const m = (v) => Math.round(v * 50) / 100; // blocks to metres
    const out = [m(x0), m(y0), m(z0), m(x1), m(y1), m(z1), c];
    if (e) out.push(1);
    return out;
  });
  return { height: 1.5, parts: { buoy: { pivot: [0, 0, 0], boxes } } };
}
export function buoy(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { cx, cz } = frame(at, 2, 2);
  const y = opts.y || 0;
  if (opts.parts !== false) draw(kit, buoyBoxesBlocks(!!opts.lit), cx, y, cz);
  if (opts.lit) kit.light(cx, y + 2.8, cz, 12);
  kit.anchor('buoyLamp', cx, y + 2.8, cz);
  kit.count('buoys');
}

// ================================================================ lobster pot 3 x 2 x 2
export function lobsterPot(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, cz } = frame(at, 3, 2);
  const rows = [
    [0, 0.35, 0.9, 'rope'],
    [0.35, 0.75, 0.85, 'plank'],
    [0.75, 1.1, 0.7, 'rope'],
    [1.1, 1.4, 0.5, 'plank'],
    [1.4, 1.65, 0.28, 'rope'],
  ];
  const b = [];
  for (const [xa, xb] of [[0.2, 0.9], [1.1, 1.8], [2.0, 2.8]]) for (const [ya, yb, hw, c] of rows) b.push(boxOf(x0 + xa, ya, cz - hw, x0 + xb, yb, cz + hw, c));
  for (const [xa, xb] of [[0.9, 1.1], [1.8, 2.0]]) for (const [ya, yb, hw] of rows) b.push(boxOf(x0 + xa, ya, cz - hw - 0.1, x0 + xb, yb, cz + hw + 0.1, 'plank_dark'));
  // end frames with a dark funnel mouth
  for (const [xa, xb] of [[0, 0.2], [2.8, 3.0]]) {
    for (const [ya, yb, hw] of rows) {
      const hw2 = hw + 0.1;
      if (ya >= 0.35 && yb <= 1.1) {
        b.push(boxOf(x0 + xa, ya, cz - hw2, x0 + xb, yb, cz - 0.4, 'plank_dark'));
        b.push(boxOf(x0 + xa, ya, cz + 0.4, x0 + xb, yb, cz + hw2, 'plank_dark'));
        b.push(boxOf(x0 + xa, ya, cz - 0.4, x0 + xb, yb, cz + 0.4, 'ink'));
      } else b.push(boxOf(x0 + xa, ya, cz - hw2, x0 + xb, yb, cz + hw2, 'plank_dark'));
    }
  }
  // a side entrance on the south face (the camera sees it): frame and dark mouth
  b.push(boxOf(x0 + 1.15, 0.3, cz + 0.85, x0 + 1.75, 0.8, cz + 0.92, 'plank_dark'));
  b.push(boxOf(x0 + 1.25, 0.4, cz + 0.92, x0 + 1.65, 0.7, cz + 0.97, 'ink'));
  // float (red, white tip) on a short line
  b.push(boxOf(x0 + 2.0, 1.65, cz - 0.25, x0 + 2.6, 1.9, cz + 0.25, 'ramp_red'));
  b.push(boxOf(x0 + 2.0, 1.9, cz - 0.25, x0 + 2.6, 2.0, cz + 0.25, 'white'));
  b.push(boxOf(x0 + 1.0, 1.65, cz - 0.05, x0 + 2.0, 1.75, cz + 0.05, 'rope'));
  draw(kit, b);
  kit.count('lobster pots');
}

// ================================================================ anchor 5 x 3 x 2
export function anchorProp(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = frame(at, 5, 3);
  const zc = z0 + 1.5;
  const ax = x0 + 3.5; // centre of the crescent (outer radius 1.5 reaches x0 + 5)
  const b = [];
  b.push(boxOf(x0 + 0.5, 0, zc - 0.3, x0 + 4.4, 0.6, zc + 0.3, 'iron')); // shank
  b.push(...discBoxes(ax, zc, 0, 0.6, 0.9, 1.5, 'iron', (x) => x >= ax - 0.1)); // crescent of the arms
  for (const s of [-1, 1]) {
    const za = s > 0 ? zc + 0.8 : zc - 1.5;
    b.push(boxOf(ax - 0.9, 0, za, ax + 0.15, 0.6, za + 0.7, 'steel')); // flukes
  }
  b.push(boxOf(x0 + 1.2, 0.6, z0 + 0.25, x0 + 1.8, 1.1, z0 + 2.75, 'timber')); // wooden stock
  b.push(boxOf(x0 + 1.1, 0.6, z0, x0 + 1.9, 1.2, z0 + 0.25, 'iron'));
  b.push(boxOf(x0 + 1.1, 0.6, z0 + 2.75, x0 + 1.9, 1.2, z0 + 3.0, 'iron'));
  // ring, standing at the head of the shank
  b.push(boxOf(x0, 0.6, zc - 0.2, x0 + 0.2, 2.0, zc + 0.2, 'iron'));
  b.push(boxOf(x0 + 0.9, 0.6, zc - 0.2, x0 + 1.1, 2.0, zc + 0.2, 'iron'));
  b.push(boxOf(x0 + 0.2, 1.8, zc - 0.2, x0 + 0.9, 2.0, zc + 0.2, 'iron'));
  // rope: knot on the ring, down the inside, then across the deck
  b.push(boxOf(x0 + 0.25, 1.45, zc - 0.3, x0 + 0.85, 1.85, zc + 0.3, 'rope'));
  b.push(boxOf(x0 + 0.4, 0.6, zc - 0.12, x0 + 0.7, 1.45, zc + 0.12, 'rope'));
  b.push(boxOf(x0 + 0.35, 0, zc + 0.3, x0 + 0.65, 0.25, z0 + 3.0, 'rope'));
  b.push(boxOf(x0 + 0.65, 0, z0 + 2.75, x0 + 2.0, 0.25, z0 + 3.0, 'rope'));
  draw(kit, b);
  kit.count('anchors');
}

// ================================================================ rope coil 3 x 3 x 1
export function ropeCoil(rawKit, at) {
  const kit = wrap(rawKit);
  const { cx, cz } = frame(at, 3, 3);
  const b = [];
  b.push(...discBoxes(cx, cz, 0, 0.2, 0, 1.5, 'timber'));
  b.push(...discBoxes(cx, cz, 0.2, 0.7, 1.05, 1.5, 'rope'));
  b.push(...discBoxes(cx, cz, 0.2, 0.8, 0.55, 0.95, 'rope'));
  b.push(...discBoxes(cx, cz, 0.2, 0.4, 0, 0.45, 'plank_dark'));
  b.push(...discBoxes(cx, cz, 0.7, 1.0, 0.85, 1.3, 'rope')); // a top lap
  b.push(boxOf(cx + 0.25, 0.8, cz + 0.7, cx + 0.75, 1.0, cz + 0.95, 'rope')); // end of the lap crossing the inner ring
  b.push(boxOf(cx - 0.5, 0.2, cz + 1.05, cx + 0.5, 0.4, cz + 1.45, 'rope')); // loose end
  b.push(boxOf(cx + 0.5, 0.2, cz + 1.2, cx + 0.8, 0.35, cz + 1.5, 'rope'));
  draw(kit, b);
  kit.count('rope coils');
}

// ================================================================ harbour lamp post 1 x 1 base, 7 tall
export function harborLamp(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { x0, z0, cx, cz } = frame(at, 1, 1);
  const lit = opts.lit !== false;
  kit.set(x0, 0, z0, 'pier_stone');
  const b = [];
  b.push(...octBoxes(cx, cz, 1.0, 1.5, 0.45, 'pier_stone'));
  b.push(...octBoxes(cx, cz, 1.5, 1.9, 0.3, 'brass'));
  b.push(boxOf(cx - 0.15, 1.9, cz - 0.15, cx + 0.15, 5.0, cz + 0.15, 'iron'));
  b.push(...octBoxes(cx, cz, 4.4, 4.7, 0.28, 'brass'));
  // cross-arm with braces and a ring at each end for bunting
  b.push(boxOf(cx - 1.0, 3.9, cz - 0.1, cx - 0.15, 4.1, cz + 0.1, 'iron'));
  b.push(boxOf(cx + 0.15, 3.9, cz - 0.1, cx + 1.0, 4.1, cz + 0.1, 'iron'));
  b.push(boxOf(cx + 0.15, 3.6, cz - 0.1, cx + 0.4, 3.9, cz + 0.1, 'iron'));
  b.push(boxOf(cx - 0.4, 3.6, cz - 0.1, cx - 0.15, 3.9, cz + 0.1, 'iron'));
  for (const xa of [cx + 0.7, cx - 1.0]) {
    b.push(boxOf(xa, 3.4, cz - 0.05, xa + 0.3, 3.5, cz + 0.05, 'brass'));
    b.push(boxOf(xa, 3.5, cz - 0.05, xa + 0.1, 3.9, cz + 0.05, 'brass'));
    b.push(boxOf(xa + 0.2, 3.5, cz - 0.05, xa + 0.3, 3.9, cz + 0.05, 'brass'));
  }
  // lantern cage: base plate, four corner posts, cap, roof, finial, gull plate
  b.push(boxOf(cx - 0.5, 5.0, cz - 0.5, cx + 0.5, 5.15, cz + 0.5, 'iron'));
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) b.push(boxOf(cx + (sx > 0 ? 0.4 : -0.5), 5.15, cz + (sz > 0 ? 0.4 : -0.5), cx + (sx > 0 ? 0.5 : -0.4), 6.05, cz + (sz > 0 ? 0.5 : -0.4), 'iron'));
  b.push(boxOf(cx - 0.5, 6.05, cz - 0.5, cx + 0.5, 6.25, cz + 0.5, 'iron'));
  b.push(boxOf(cx - 0.4, 6.25, cz - 0.4, cx + 0.4, 6.5, cz + 0.4, 'iron'));
  b.push(boxOf(cx - 0.15, 6.5, cz - 0.15, cx + 0.15, 6.75, cz + 0.15, 'brass'));
  b.push(boxOf(cx - 0.35, 6.75, cz - 0.35, cx + 0.35, 7.0, cz + 0.35, 'metal'));
  draw(kit, b);
  if (lit) kit.lantern(cx, 5.6, cz);
  else kit.detail(cx - 0.4, 5.15, cz - 0.4, cx + 0.4, 6.05, cz + 0.4, 'cream');
  kit.anchor('lampLantern', cx, 5.6, cz);
  kit.anchor('perch', cx, 7.0, cz);
  kit.count('harbor lamps');
}

// ================================================================ mooring post 2 x 2 x 4
export function mooringPost(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { cx, cz } = frame(at, 2, 2);
  const b = [];
  b.push(...octBoxes(cx, cz, 0, 0.5, 1.0, 'wet_plank'));
  b.push(...octBoxes(cx, cz, 0.5, 1.5, 0.8, 'wet_plank'));
  b.push(...octBoxes(cx, cz, 1.5, 3.5, 0.8, 'log'));
  b.push(...octBoxes(cx, cz, 1.0, 1.15, 0.9, 'iron')); // low strap
  if (opts.rope !== false) {
    b.push(...octBoxes(cx, cz, 2.0, 2.3, 0.92, 'rope'));
    b.push(...octBoxes(cx, cz, 2.3, 2.6, 0.88, 'rope'));
    b.push(boxOf(cx + 0.7, 0.5, cz - 0.1, cx + 0.95, 2.0, cz + 0.1, 'rope')); // tail hanging down
  }
  b.push(...octBoxes(cx, cz, 3.5, 3.8, 0.95, 'iron')); // cap band
  b.push(boxOf(cx - 0.5, 3.8, cz - 0.5, cx + 0.5, 4.0, cz + 0.5, 'steel')); // flat top, 1 x 1
  draw(kit, b);
  kit.anchor('perch', cx, 4.0, cz);
  kit.count('mooring posts');
}

// ================================================================ sea barrel 2 x 2 x 3
export function seaBarrel(rawKit, at) {
  const kit = wrap(rawKit);
  const { cx, cz } = frame(at, 2, 2);
  const layers = [
    [0, 0.3, 0.8, 'timber'],
    [0.3, 0.45, 1.0, 'steel'],
    [0.45, 1.1, 0.95, 'timber'],
    [1.1, 1.9, 1.0, 'crane_orange'],
    [1.9, 2.55, 0.95, 'timber'],
    [2.55, 2.7, 1.0, 'steel'],
    [2.7, 2.9, 0.8, 'timber'],
    [2.9, 3.0, 0.7, 'plank_dark'],
  ];
  const b = [];
  for (const [ya, yb, r, c] of layers) b.push(...octBoxes(cx, cz, ya, yb, r, c));
  draw(kit, b);
  kit.count('sea barrels');
}

// ================================================================ wind-swept pine, box at most 7 x 7
const DIRS = { S: [0, 1], E: [1, 0], W: [-1, 0], N: [0, -1] };
function planPine(at, H, dir, lean, R, seed) {
  const [dx, dz] = DIRS[dir];
  const cells = new Map();
  const put = (x, y, z, c, over) => {
    const k = `${x},${y},${z}`;
    if (over || !cells.has(k)) cells.set(k, c);
  };
  const tx = (y) => at.x + Math.round(dx * lean * Math.pow(y / (H - 1), 1.7));
  const tz = (y) => at.z + Math.round(dz * lean * Math.pow(y / (H - 1), 1.7));
  for (let y = 0; y < H - 1; y++) put(tx(y), y, tz(y), 'log', true);
  const px = dz ? 1 : 0;
  const pz = dx ? 1 : 0;
  put(at.x + px, 0, at.z + pz, 'log', true);
  put(at.x - px, 0, at.z - pz, 'log', true);
  put(at.x - dx, 0, at.z - dz, 'log', true);
  const yb = Math.max(3, Math.round(H * 0.3));
  put(tx(yb) + px, yb, tz(yb) + pz, 'log', true); // stub on the flank
  put(tx(yb + 2) - px, yb + 2, tz(yb + 2) - pz, 'log', true);
  const first = Math.round(H * 0.4);
  const last = H - 1;
  const nT = Math.max(2, Math.min(5, Math.floor((last - first) / 3) + 1));
  for (let k = 0; k < nT; k++) {
    const cy = Math.round(first + ((last - first) * k) / (nT - 1));
    const rk = R * (1 - 0.24 * k);
    const ex = tx(cy) + 0.5 + dx * 0.22 * rk;
    const ez = tz(cy) + 0.5 + dz * 0.22 * rk;
    const rl = rk * 0.95;
    const rp = rk * 1.05;
    const rx = dx ? rl : rp;
    const rz = dz ? rl : rp;
    for (const [row, f] of [[cy, 1.0], [cy - 1, 0.76]]) {
      const ax = rx * f;
      const az = rz * f;
      for (let z = Math.floor(ez - az); z <= Math.ceil(ez + az); z++)
        for (let x = Math.floor(ex - ax); x <= Math.ceil(ex + ax); x++) {
          const q = ((x + 0.5 - ex) / ax) ** 2 + ((z + 0.5 - ez) / az) ** 2;
          if (q < 1 && row >= 0 && row < H) put(x, row, z, 'leaf_dark', false);
        }
    }
  }
  for (const [k, c] of [...cells]) {
    if (c !== 'leaf_dark') continue;
    const [x, y, z] = k.split(',').map(Number);
    if (!cells.has(`${x},${y + 1},${z}`)) cells.set(k, hash(x, z, seed) < 0.78 ? 'leaf' : 'leaf_dark');
  }
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  let yMax = 0;
  for (const k of cells.keys()) {
    const [x, y, z] = k.split(',').map(Number);
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
    yMax = Math.max(yMax, y + 1);
  }
  return { cells, w: x1 - x0 + 1, d: z1 - z0 + 1, x0, x1, z0, z1, h: yMax, top: [tx(H - 1) + 0.5, H, tz(H - 1) + 0.5] };
}
export function windPine(kit, at, opts = {}) {
  const H = Math.max(10, Math.min(16, Math.round(opts.height ?? 13)));
  const dir = DIRS[opts.leanDir] ? opts.leanDir : 'S';
  const lean = Math.max(0, Math.min(3, Math.round(opts.lean ?? 2)));
  const seed = opts.seed ?? 3;
  let R = 3.6;
  let plan = planPine(at, H, dir, lean, R, seed);
  while ((plan.w > 7 || plan.d > 7) && R > 1.2) {
    R -= 0.1;
    plan = planPine(at, H, dir, lean, R, seed);
  }
  for (const [k, c] of plan.cells) {
    const [x, y, z] = k.split(',').map(Number);
    kit.set(x, y, z, c);
  }
  kit.anchor('crown', plan.top[0], H - 1, plan.top[2]);
  kit.count('wind pines');
  return plan;
}

// ================================================================ clover border 16 x 4
// The bed: 16 x 4 cells, x from at.x - 8, z from at.z - 2 (absolute block coordinates). Returns [{ x, z }, ...].
export function CLOVER_BED(at = { x: 0, z: 0 }) {
  const out = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) out.push({ x: at.x - 8 + i, z: at.z - 2 + j });
  return out;
}
export function cloverStrip(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { x0, z0 } = frame(at, 16, 4);
  if (opts.ground) for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) kit.set(x0 + i, -1, z0 + j, 'dirt');
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 16; i++) {
      const h = hash(i, j, 5);
      for (let q = 0; q < (opts.leaves === false ? 0 : 4); q++) {
        const hq = hash(i * 4 + q, j, 9);
        const ox = q % 2 ? 0.7 : 0.3;
        const oz = j === 3 ? (q < 2 ? 0.2 : 0.5) : q < 2 ? 0.3 : 0.7;
        kit.bit(x0 + i + ox, 0, z0 + j + oz, 0.46, hq < 0.5 ? 0.24 : 0.4, 0.46, hq < 0.55 ? 'leaf_light' : 'leaf', 0.6);
      }
      if (h > 0.72 && opts.leaves !== false) kit.bit(x0 + i + 0.5, 0.4, z0 + j + (j === 3 ? 0.35 : 0.5), 0.36, 0.2, 0.36, 'leaf_light', 0.8); // a heaped patch
      if (h < 0.34 && opts.leaves !== false) {
        const fx = x0 + i + 0.25 + hash(i, j, 11) * 0.5;
        const fz = z0 + j + 0.25 + hash(i, j, 12) * 0.4;
        kit.bit(fx, 0.2, fz, 0.1, 0.4, 0.1, 'stem', 1);
        kit.bit(fx, 0.55, fz, 0.32, 0.3, 0.32, 'flower_cream', 1.4);
      }
    }
  kit.detail(x0, 0, z0 + 3.6, x0 + 16, 0.5, z0 + 4, 'pier_stone');
  kit.detail(x0, 0.5, z0 + 3.7, x0 + 16, 0.6, z0 + 4, 'pier_stone');
  kit.anchor('cloverCentre', x0 + 8, 0, z0 + 2);
  kit.count('clover borders');
}

// ================================================================ glowing buoy that hangs under the island
// at = the block-edge point where the rope leaves the underside; opts.top = y of that point (default 0).
export function buoyLamp(rawKit, at, opts = {}) {
  const kit = wrap(rawKit);
  const { cx, cz } = frame(at, 2, 2);
  const top = opts.top ?? 0;
  const b = [];
  b.push(boxOf(cx - 0.1, top - 7.55, cz - 0.1, cx + 0.1, top, cz + 0.1, 'rope'));
  b.push(boxOf(cx - 0.18, top - 1.2, cz - 0.18, cx + 0.18, top - 0.8, cz + 0.18, 'rope'));
  b.push(boxOf(cx - 0.18, top - 5.2, cz - 0.18, cx + 0.18, top - 4.8, cz + 0.18, 'rope'));
  b.push(...octBoxes(cx, cz, top - 8.0, top - 7.55, 0.6, 'crane_orange')); // cap
  b.push(...octBoxes(cx, cz, top - 10, top - 9.7, 0.6, 'egg_yolk', true)); // ball
  b.push(...octBoxes(cx, cz, top - 9.7, top - 8.3, 1.0, 'egg_yolk', true));
  b.push(...octBoxes(cx, cz, top - 8.3, top - 8.0, 0.6, 'egg_yolk', true));
  draw(kit, b);
  kit.light(cx, top - 9, cz, 14);
  kit.anchor('lampCentre', cx, top - 9, cz);
  kit.count('buoy lamps');
}

// ================================================================ gallery
export function build(kit, at, opts = {}) {
  const ax = at.x;
  const az = at.z;
  kit.fill(ax - 29, -1, az - 17, ax + 29, -1, az + 15, 'pier_stone');
  kit.fill(ax + 15, -1, az - 2, ax + 27, -1, az + 1, 'wet_plank');
  // front row
  bollard(kit, { x: ax - 20, z: az + 10 }, { rope: true });
  bollard(kit, { x: ax - 16, z: az + 10 }, { rope: false });
  buoy(kit, { x: ax - 11, z: az + 10 }, { lit: true, parts: opts.parts });
  buoy(kit, { x: ax - 7, z: az + 10 }, { lit: false, parts: opts.parts });
  lobsterPot(kit, { x: ax - 1, z: az + 10 });
  anchorProp(kit, { x: ax + 6, z: az + 10 });
  ropeCoil(kit, { x: ax + 12, z: az + 10 });
  seaBarrel(kit, { x: ax + 17, z: az + 10 });
  seaBarrel(kit, { x: ax + 21, z: az + 10 });
  // middle: clover strip on a grass patch
  cloverStrip(kit, { x: ax - 14, z: az + 1 }, { ground: true });
  // back row
  harborLamp(kit, { x: ax - 24, z: az - 12 });
  mooringPost(kit, { x: ax - 20, z: az - 12 }, { rope: true });
  mooringPost(kit, { x: ax - 15, z: az - 12 }, { rope: false });
  windPine(kit, { x: ax - 8, z: az - 12 }, { height: 16, leanDir: 'S', lean: 3, seed: 1 });
  windPine(kit, { x: ax + 1, z: az - 12 }, { height: 12, leanDir: 'E', lean: 2, seed: 2 });
  windPine(kit, { x: ax + 9, z: az - 12 }, { height: 10, leanDir: 'W', lean: 0, seed: 3 });
  harborLamp(kit, { x: ax + 15, z: az - 12 });
  // buoy lamps hanging from a beam on two posts
  kit.fill(ax + 17, 0, az - 1, ax + 17, 12, az, 'timber');
  kit.fill(ax + 25, 0, az - 1, ax + 25, 12, az, 'timber');
  kit.fill(ax + 16, 13, az - 1, ax + 26, 13, az, 'plank');
  buoyLamp(kit, { x: ax + 20, z: az }, { top: 13 });
  buoyLamp(kit, { x: ax + 23, z: az }, { top: 13 });
  kit.anchor('galleryCentre', ax, 0, az);
}
