// The farm's shapes as plain box lists (no three.js): 10 crops x 4 stages, and the 9 machines. Metres. A crop box is
// [cx, y0, cz, sx, sy, sz, colour, sway]: its centre x and z, its bottom y and its size, in a tile of 1 m (centre 0,0, ground y 0);
// `colour` is a hex number; `sway` 0..1.6 is how far the wind bends it (the bit material's weight at the box's top).
// Ripe is told apart from not ripe by size, a bright colour and an extra part (golden ears, a red berry, a big open flower).

const H = (hex) => hex;
const C = {
  stem: 0x4f8a3c, leaf: 0x5e9440, leafL: 0x86b85a, leafD: 0x3f7a2e, young: 0x9bcf63, seed: 0xb98a5a,
  wheatPale: 0xd9c46a, wheat: 0xf0b73a, wheatHot: 0xffc21f, corn: 0xffd23a, cornPale: 0xcfe06a, husk: 0x6fae45, silk: 0xf4e7b5,
  carrot: 0xff7a14, carrotPale: 0xd9b27a, pumpkin: 0xff8a14, pumpkinD: 0xd9660c, gourdGreen: 0x9ab84a,
  sunBrown: 0x5a3a20, petal: 0xffd21e, petalD: 0xffb000, sunBud: 0x7da845,
  berry: 0xe02a4a, berryD: 0x9a1e3a, bush: 0x3f7f3a, bushL: 0x5f9a4a, blossom: 0xf6efe2,
  flowerPink: 0xff5fa8, flowerRed: 0xff3a6e, flowerBud: 0xf7a6c8, flowerCore: 0xffd21e,
  melonD: 0x2d7a36, melonL: 0x7fcf62, melonSpot: 0xffe27a, melonPale: 0xb7d99a,
  clover: 0x3fc254, cloverD: 0x2ea845, cloverFlower: 0xffffff,
  gourd: 0xffc12a, gourdD: 0xe8921a, gourdKnob: 0x8fb83a,
  cream: 0xfaf4e6, ink: 0x2a2421,
};
const sprouts = (n, col, h) => {
  const out = []; const spots = [[0, 0], [-0.25, 0.2], [0.25, -0.2], [0.2, 0.25], [-0.22, -0.24]];
  for (let i = 0; i < n; i++) out.push([spots[i][0], 0, spots[i][1], 0.07, h, 0.07, col, 0.5]);
  return out;
};
const grid3 = (n) => { const s = [[0, 0], [-0.3, -0.3], [0.3, 0.3], [0.3, -0.3], [-0.3, 0.3], [0, -0.32], [0, 0.32], [-0.32, 0], [0.32, 0]]; return s.slice(0, n); };

function wheat(stage) {
  if (stage === 0) return sprouts(3, C.young, 0.14);
  const n = [0, 5, 7, 9][stage], h = [0, 0.36, 0.66, 0.98][stage];
  const out = [];
  grid3(n).forEach(([x, z], i) => {
    const hh = h * (0.9 + (i % 3) * 0.06);
    out.push([x, 0, z, 0.07, hh, 0.07, stage === 3 ? C.wheat : stage === 2 ? C.leafL : C.stem, 1]);
    if (stage >= 2) out.push([x, hh, z, stage === 3 ? 0.14 : 0.1, stage === 3 ? 0.3 : 0.16, stage === 3 ? 0.14 : 0.1, stage === 3 ? C.wheatHot : C.wheatPale, 1.3]);
  });
  return out;
}
function corn(stage) {
  if (stage === 0) return sprouts(2, C.young, 0.16);
  const h = [0, 0.55, 1.05, 1.5][stage]; const out = [];
  for (const [x, z] of [[-0.2, -0.2], [0.2, 0.2], [-0.2, 0.2], [0.2, -0.2]]) {
    out.push([x, 0, z, 0.1, h, 0.1, C.leaf, 1]);
    out.push([x, h * 0.45, z, 0.34, 0.05, 0.08, C.leafL, 1.2]); out.push([x, h * 0.7, z, 0.08, 0.05, 0.34, C.leaf, 1.2]);
    if (stage === 2) out.push([x + 0.09, h * 0.55, z, 0.12, 0.3, 0.12, C.cornPale, 1]);
    if (stage === 3) { out.push([x + 0.1, h * 0.5, z, 0.17, 0.44, 0.17, C.corn, 1]); out.push([x + 0.1, h * 0.5 - 0.02, z, 0.2, 0.18, 0.2, C.husk, 1]); out.push([x, h, z, 0.2, 0.14, 0.2, C.wheatHot, 1.4]); }
  }
  return out;
}
function carrot(stage) {
  if (stage === 0) return [[0, 0, 0, 0.3, 0.07, 0.3, C.carrotPale, 0], [0.1, 0, 0.1, 0.07, 0.1, 0.07, C.young, 0.5]];
  const h = [0, 0.18, 0.32, 0.46][stage]; const out = [];
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [0, 0], [-0.25, 0.25], [0.25, 0.25]]) {
    out.push([x, 0, z, 0.05, h, 0.05, C.leafD, 1]); out.push([x, h * 0.55, z, 0.22, 0.05, 0.05, C.leaf, 1.2]); out.push([x, h * 0.75, z, 0.05, 0.05, 0.22, C.leafL, 1.2]);
    if (stage === 2) out.push([x, 0, z, 0.1, 0.05, 0.1, C.carrotPale, 0]);
    if (stage === 3) out.push([x, 0, z, 0.17, 0.12, 0.17, C.carrot, 0]);
  }
  return out;
}
function pumpkin(stage) {
  if (stage === 0) return sprouts(1, C.young, 0.14);
  if (stage === 1) return [[0, 0, 0, 0.07, 0.2, 0.07, C.stem, 0.6], [0, 0.05, 0, 0.6, 0.05, 0.1, C.leaf, 0.3], [0, 0.05, 0, 0.1, 0.05, 0.5, C.leafL, 0.3]];
  if (stage === 2) return [[0, 0, 0, 0.46, 0.38, 0.46, C.gourdGreen, 0], [0, 0.38, 0, 0.07, 0.12, 0.07, C.stem, 0.4], [0.3, 0, 0.1, 0.3, 0.05, 0.2, C.leaf, 0.2]];
  return [[0, 0, 0, 0.84, 0.62, 0.8, C.pumpkin, 0], [0, 0.56, 0, 0.68, 0.12, 0.64, C.pumpkin, 0], [-0.2, 0.02, 0, 0.08, 0.58, 0.82, C.pumpkinD, 0], [0.2, 0.02, 0, 0.08, 0.58, 0.82, C.pumpkinD, 0], [0, 0.66, 0, 0.1, 0.2, 0.1, C.stem, 0.5], [0.34, 0, 0.3, 0.3, 0.05, 0.22, C.leaf, 0.2]];
}
function sunflower(stage) {
  if (stage === 0) return sprouts(1, C.young, 0.14);
  const h = [0, 0.55, 1.15, 1.75][stage]; const out = [[0, 0, 0, 0.09, h, 0.09, C.stem, 1.1]];
  out.push([-0.16, h * 0.35, 0, 0.3, 0.05, 0.08, C.leaf, 1.2]); if (stage >= 2) out.push([0, h * 0.58, 0.14, 0.08, 0.05, 0.3, C.leafL, 1.2]);
  if (stage === 2) out.push([0, h, 0, 0.22, 0.24, 0.2, C.sunBud, 1.4]);
  if (stage === 3) {
    out.push([0, h - 0.34, 0.05, 0.72, 0.72, 0.1, C.petal, 1.5]); out.push([0, h - 0.4, 0.04, 0.4, 0.86, 0.1, C.petal, 1.5]); out.push([0, h - 0.34, 0.07, 0.86, 0.4, 0.1, C.petalD, 1.5]);
    out.push([0, h - 0.24, 0.1, 0.42, 0.42, 0.1, C.sunBrown, 1.5]);
  }
  return out;
}
function berry(stage, n) {
  if (stage === 0) return sprouts(1, C.young, 0.14);
  const s = [0, 0.5, 0.72, 0.85][stage]; const out = [[0, 0, 0, s, s * 0.7, s, C.bush, 0.4], [0, s * 0.5, 0, s * 0.8, s * 0.35, s * 0.8, C.bushL, 0.8]];
  if (stage === 2) for (const [x, z] of [[-0.2, 0.15], [0.2, -0.1], [0.05, 0.28]]) out.push([x, s * 0.7, z, 0.1, 0.1, 0.1, C.blossom, 1]);
  if (stage === 3) for (const [x, y] of [[-0.3, 0.28], [0, 0.4], [0.3, 0.26], [-0.15, 0.55], [0.18, 0.58], [-0.33, 0.5], [0.34, 0.5]]) { out.push([x, y, s / 2 + 0.03, 0.15, 0.15, 0.1, C.berry, 0.6]); out.push([x + 0.02, y + 0.1, s / 2 + 0.03, 0.05, 0.05, 0.1, C.cream, 0.6]); }
  return out;
}
function petal(stage, n) {
  const h = 0.25 + 0.075 * (n ?? 5);
  if (stage === 0) return sprouts(1, C.young, 0.14);
  const sh = [0, h * 0.5, h * 0.85, h][stage]; const out = [[0, 0, 0, 0.07, sh, 0.07, C.stem, 1.2], [0.1, sh * 0.35, 0, 0.2, 0.05, 0.06, C.leaf, 1.2]];
  if (stage === 2) out.push([0, sh, 0, 0.2, 0.2, 0.2, C.flowerBud, 1.4]);
  if (stage === 3) { out.push([0, sh - 0.02, 0, 0.62, 0.14, 0.2, C.flowerPink, 1.5]); out.push([0, sh - 0.02, 0, 0.2, 0.14, 0.62, C.flowerRed, 1.5]); out.push([0, sh, 0, 0.24, 0.2, 0.24, C.flowerCore, 1.5]); }
  return out;
}
function melon(stage, n) {
  const sz = 0.3 + 0.055 * (n ?? 5);
  if (stage === 0) return sprouts(1, C.young, 0.14);
  if (stage === 1) return [[0, 0, 0, 0.07, 0.16, 0.07, C.stem, 0.6], [0, 0.04, 0, 0.5, 0.05, 0.1, C.leaf, 0.3], [0, 0.04, 0, 0.1, 0.05, 0.42, C.leafL, 0.3]];
  const w = [0, 0, sz * 0.78, sz][stage]; const col = stage === 3 ? C.melonD : C.melonPale;
  const out = [[0, 0, 0, w, w * 0.8, w * 0.9, col, 0], [0, w * 0.1, 0, w * 0.2, w * 0.68, w * 0.92, stage === 3 ? C.melonL : C.melonPale, 0], [-w * 0.27, w * 0.1, 0, w * 0.1, w * 0.64, w * 0.92, stage === 3 ? C.melonL : C.melonPale, 0], [w * 0.27, w * 0.1, 0, w * 0.1, w * 0.64, w * 0.92, stage === 3 ? C.melonL : C.melonPale, 0], [0, w * 0.8, 0, 0.07, 0.1, 0.07, C.stem, 0.4]];
  if (stage === 3) out.push([0, 0, w * 0.46, w * 0.3, w * 0.24, 0.04, C.melonSpot, 0]);
  return out;
}
function clover(stage) {
  if (stage === 0) return sprouts(1, C.young, 0.1);
  const s = [0, 0.4, 0.6, 0.74][stage]; const out = [];
  for (const [x, z] of [[0, 0], [-0.18, 0.1], [0.18, -0.1], [0.05, 0.2]]) { out.push([x, 0, z, s * 0.5, s * 0.22, s * 0.5, stage === 3 ? C.clover : C.cloverD, 0.8]); out.push([x, s * 0.2, z, s * 0.28, s * 0.14, s * 0.28, C.leafL, 1]); }
  if (stage === 3) out.push([0, 0.2, 0, 0.18, 0.18, 0.18, C.cloverFlower, 1.2]);
  return out;
}
function gourd(stage) {
  if (stage === 0) return sprouts(1, C.young, 0.14);
  if (stage === 1) return [[0, 0, 0, 0.07, 0.22, 0.07, C.stem, 0.6], [0, 0.05, 0, 0.55, 0.05, 0.1, C.leaf, 0.3], [0, 0.05, 0, 0.1, 0.05, 0.45, C.leafL, 0.3]];
  if (stage === 2) return [[0, 0, 0, 0.3, 0.3, 0.3, C.gourdKnob, 0], [0, 0.3, 0, 0.2, 0.2, 0.2, C.gourdKnob, 0], [0, 0.5, 0, 0.06, 0.1, 0.06, C.stem, 0.4]];
  return [[0, 0, 0, 0.58, 0.46, 0.58, C.gourd, 0], [0, 0.46, 0, 0.4, 0.34, 0.4, C.gourd, 0], [0, 0.8, 0, 0.07, 0.14, 0.07, C.stem, 0.5], [-0.22, 0.06, 0, 0.08, 0.32, 0.6, C.gourdD, 0], [0.22, 0.06, 0, 0.08, 0.32, 0.6, C.gourdD, 0], [0.3, 0.3, 0.2, 0.12, 0.12, 0.12, C.gourdKnob, 0]];
}
const BUILD = { WHEAT: wheat, CORN: corn, CARROT: carrot, PUMPKIN: pumpkin, SUNFLOWER: sunflower, BERRY: berry, PETAL: petal, MELON: melon, CLOVER: clover, GOURD: gourd };
export const CROP_BOXES = (crop, stage, number) => BUILD[crop](stage, number);
/** The giant gourd of a group of touching ripe gourds: one fat shape over `w` x `h` tiles (in tiles), centred on the group. */
export function giantGourd(w, h) {
  const bw = w * 0.9, bd = h * 0.9;
  return [[0, 0, 0, bw, 0.9, bd, C.gourd, 0], [0, 0.9, 0, bw * 0.66, 0.5, bd * 0.66, C.gourd, 0], [0, 1.4, 0, 0.12, 0.2, 0.12, C.stem, 0.4], [0, 0, 0, bw + 0.12, 0.12, bd + 0.12, C.gourdD, 0], [0, 0.88, 0, bw * 0.7, 0.1, bd * 0.7, C.gourdD, 0], [0, 0.35, 0, bw + 0.1, 0.1, bd + 0.1, C.gourdD, 0]];
}

// ---- digits: 3 x 5 pixels, rows top to bottom; they stand above berries (the number a program reads)
const DIGITS = { 0: ['###', '#.#', '#.#', '#.#', '###'], 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'], 6: ['###', '#..', '###', '#.#', '###'], 7: ['###', '..#', '..#', '..#', '..#'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '###'] };
/** Boxes (facing the camera at +z) of one digit, centred on x = 0, bottom at y0, pixel 0.07 m. */
export function digitBoxes(n, y0, colour = 0xfff3c9) {
  const rows = DIGITS[Math.max(0, Math.min(9, Math.round(n)))]; const px = 0.07; const out = [];
  rows.forEach((row, r) => { for (let c = 0; c < 3; c++) if (row[c] === '#') out.push([(c - 1) * px, y0 + (4 - r) * px, 0, px, px, px * 0.8, colour, 0.2]); });
  return out;
}
export const MAX_CROP_BOXES = 40;

// ---- machines: static boxes [x0, y0, z0, x1, y1, z1, paletteName] in machine-local metres (local +z faces the camera; the east ones are turned
// to face west), built into one merged mesh. They stand on the 1.2 m strips inside the fence around the field (north, east, west, south):
// the places a player sees in the farm camera with the signs and the clipboard open. None of them touches a lamp, sign, bush or bed of the island.
const B = (x0, y0, z0, x1, y1, z1, c) => [x0, y0, z0, x1, y1, z1, c];
export const MACHINE_AT = Object.freeze({
  'seed-hopper': { x: -4.55, z: 0.35, ry: 0 }, 'sprinkler': { x: -2.95, z: 0.4, ry: 0 }, 'packing-press': { x: -1.0, z: 0.35, ry: 0 },
  'price-board': { x: 2.2, z: 0.2, ry: 0 }, 'bin-silo': { x: 5.1, z: 0.35, ry: 0 },
  'crate-stacker': { x: 7.9, z: 2.6, ry: -Math.PI / 2 }, 'sorting-shelf': { x: 7.8, z: 6.0, ry: -Math.PI / 2 },
  'tractor-bench': { x: -7.95, z: 1.0, ry: 0 }, 'row-cart': { x: 0, z: 9.7, ry: 0 },
});
/** Where the moving parts stand, in world metres (used by farm.mjs). */
export const MOVERS = Object.freeze({
  hopperLoad: [-4.55, 1.46, 0.35], sprarm: [-2.95, 1.62, 0.4], packs: [-0.1, 0.62, 0.62],
  bins: Array.from({ length: 8 }, (_, i) => [4.38 + (i % 4) * 0.48, 0.12, i < 4 ? 0.12 : 0.62]),
  priceBars: Array.from({ length: 8 }, (_, i) => [2.2 - 1.12 + i * 0.32, 0.48, 0.3]),
  melons: Array.from({ length: 8 }, (_, i) => [7.62, 0.92, 4.45 + i * 0.4]),
  crates: [7.9, 0.12, 1.15], tractors: -8.15,
});
export function machineStatic(id, farm) {
  const out = [];
  if (id === 'seed-hopper') {
    out.push(B(-0.5, 0, -0.35, 0.5, 0.12, 0.35, 'plank_dark'));
    for (const [x, z] of [[-0.42, -0.28], [0.42, -0.28], [-0.42, 0.28], [0.42, 0.28]]) out.push(B(x - 0.06, 0.12, z - 0.06, x + 0.06, 0.95, z + 0.06, 'timber'));
    out.push(B(-0.55, 0.95, -0.4, 0.55, 1.5, 0.4, 'plank')); out.push(B(-0.5, 1.5, -0.35, 0.5, 1.58, 0.35, 'plank_dark')); out.push(B(-0.18, 0.72, -0.18, 0.18, 0.95, 0.18, 'iron')); out.push(B(-0.1, 0.5, -0.1, 0.1, 0.72, 0.1, 'metal'));
    out.push(B(-0.5, 0.55, 0.42, 0.5, 0.62, 0.7, 'plank'));          // the little trough the seeds pour into
  } else if (id === 'sprinkler') {
    out.push(B(-0.32, 0, -0.32, 0.32, 0.2, 0.32, 'iron')); out.push(B(-0.08, 0.2, -0.08, 0.08, 1.5, 0.08, 'iron')); out.push(B(-0.18, 1.5, -0.18, 0.18, 1.7, 0.18, 'brass'));
    out.push(B(-0.5, 0.45, 0.1, -0.12, 0.85, 0.5, 'cloth_blue')); out.push(B(-0.46, 0.85, 0.14, -0.16, 0.9, 0.46, 'iron'));
  } else if (id === 'row-cart') {
    const w = farm.width;
    for (let x = -w / 2 - 0.5; x < w / 2 + 0.5; x += 0.5) { out.push(B(x, 0, -0.34, x + 0.5, 0.07, -0.26, 'iron')); out.push(B(x, 0, 0.26, x + 0.5, 0.07, 0.34, 'iron')); }
    for (let x = -w / 2 - 0.4; x < w / 2 + 0.5; x += 1.2) out.push(B(x, 0, -0.42, x + 0.18, 0.05, 0.42, 'timber'));
    out.push(B(-w / 2 - 0.9, 0, -0.45, -w / 2 - 0.55, 0.45, 0.45, 'iron')); out.push(B(w / 2 + 0.55, 0, -0.45, w / 2 + 0.9, 0.45, 0.45, 'iron'));
  } else if (id === 'packing-press') {
    out.push(B(-0.95, 0, -0.45, 0.95, 0.55, 0.45, 'plank')); out.push(B(-1.0, 0.55, -0.5, 1.0, 0.65, 0.5, 'plank_dark'));
    for (const x of [-0.85, 0.35]) out.push(B(x - 0.08, 0.65, -0.35, x + 0.08, 1.9, -0.2, 'iron')); out.push(B(-0.95, 1.9, -0.4, 0.5, 2.1, -0.15, 'iron'));
    out.push(B(-0.5, 0.65, 0.0, 0.2, 0.75, 0.4, 'cream'));
    out.push(B(0.55, 0.65, 0.05, 0.95, 0.7, 0.45, 'plank_dark'));
  } else if (id === 'bin-silo') {
    for (let i = 0; i < 8; i++) { const x = 4.38 + (i % 4) * 0.48 - 5.1, z = i < 4 ? 0.12 - 0.35 : 0.62 - 0.35; out.push(B(x - 0.22, 0, z - 0.22, x + 0.22, 1.0, z + 0.22, 'plank_dark')); out.push(B(x - 0.235, 0.18, z - 0.235, x + 0.235, 0.24, z + 0.235, 'iron')); out.push(B(x - 0.235, 0.78, z - 0.235, x + 0.235, 0.84, z + 0.235, 'iron')); }
  } else if (id === 'price-board') {
    out.push(B(-1.4, 0, -0.05, -1.3, 1.9, 0.07, 'timber')); out.push(B(1.3, 0, -0.05, 1.4, 1.9, 0.07, 'timber')); out.push(B(-1.4, 0.35, -0.08, 1.4, 1.75, 0.02, 'plank_dark')); out.push(B(-1.45, 1.75, -0.1, 1.45, 1.85, 0.06, 'timber')); out.push(B(-1.45, 0.3, -0.1, 1.45, 0.38, 0.06, 'timber'));
  } else if (id === 'sorting-shelf') {
    out.push(B(-0.3, 0, -1.7, 0.3, 0.1, 1.7, 'plank_dark')); for (const z of [-1.7, -0.55, 0.55, 1.6]) out.push(B(-0.3, 0, z, 0.3, 0.8, z + 0.1, 'timber')); out.push(B(-0.35, 0.8, -1.7, 0.35, 0.9, 1.7, 'plank'));
  } else if (id === 'crate-stacker') {
    // a truck (bed along z) with a list board standing beside it
    out.push(B(-0.5, 0.25, 0.1, 0.5, 0.35, 1.5, 'plank_dark')); out.push(B(-0.5, 0.35, 0.1, -0.42, 0.7, 1.5, 'plank')); out.push(B(0.42, 0.35, 0.1, 0.5, 0.7, 1.5, 'plank')); out.push(B(-0.5, 0.35, 1.42, 0.5, 0.7, 1.5, 'plank'));
    out.push(B(-0.5, 0.25, 1.55, 0.5, 0.95, 2.05, 'barn_red')); out.push(B(-0.45, 0.95, 1.6, 0.45, 1.0, 2.0, 'iron')); out.push(B(-0.4, 0.55, 2.04, 0.4, 0.85, 2.08, 'window'));
    for (const [x, z] of [[-0.5, 0.35], [0.5, 0.35], [-0.5, 1.7], [0.5, 1.7]]) out.push(B(x - 0.08, 0, z - 0.2, x + 0.08, 0.3, z + 0.2, 'iron'));
    out.push(B(-1.4, 0, -0.5, -1.3, 1.6, -0.4, 'timber')); out.push(B(-0.9, 0, -0.5, -0.8, 1.6, -0.4, 'timber')); out.push(B(-1.45, 0.6, -0.55, -0.75, 1.6, -0.45, 'cream'));
    for (let i = 0; i < 4; i++) out.push(B(-1.38, 1.35 - i * 0.2, -0.45, -0.85, 1.42 - i * 0.2, -0.42, 'ink'));
    out.push(B(-0.5, 0, -1.0, 0.5, 0.12, 0.0, 'plank_dark'));
  } else if (id === 'tractor-bench') {
    const rows = Math.min(8, farm.height);
    out.push(B(-0.55, 0, -0.5, 0.2, 0.15, rows - 0.5, 'plank_dark')); out.push(B(-0.6, 0.15, -0.5, -0.45, 0.8, rows - 0.5, 'plank')); out.push(B(-0.6, 0.8, -0.5, -0.2, 0.92, rows - 0.5, 'plank_dark'));
    for (let r = 0; r <= rows; r++) out.push(B(-0.55, 0.15, r - 0.55, 0.15, 0.2, r - 0.45, 'timber'));
  }
  return out;
}
