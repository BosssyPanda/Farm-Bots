// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/buildings/towerBooks.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Archive Tower, option B: the tower of giant stacked books. Six cloth-bound books, each a different size, a different colour and
// turned a different way, stacked into a leaning column: coloured covers and brass-banded spines on one side, cream page edges
// with lit reading slits on the other three. A watch dial is set into the fifth spine, a reading lantern (amber glass in a
// brass frame) sits on the sixth book, and an open book stands on it as a tent roof, its page stacks showing at the gable ends.
//
// Footprint 14 x 14 blocks (7 x 7 m), height 32 blocks (16 m): measured by previews/archive/measureTowers.mjs (see the report).
// Rows (y), offsets from `at` (cell x = at.x + u; footprint u -7..6, so the centre is the line u = 0):
//   B1 y0-5    14 x 14   oxblood, spine N, door in the south pages          B4 y13-15  10 x 10   plum, spine W
//   B2 y6-8    12 x 12   green, spine S, brass-banded, title plate          B5 y16-19   9 x 10   patina, spine S, the watch dial
//   B3 y9-12   11 x 11   blue, spine E                                      B6 y20-22   8 x 8    ink blue, spine N
//   lantern y23-27 (thin brass base, lit glass y23-26, brass cap y27)       roof y28-31 open book tent, ridge along x
// Anchors (absolute blocks, include `at`; relative to `at` they are):
//   dialCentre (0, 18, +6.15)  centre of the watch dial, the hands pivot here
//   lantern    (0, 25.5, 0)    centre of the amber lamp
//   door       (0, 0.5, +7.5)  in front of the step
//   ribbon     (2, 5, +6.6)    where the bookmark ribbon is fixed, hangs down the base book
//   spire      (0, 32, 0)      ridge top; ridgeEndW (-3.5, 31, 0), ridgeEndE (3.5, 31, 0)
//   win_<n>    17 reading slits, window centres in order of the build
// Movable parts (data in TOWER_B_PARTS(), metres from the footprint centre on the ground, +z south):
//   minuteHand, hourHand   pivot (0, 9.0, 3.1), rotate about z
//   ribbon                 pivot (1.0, 2.5, 3.3), a saffron bookmark hanging in the 0.5 m gap between the base book's pages and its cover lip
//   lampGlow               pivot (0, 12.5, 0): a small flame-shaped core inside the lantern that can pulse in scale
// (the owl is in creatures.js; place it at the owlPerch anchor: owlPerch (-3.5, 20, +4.8) on the fifth book's front ledge, in front of the sixth, above the dial)
// build(kit, at, { parts: false }) leaves the parts out (the island plan draws them from the data); dial and door stay in the blocks.

import { D, drawParts } from '../landmarkParts.mjs';
import { OWL } from '../creatures.mjs';

export function clockParts() {
  return {
    minuteHand: { pivot: [0, 9.0, 3.1], boxes: [[-0.05, -0.15, 0, 0.05, 0.8, 0.05, 'ink']] },
    hourHand: { pivot: [0, 9.0, 3.1], boxes: [[-0.1, -0.1, 0.05, 0.1, 0.5, 0.1, 'iron'], [-0.1, -0.1, 0.1, 0.1, 0.1, 0.15, 'brass']] },
  };
}
export function ribbonParts() {
  return {
    ribbon: {
      pivot: [1.0, 2.5, 3.3],
      boxes: [
        [-0.15, -1.9, 0, 0.15, 0, 0.05, 'awning_saffron'],
        [-0.15, -2.0, 0, -0.05, -1.9, 0.05, 'awning_saffron'],
        [0.05, -2.0, 0, 0.15, -1.9, 0.05, 'awning_saffron'],
        [-0.15, -0.05, 0.05, 0.15, 0, 0.1, 'brass'],
      ],
    },
  };
}
export function lampParts() {
  return { lampGlow: { pivot: [0, 12.5, 0], boxes: [[-0.25, -0.35, -0.25, 0.25, 0.35, 0.25, 'glow_amber', 1]] } };
}
export const TOWER_B_PARTS = () => ({ ...clockParts(), ...ribbonParts(), ...lampParts() });

const BOOKS = [
  { y0: 0, T: 6, x0: -7, x1: 6, z0: -7, z1: 6, sp: 'N', cover: 'oxblood' },
  { y0: 6, T: 3, x0: -6, x1: 5, z0: -6, z1: 5, sp: 'S', cover: 'book_green' },
  { y0: 9, T: 4, x0: -6, x1: 4, z0: -5, z1: 5, sp: 'E', cover: 'book_blue' },
  { y0: 13, T: 3, x0: -5, x1: 4, z0: -5, z1: 4, sp: 'W', cover: 'awning_plum' },
  { y0: 16, T: 4, x0: -5, x1: 3, z0: -4, z1: 5, sp: 'S', cover: 'patina' },
  { y0: 20, T: 3, x0: -4, x1: 3, z0: -4, z1: 3, sp: 'N', cover: 'ink_blue' },
];

export function build(kit, at, opts = {}) {
  const ax = at.x;
  const az = at.z;
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const T = (x0, y0, z0, x1, y1, z1, c, o) => D(kit, ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  let winN = 0;

  BOOKS.forEach((b, i) => {
    const top = b.y0 + b.T - 1;
    F(b.x0, b.y0, b.z0, b.x1, b.y0, b.z1, b.cover); // back cover
    F(b.x0, top, b.z0, b.x1, top, b.z1, b.cover); // front cover
    F(b.x0 + 1, b.y0 + 1, b.z0 + 1, b.x1 - 1, top - 1, b.z1 - 1, 'parchment'); // the page block, set in one block on every side
    // the spine strip, full thickness
    if (b.sp === 'N') F(b.x0, b.y0, b.z0, b.x1, top, b.z0, b.cover);
    if (b.sp === 'S') F(b.x0, b.y0, b.z1, b.x1, top, b.z1, b.cover);
    if (b.sp === 'W') F(b.x0, b.y0, b.z0, b.x0, top, b.z1, b.cover);
    if (b.sp === 'E') F(b.x1, b.y0, b.z0, b.x1, top, b.z1, b.cover);
    // brass corner protectors where the cover's corner is not covered by the book above
    const up = BOOKS[i + 1] || { x0: -4, x1: 3, z0: -5, z1: 4 };
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) if (x < up.x0 || x > up.x1 || z < up.z0 || z > up.z1) S(x, top, z, 'brass');
    // spine dressing: two brass bands and a title plate
    const len = b.sp === 'N' || b.sp === 'S';
    const lo = len ? b.x0 : b.z0;
    const hi = len ? b.x1 : b.z1;
    const plane = b.sp === 'S' ? b.z1 + 1 : b.sp === 'N' ? b.z0 : b.sp === 'E' ? b.x1 + 1 : b.x0;
    const dir = b.sp === 'S' || b.sp === 'E' ? 1 : -1;
    const spineBox = (u0, u1, y0, y1, p0, p1, c, o) => {
      const a = plane + dir * p0;
      const e = plane + dir * p1;
      if (len) T(u0, y0, Math.min(a, e), u1, y1, Math.max(a, e), c, o);
      else T(Math.min(a, e), y0, u0, Math.max(a, e), y1, u1, c, o);
    };
    const mid = (lo + hi + 1) / 2;
    if (i === 0) {
      // the base book's spine sits on the footprint edge, so its dressing is flush blocks, never proud
      for (const x of [b.x0 + 1, b.x1 - 1]) for (let y = b.y0; y <= top; y++) S(x, y, b.z0, 'brass');
      for (let x = -2; x <= 1; x++) { S(x, 2, b.z0, 'parchment'); S(x, 3, b.z0, 'parchment'); }
      S(-1, 3, b.z0, 'ink_blue'); S(0, 3, b.z0, 'ink_blue'); S(-2, 2, b.z0, 'ink_blue'); S(1, 2, b.z0, 'ink_blue');
    } else {
      spineBox(lo + 1.4, lo + 1.9, b.y0, b.y0 + b.T, 0, 0.12, 'brass');
      spineBox(hi - 0.9, hi - 0.4, b.y0, b.y0 + b.T, 0, 0.12, 'brass');
      spineBox(mid - 2.5, mid - 0.5, b.y0 + 0.95 + (b.T > 3 ? 0.5 : 0), b.y0 + 1.95 + (b.T > 3 ? 0.5 : 0), 0, 0.1, 'parchment'); // the title plate
      spineBox(mid - 2.2, mid - 1.2, b.y0 + 1.3 + (b.T > 3 ? 0.5 : 0), b.y0 + 1.5 + (b.T > 3 ? 0.5 : 0), 0.1, 0.16, 'ink_blue');
      spineBox(mid - 1.0, mid - 0.7, b.y0 + 1.3 + (b.T > 3 ? 0.5 : 0), b.y0 + 1.5 + (b.T > 3 ? 0.5 : 0), 0.1, 0.16, 'ink_blue');
    }
    // lit reading slits in the page edges: 2 wide, over the whole page height (1 layer on thin books)
    const slit = (face, u) => {
      for (let y = b.y0 + 1; y <= top - 1; y++)
        for (let k = 0; k < 2; k++) {
          if (face === 'S') S(u + k, y, b.z1 - 1, 'window');
          else if (face === 'N') S(u + k, y, b.z0 + 1, 'window');
          else if (face === 'E') S(b.x1 - 1, y, u + k, 'window');
          else S(b.x0 + 1, y, u + k, 'window');
        }
      winN++;
      const [cx, cz] = face === 'S' ? [u + 1, b.z1] : face === 'N' ? [u + 1, b.z0 + 1] : face === 'E' ? [b.x1, u + 1] : [b.x0 + 1, u + 1];
      kit.anchor(`win_${winN}`, ax + cx, (b.y0 + 1 + top) / 2 + 0.5, az + cz);
    };
    const pageFaces = ['S', 'E', 'N', 'W'].filter((f) => f !== b.sp);
    for (const f of pageFaces) {
      const a = f === 'S' || f === 'N' ? [b.x0, b.x1] : [b.z0, b.z1];
      const centre = Math.floor((a[0] + a[1]) / 2);
      if (i === 0) {
        if (f === 'S') { slit('S', -6 - 0); slit('S', 4); } // the door sits between these
        else { slit(f, centre - 4); slit(f, centre + 3); }
      } else if (b.T >= 4 || f === 'S' || f === 'E') slit(f, centre - 1);
    }
  });
  kit.count('window', winN);

  // ------------------------------------------------------------ the door in the base book's south pages: 4 wide, 4 tall, 3 deep
  for (let x = -2; x <= 1; x++) {
    for (let y = 1; y <= 4; y++) for (let z = 3; z <= 5; z++) S(x, y, z, 'air');
    for (let y = 1; y <= 3; y++) S(x, y, 2, 'door');
    S(x, 4, 2, 'window'); // the fanlight
    for (let z = 3; z <= 5; z++) S(x, 0, z, 'plank');
    S(x, 0, 6, 'flagstone'); // the doorstep, in the cover's overhang
  }
  for (const x of [-3, 2]) for (let y = 1; y <= 4; y++) S(x, y, 5, 'plank_dark'); // frame posts, set in the pages
  for (let x = -3; x <= 2; x++) S(x, 5, 5, 'plank_dark'); // lintel under the front cover
  T(-0.06, 1, 1.8, 0.06, 4, 1.9, 'iron'); // the central joint
  T(-1.7, 1.6, 1.8, -0.2, 1.8, 1.9, 'iron'); // hinges
  T(0.2, 1.6, 1.8, 1.7, 1.8, 1.9, 'iron');
  T(-1.7, 3.0, 1.8, -0.2, 3.2, 1.9, 'iron');
  T(0.2, 3.0, 1.8, 1.7, 3.2, 1.9, 'iron');
  T(-0.5, 2.0, 1.8, -0.3, 2.3, 1.95, 'brass');
  T(0.3, 2.0, 1.8, 0.5, 2.3, 1.95, 'brass');
  T(-2.3, 4.95, 5.0, 2.3, 5.1, 5.15, 'brass'); // a brass nameplate under the cover

  // ------------------------------------------------------------ the watch dial in the fifth spine: y16-19, x -2..1, plane z = 6.0
  F(-2, 16, 5, 1, 19, 5, 'cream');
  for (const [x, y] of [[-2, 16], [1, 16], [-2, 19], [1, 19]]) S(x, y, 5, 'brass');
  T(-2, 19.88, 6.0, 2, 20, 6.14, 'brass');
  T(-2, 16, 6.0, 2, 16.12, 6.14, 'brass');
  T(-2, 16, 6.0, -1.88, 20, 6.14, 'brass');
  T(1.88, 16, 6.0, 2, 20, 6.14, 'brass');
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6;
    const s = h % 3 === 0 ? 0.16 : 0.1;
    T(Math.sin(a) * 1.5 - s, 18 + Math.cos(a) * 1.5 - s, 6.0, Math.sin(a) * 1.5 + s, 18 + Math.cos(a) * 1.5 + s, 6.2, 'ink');
  }
  T(-0.1, 17.9, 6.0, 0.1, 18.1, 6.25, 'brass');
  kit.light(ax, 18, az + 7, 11);
  kit.count('clock');

  // ------------------------------------------------------------ lamp posts on the ledges: lit lanterns on the base book's corners and on the third book's
  for (const [x, z] of [[-7, 6], [6, 6], [-7, -7], [6, -7]]) {
    T(x + 0.4, 6, z + 0.4, x + 0.6, 7, z + 0.6, 'iron');
    kit.lantern(ax + x + 0.5, 7.5, az + z + 0.5);
  }
  for (const [x, z] of [[-6, 5], [4, 5]]) { T(x + 0.4, 13, z + 0.4, x + 0.6, 13.8, z + 0.6, 'iron'); kit.lantern(ax + x + 0.5, 14.2, az + z + 0.5); }

  // little things on the base book's south ledge: two ink pots with quills, a pile of loose sheets
  for (const x of [-4, 3]) {
    T(x + 0.2, 6, 6.2, x + 0.8, 6.55, 6.8, 'ink_blue');
    T(x + 0.3, 6.55, 6.3, x + 0.7, 6.7, 6.7, 'brass');
    T(x + 0.45, 6.7, 6.45, x + 0.55, 7.9, 6.55, 'white'); // the quill
    T(x + 0.4, 6.7, 6.4, x + 0.6, 6.9, 6.6, 'ink');
  }
  T(-0.5, 6, 6.2, 0.5, 6.18, 6.8, 'paper'); T(-0.4, 6.18, 6.25, 0.55, 6.36, 6.75, 'cream'); T(-0.45, 6.36, 6.2, 0.45, 6.5, 6.8, 'paper');

  // ------------------------------------------------------------ the reading lantern y23-27
  F(-3, 23, -3, 2, 26, 2, 'window'); // four blocks of amber-lit glass
  for (const x of [-3, 2]) for (const z of [-3, 2]) for (let y = 23; y <= 26; y++) S(x, y, z, 'brass');
  T(-3.3, 23, -3.3, 3.3, 23.3, 3.3, 'brass'); // a slim brass base plate
  F(-4, 27, -4, 3, 27, 3, 'brass');
  for (const [x, z] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) S(x, 27, z, 'roof_slate_cap');
  for (let u = -2; u <= 1; u += 3) {
    T(u - 0.05, 24, 3.0, u + 0.05, 27, 3.12, 'brass'); T(u - 0.05, 24, -3.12, u + 0.05, 27, -3.0, 'brass');
    T(3.0, 24, u - 0.05, 3.12, 27, u + 0.05, 'brass'); T(-3.12, 24, u - 0.05, -3.0, 27, u + 0.05, 'brass');
  }
  T(-3, 25.45, 3.0, 3, 25.6, 3.12, 'brass'); T(-3, 25.45, -3.12, 3, 25.6, -3.0, 'brass');
  T(3.0, 25.45, -3, 3.12, 25.6, 3, 'brass'); T(-3.12, 25.45, -3, -3.0, 25.6, 3, 'brass');
  kit.light(ax, 25.5, az, 15);
  kit.light(ax, 25.5, az + 3, 15);
  kit.count('lantern_room');

  // ------------------------------------------------------------ the roof: an open book standing as a tent, ridge along x
  const layers = [[28, -5, 4], [29, -4, 3], [30, -3, 2], [31, -2, 1]];
  for (const [y, z0, z1] of layers) {
    F(-4, y, z0, 3, y, z1, 'ink_blue');
    for (let z = z0; z <= z1; z++) { S(-4, y, z, 'parchment'); S(3, y, z, 'parchment'); } // the page stacks at the gable ends
    S(-4, y, z0, 'ink_blue'); S(3, y, z0, 'ink_blue'); S(-4, y, z1, 'ink_blue'); S(3, y, z1, 'ink_blue'); // cover edge corners
  }
  F(-4, 31, -1, 3, 31, 0, 'brass'); // the spine along the ridge
  S(-4, 31, -1, 'brass'); S(-4, 31, 0, 'brass'); S(3, 31, -1, 'brass'); S(3, 31, 0, 'brass');
  // the bookmark ribbon over the south slope
  for (const [y, z] of [[28, 4], [29, 3], [30, 2], [31, 1]]) { S(0, y, z, 'oxblood'); S(1, y, z, 'oxblood'); }
  for (let z = -5; z <= 4; z++) for (const x of [-4, 3]) if (kit.get(ax + x, 28, az + z) === null) S(x, 28, z, 'ink_blue');
  // brass studs along the lower roof edges
  for (let x = -3; x <= 2; x += 2) { T(x + 0.4, 28.9, 4.95, x + 0.6, 29.15, 5.05, 'brass'); T(x + 0.4, 28.9, -5.05, x + 0.6, 29.15, -4.95, 'brass'); }
  // the points of the ridge: a brass ball at each end
  for (const x of [-4, 3]) { T(x + 0.15, 31.0, -0.4, x + 0.85, 31.9, 0.4, 'brass'); }
  kit.light(ax, 32, az, 12);
  kit.count('spire');

  // ------------------------------------------------------------ anchors
  kit.anchor('dialCentre', ax, 18, az + 6.15);
  kit.anchor('lantern', ax, 25.5, az);
  kit.anchor('door', ax, 0.5, az + 7.5);
  kit.anchor('ribbon', ax + 2, 5, az + 6.6);
  kit.anchor('spire', ax, 32, az);
  kit.anchor('ridgeEndW', ax - 3.5, 31, az);
  kit.anchor('ridgeEndE', ax + 3.5, 31, az);
  kit.anchor('owlPerch', ax - 3.5, 20, az + 4.8);

  if (opts.parts !== false) drawParts(kit, at, [{ parts: TOWER_B_PARTS() }, { parts: OWL.parts, x: -1.75, y: 10, z: 2.4, scale: 1.4 }]);
}
