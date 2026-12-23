// The harvest's reward, as pure maths (no three.js, no clock, no random numbers): given the time since a crop was harvested, where it stood,
// where the cart is, which crop, how long the streak is and whether it is golden, this returns the cubes to draw (position, size, turn,
// colour, glow) and the numbers the screen needs (when the crop lands, how the cart bounces, how the streak number hops). The films
// (picks/films) and, later, the game use exactly this module. Three styles the owner can choose from: "bouncy", "crisp", "shower".
// Metres; y is up; a box is { x, y, z (its centre), sx, sy, sz, rx, ry, rz (turn, applied z then y then x), hex, glow (0 = plain; > 0 = lit, feeds the bloom) }.
//
// REDUCED MOTION: with `reduced` true nothing flies: the crop is gone at once (no boxes), it counts as landed after REDUCED_LAND seconds, the
// cart does not bounce, the streak number does not hop, and there is no flash; the sign still counts up (landAt). Everything else is skipped.
//
// COINS: golden is only looks here. The +10 coins of a golden crop would be added where a harvest pays in lib/game/farm.ts (the harvest step's
// `coins`, next to the checkerboard/row bonuses); `goldenCoins` below is the number the picture shows.
import { CROP_BOXES, digitBoxes } from './models.mjs';

export const STYLES = Object.freeze(['bouncy', 'crisp', 'shower']);
export const REDUCED_LAND = 0.12;
export const GOLDEN_COINS = 10;
export const MAX_BOXES_PER_HARVEST = 90;
const G = 9.8;
const GOLD = 0xffc21f, GOLD_HI = 0xffd27a, WARM = 0xffd27a;
const CROP_COLOURS = { WHEAT: [0xe3b73f, 0xc8962e], CORN: [0xf2c73b, 0x6fa04a], CARROT: [0xe8833a, 0x4f8a3c], PUMPKIN: [0xe36d1c, 0xc4551a], SUNFLOWER: [0xf2c200, 0x6b4a2f], BERRY: [0xc4223a, 0x4f8a3c], PETAL: [0xe05a8a, 0x4f8a3c], MELON: [0x4f9a3c, 0x2d7a36], CLOVER: [0x7ee08a, 0x4f8a3c], GOURD: [0x9a7a2a, 0x7a5a1e] };
const cropColours = (crop) => CROP_COLOURS[crop] ?? CROP_COLOURS.WHEAT;
/** Where a crop lands in the cart bed (metres above the cart's floor line). */
export const CART_BED_Y = 0.62;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, k) => a + (b - a) * k;
const outCubic = (k) => 1 - (1 - k) ** 3;
const outBack = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

function turn(x, y, z, rx, ry, rz) {
  let a = x, b = y, c = z;
  if (rz) { const s = Math.sin(rz), co = Math.cos(rz); [a, b] = [a * co - b * s, a * s + b * co]; }
  if (ry) { const s = Math.sin(ry), co = Math.cos(ry); [a, c] = [a * co + c * s, -a * s + c * co]; }
  if (rx) { const s = Math.sin(rx), co = Math.cos(rx); [b, c] = [b * co - c * s, b * s + c * co]; }
  return [a, b, c];
}
const box = (x, y, z, sx, sy, sz, hex, glow = 0, rx = 0, ry = 0, rz = 0) => ({ x, y, z, sx, sy, sz, rx, ry, rz, hex, glow });

/** The crop's own cubes as one rigid body: centre `at`, uniform scale `k`, squash `sq` (y) with matching widening, turn r. */
const FIT = {};
/** A crop in flight is shown at most 0.9 m tall, so a tall crop (wheat, corn) stays a crop and not a bar. */
const fitOf = (crop) => (FIT[crop] ??= Math.min(1, 0.9 / Math.max(0.3, Math.max(...CROP_BOXES(crop, 3, 5).map((b) => b[1] + b[4])))));
function body(crop, at, k0, sq0, r, tint, glow) {
  const out = [];
  const k = k0 * fitOf(crop);
  const sq = Math.max(0.75, Math.min(1.25, sq0));
  const wide = 1 / Math.sqrt(sq);
  for (const [cx, y0, cz, sx, sy, sz, hex] of CROP_BOXES(crop, 3, 5)) {
    const lx = cx * k * wide, ly = (y0 + sy / 2 - 0.3) * k * sq, lz = cz * k * wide;
    const [px, py, pz] = turn(lx, ly, lz, r[0], r[1], r[2]);
    out.push(box(at[0] + px, at[1] + py, at[2] + pz, sx * k * wide, sy * k * sq, sz * k * wide, tint ?? hex, glow, r[0], r[1], r[2]));
  }
  return out;
}

/** The ring of dust or gold cubes that spreads over `life` seconds at height y. */
function ring(t, centre, y, n, radius, size, hex, life, glow = 0) {
  if (t < 0 || t > life) return [];
  const k = t / life; const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3; const r = radius * outCubic(k);
    const s = size * (1 - k * 0.8);
    out.push(box(centre[0] + Math.cos(a) * r, y + Math.sin(k * Math.PI) * 0.08 + s / 2, centre[1] + Math.sin(a) * r, s, s, s, hex, glow, 0, a, 0));
  }
  return out;
}

/** A star of small warm cubes: `n` spokes leaving `at`, k 0..1 of its life. */
function star(at, k, n, reach, size, hex = WARM, glow = 1.6) {
  if (k < 0 || k > 1) return [];
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, up = i % 2 ? 0.55 : 0.1;
    const r = reach * outCubic(k), sz = size * (1 - k * 0.75);
    out.push(box(at[0] + Math.cos(a) * r, at[1] + up * r, at[2] + Math.sin(a) * r * 0.8, sz, sz, sz, hex, glow, 0, a, 0));
  }
  return out;
}
/** 3 dust cubes leave each end of the cart (left and right), over `life` seconds. */
function sideDust(since, cart, life = 0.45) {
  if (since < 0 || since > life) return [];
  const k = since / life, out = [];
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const sz = 0.13 * (1 - k * 0.7);
    out.push(box(cart[0] + side * (0.62 + (0.5 + i * 0.25) * outCubic(k)), 0.12 + (0.25 + i * 0.12) * Math.sin(k * Math.PI), cart[1] + (i - 1) * 0.16, sz, sz, sz, 0xd8c39a, 0, k * 4, k * 3, 0));
  }
  return out;
}
/** The crop's shadow on the soil: a dark flat cube that shrinks with height and comes back. */
const shadowOf = (x, z, y, apex) => { const w = Math.max(0.12, 0.7 * (1 - 0.65 * Math.min(1, y / apex))); return box(x, 0.085, z, w, 0.02, w, 0x4a3221); };
/** 3 to 5 small cubes in the crop's colours on the path behind it. */
function trail(crop, pathAt, s, n = 4) {
  const [c1, c2] = cropColours(crop); const out = [];
  for (let i = 1; i <= n; i++) { const sp = s - i * 0.045; if (sp <= 0) break; const p = pathAt(sp); const sz = 0.16 * (1 - i / (n + 1)); out.push(box(p[0], p[1], p[2], sz, sz, sz, i % 2 ? c1 : c2, 0.3, i, i * 2, 0)); }
  return out;
}

/** Ballistic launch: y(t) from y0 with speed vy under gravity g. */
const ballistic = (y0, vy, g, t) => y0 + vy * t - 0.5 * g * t * t;
const flightTime = (y0, y1, vy, g) => (vy + Math.sqrt(Math.max(0, vy * vy - 2 * g * (y1 - y0)))) / g;

/**
 * One harvest, `t` seconds after the crop was taken (t < 0 returns nothing).
 * opts: { style, t, from: [x, z] tile centre, cart: [x, z] where the cart stands when the crop lands, crop, streak (1 = first in a row),
 *         golden, reduced, bossy: [x, z], sign: [x, y, z] the point sparks fly to (crisp) }
 * returns { boxes, landAt (seconds when the crop is in the cart and the sign counts), cartDy, cartSquash, hop (0..1, the streak number's jump),
 *           duration (seconds until nothing of this harvest is left in the air), burstAt (golden only) }
 */
export function harvestFx(opts) {
  const { style, t, from, cart, crop, streak = 1, golden = false, reduced = false } = opts;
  const home = opts.landed ?? cart; // after landing, the thump, dust and +10 stay where the crop landed
  const bossy = opts.bossy ?? [from[0], from[1] - 1];
  const sign = opts.sign ?? [from[0] + 6, 1.4, from[1]];
  const none = { boxes: [], landAt: REDUCED_LAND, cartDy: 0, cartSquash: 1, hop: 0, duration: REDUCED_LAND, burstAt: golden ? 0 : -1 };
  if (reduced) return none;
  const fn = style === 'crisp' ? crisp : style === 'shower' ? shower : bouncy;
  const res = fn({ t, from, cart, home, crop, streak, golden, bossy, sign });
  if (res.boxes.length > MAX_BOXES_PER_HARVEST) res.boxes.length = MAX_BOXES_PER_HARVEST;
  return res;
}

// ------------------------------------------------------------------ bouncy: big and round
const BOUNCY = { squash: 0.16, up: 1.4, spin: Math.PI * 2, bounceHz: 5, bounceDecay: 7, hang: 0.25, slow: 0.16 };
/** Real seconds into the flight (after the squash) -> flight progress 0..1; a golden crop crawls for `hang` seconds around the top of the arc. */
function warp(tr, T, golden) {
  if (!golden) return clamp01(tr / T);
  const slowFrom = 0.46, slowTo = 0.54; // progress window where time crawls
  const crawl = BOUNCY.hang; // real seconds spent inside the window
  const fastT = T * (1 - (slowTo - slowFrom)); // real seconds outside the window
  const before = T * slowFrom;
  if (tr <= before) return tr / T;
  if (tr <= before + crawl) return slowFrom + ((tr - before) / crawl) * (slowTo - slowFrom);
  return clamp01(slowTo + (tr - before - crawl) / T);
  void fastT;
}

function bouncy({ t, from, cart, home, crop, streak, golden, bossy }) {
  const boxes = []; const dist = Math.abs(cart[1] - from[1]);
  const squashT = BOUNCY.squash; const T = 0.85 + 0.07 * dist; const H = 2.2 + 0.1 * dist;
  const crawl = golden ? BOUNCY.hang : 0;
  const flightReal = T + crawl - (golden ? T * 0.08 : 0);
  const landAt = squashT + flightReal; const startY = 0.3; const endY = CART_BED_Y + 0.15;
  const tint = golden ? GOLD : undefined;
  let cartDy = 0, cartSquash = 1, hop = 0;
  const pathAt = (sp) => [lerp(from[0], cart[0], sp), lerp(startY, endY, sp) + 4 * H * sp * (1 - sp), lerp(from[1], cart[1], sp)];
  if (t < squashT) {
    const k = t / squashT; const sq = lerp(1, 0.75, outCubic(k));
    boxes.push(...body(crop, [from[0], 0.08 + 0.3 * sq, from[1]], 1, sq, [0, 0, 0], tint, golden ? 0.5 : 0.3));
  } else if (t < landAt) {
    const s = warp(t - squashT, T, golden);
    const [x, y, z] = pathAt(s);
    const stretch = 1 + 0.2 * Math.sin(Math.PI * Math.min(1, s * 3)) * (1 - s);
    const grow = 1 + 0.35 * 4 * s * (1 - s);
    boxes.push(...body(crop, [x, y, z], grow, stretch, [s * BOUNCY.spin * 0.5, s * BOUNCY.spin, 0], tint, golden ? 0.8 : 0.3));
    boxes.push(shadowOf(x, z, y, H), ...trail(crop, pathAt, s));
    if (s < 0.3) boxes.push(...ring(t - squashT, [from[0], from[1]], 0.08, 7, 0.55, 0.1, 0xd8c39a, 0.35));
  }
  const since = t - landAt;
  if (since >= 0) {
    const e = Math.exp(-BOUNCY.bounceDecay * since);
    cartDy = -0.12 * e * Math.cos(2 * Math.PI * BOUNCY.bounceHz * since);
    cartSquash = 1 - 0.12 * e * Math.cos(2 * Math.PI * BOUNCY.bounceHz * since);
    boxes.push(...sideDust(since, home));
    hop = Math.max(0, Math.sin(Math.PI * clamp01(since / 0.4)) * Math.exp(-since * 2));
  }
  const burstAt = golden ? squashT + T * 0.5 + crawl * 0.5 + 0.25 : -1;
  if (golden && t >= burstAt - 0.02) {
    const b = t - burstAt; const at = bouncyPos(burstAt, { from, cart, squashT, T, H, startY, endY, golden });
    boxes.push(...star(at, b / 0.5, 14, 1.6, 0.2, GOLD_HI, 2));
    boxes.push(...star(at, b / 0.5, 8, 0.8, 0.26, GOLD, 2.4));
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2, up = 1.6 + (i % 3) * 0.9, sp = 1.6 + (i % 4) * 0.5;
      const bt = Math.max(0, b); if (b < 0 || bt > 0.8) continue;
      const sz = 0.16 * (1 - bt / 0.8 * 0.6);
      boxes.push(box(at[0] + Math.cos(a) * sp * bt, ballistic(at[1], up, G, bt), at[2] + Math.sin(a) * sp * bt, sz, sz, sz, i % 2 ? GOLD : GOLD_HI, 1.2, bt * 6, bt * 6, 0));
    }
    if (since > 0) boxes.push(...glyphs('+10', [home[0], CART_BED_Y + 0.9 + 0.7 * outCubic(clamp01(since / 0.7)), home[1]], 0.1 + 0.1 * outBack(clamp01(since / 0.2)), GOLD_HI, 1.4, since < 1.2));
  }
  if (streak >= 2 && t >= squashT && t < squashT + 0.5) {
    const b = t - squashT; const n = Math.min(14, 4 + streak * 2); const size = 0.07 + 0.015 * Math.min(streak, 8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2; const sp = 0.8 + (i % 3) * 0.4;
      boxes.push(box(from[0] + Math.cos(a) * sp * b, 0.5 + ballistic(0, 1.6 + (i % 2), G, b), from[1] + Math.sin(a) * sp * b, size * (1 - b * 1.6), size * (1 - b * 1.6), size * (1 - b * 1.6), GOLD_HI, 1.0));
    }
  }
  void bossy;
  return { boxes, landAt, cartDy, cartSquash, hop, duration: landAt + 1.3, burstAt };
}
function bouncyPos(tAt, { from, cart, squashT, T, H, startY, endY, golden }) {
  const s = warp(tAt - squashT, T, golden);
  return [lerp(from[0], cart[0], s), lerp(startY, endY, s) + 4 * H * s * (1 - s), lerp(from[1], cart[1], s)];
}

// ------------------------------------------------------------------ crisp: fast and exact
function crisp({ t, from, cart, home, crop, streak, golden, sign }) {
  const boxes = []; const dist = Math.abs(cart[1] - from[1]);
  const pop = 0.12; const T = 0.4 + 0.025 * dist; const H = 1.7 + 0.08 * dist;
  const landAt = pop + T; const startY = 0.3, endY = CART_BED_Y + 0.15;
  const tint = golden ? GOLD : undefined;
  let cartDy = 0, cartSquash = 1, hop = 0;
  const pathAt = (sp) => [lerp(from[0], cart[0], sp), lerp(startY, endY, sp) + 4 * H * sp * (1 - sp), lerp(from[1], cart[1], sp)];
  if (t < pop) {
    const k = t / pop; const sc = 1 + 0.35 * outCubic(k);
    boxes.push(...body(crop, [from[0], 0.08 + 0.3 * sc, from[1]], sc, 1, [0, 0, 0], tint, 0.3 + 0.7 * k));
    boxes.push(...ring(t, [from[0], from[1]], 0.1, 12, 0.9, 0.13, WARM, pop + 0.1, 2.2));
    boxes.push(...star([from[0], 0.5, from[1]], k, 8, 0.7, 0.14, WARM, 2.2));
  } else if (t < landAt) {
    const s = (t - pop) / T; const [x, y, z] = pathAt(s);
    boxes.push(...body(crop, [x, y, z], 1 + 0.35 * 4 * s * (1 - s), 1, [0, Math.floor(s * 4) * (Math.PI / 2), 0], tint, golden ? 0.8 : 0.35));
    boxes.push(shadowOf(x, z, y, H), ...trail(crop, pathAt, s, 3));
  }
  const since = t - landAt;
  if (since >= 0) {
    cartDy = -0.12 * Math.exp(-14 * since) * Math.cos(2 * Math.PI * 7 * since);
    hop = since < 0.18 ? 1 - since / 0.18 : 0;
    boxes.push(...sideDust(since, home, 0.35));
  }
  const n = Math.min(8, 3 + streak);
  for (let i = 0; i < n; i++) {
    const a0 = pop + 0.04 + i * 0.03; const k = (t - a0) / 0.4;
    if (k < 0 || k > 1) continue;
    const e = k * k;
    const sx = lerp(from[0], sign[0], e), sz = lerp(from[1], sign[2], e), sy = lerp(0.6, sign[1], e) + 0.5 * Math.sin(Math.PI * k);
    const size = (0.08 + 0.012 * Math.min(streak, 8)) * (1 - 0.4 * k);
    boxes.push(box(sx, sy, sz, size, size, size, i % 2 ? GOLD : GOLD_HI, 1.8, 0.4 * i, 0.7 * i, 0));
  }
  const burstAt = golden ? pop : -1;
  if (golden && t >= 0 && t < 0.7) {
    const b = t; const n2 = 16;
    for (let i = 0; i < n2; i++) {
      const a = (i / n2) * Math.PI * 2; const r = 0.3 + 2.2 * outCubic(clamp01(b / 0.5)); const s2 = 0.17 * (1 - clamp01(b / 0.7) * 0.7);
      boxes.push(box(from[0] + Math.cos(a) * r, 0.3 + 0.4 * Math.sin(Math.PI * clamp01(b / 0.7)), from[1] + Math.sin(a) * r, s2, s2, s2, i % 2 ? GOLD : GOLD_HI, 1.4, 0, a, 0));
    }
  }
  if (golden && since > 0) boxes.push(...glyphs('+10', [home[0], CART_BED_Y + 0.9 + 0.5 * outCubic(clamp01(since / 0.4)), home[1]], 0.1, GOLD_HI, 1.4, since < 1.1));
  return { boxes, landAt, cartDy, cartSquash, hop, duration: landAt + 1.1, burstAt };
}

// ------------------------------------------------------------------ shower: a fountain of small crop cubes
function shower({ t, from, cart, home, crop, streak, golden }) {
  const boxes = []; const [c1, c2] = cropColours(crop);
  const n = golden ? 14 : 5 + (streak >= 4 ? 2 : streak >= 2 ? 1 : 0);
  const lift = 3.6 + 0.35 * Math.min(streak, 8) + (golden ? 1.2 : 0);
  let landAt = 0; let cartDy = 0, hop = 0; const cartSquash = 1;
  const startY = 0.4, endY = CART_BED_Y + 0.12;
  const cubeSize = golden ? 0.17 : 0.2 + 0.015 * Math.min(streak, 6);
  for (let i = 0; i < n; i++) {
    const vy = lift * (0.8 + 0.4 * ((i * 37) % 10) / 10); const T = flightTime(startY, endY, vy, G);
    const delay = (i % 4) * 0.035; const tr = t - delay;
    const jx = (((i * 53) % 7) - 3) * 0.045, jz = (((i * 29) % 7) - 3) * 0.04; // lands spread over the bed
    const tx = cart[0] + jx * 2.2, tz = cart[1] + jz * 2.2;
    landAt = Math.max(landAt, delay + T);
    const vx = (tx - from[0]) / T, vz = (tz - from[1]) / T;
    const hex = golden ? (i % 2 ? GOLD : GOLD_HI) : i % 3 === 0 ? c2 : c1;
    if (tr >= 0 && tr < T) {
      const sz = cubeSize * (golden ? 1 : 1);
      if (golden) boxes.push(box(from[0] + vx * tr, ballistic(startY, vy, G, tr), from[1] + vz * tr, sz, sz, sz * 0.3, hex, 1.0, tr * 6, tr * 8, 0)); // a coin
      else boxes.push(box(from[0] + vx * tr, ballistic(startY, vy, G, tr), from[1] + vz * tr, sz, sz, sz, hex, 0.15, tr * 5 + i, tr * 7 + i, 0));
    }
    const land = tr - T;
    if (land >= 0 && land < 0.3) cartDy -= 0.1 * Math.exp(-18 * land) * Math.cos(2 * Math.PI * 9 * land) * (1 / Math.sqrt(n));
  }
  const since = t - landAt;
  if (since >= 0) hop = Math.max(0, Math.sin(Math.PI * clamp01(since / 0.3)));
  // a short fountain base: the soil spits dust at the start
  if (t < 0.4) boxes.push(...ring(t, [from[0], from[1]], 0.08, 6, 0.5, 0.1, 0xd8c39a, 0.4));
  if (golden) boxes.push(...star([from[0], 1.0, from[1]], t / 0.5, 14, 1.4, 0.2, GOLD_HI, 2.2));
  if (since > -0.05) boxes.push(...sideDust(since + 0.05, home, 0.4));
  if (golden && since > -0.4) boxes.push(...glyphs('+10', [home[0], CART_BED_Y + 0.9 + 0.5 * outCubic(clamp01((since + 0.4) / 0.6)), home[1]], 0.1, GOLD_HI, 1.4, since < 1.0));
  return { boxes, landAt, cartDy, cartSquash, hop, duration: landAt + 1.0, burstAt: golden ? 0 : -1 };
}

// ------------------------------------------------------------------ block glyphs: digits, "x", "+"
const GLYPHS = { x: ['...', '#.#', '.#.', '#.#', '...'], '+': ['...', '.#.', '###', '.#.', '...'] };
/** Block lettering: a string of digits, "x" and "+", centred on `at`, pixel size `px`. Faces +z, or turned by `euler` (a camera's turn, to face it). */
export function glyphs(text, at, px, hex, glow = 0, visible = true, euler = [0, 0, 0], outline = 0) {
  if (!visible) return [];
  const out = []; const w = 3 * px; const gap = px; const total = text.length * w + (text.length - 1) * gap;
  const put = (u, v, d, size, col, gl) => { const [a, b, c] = turn(u, v, d, euler[0], euler[1], euler[2]); out.push(box(at[0] + a, at[1] + b, at[2] + c, size, size, size * 0.8, col, gl, euler[0], euler[1], euler[2])); };
  [...text].forEach((ch, i) => {
    const x0 = -total / 2 + i * (w + gap);
    let cells;
    if (GLYPHS[ch]) cells = GLYPHS[ch].flatMap((row, r) => [...row].map((c, col) => (c === '#' ? [col, 4 - r] : null)).filter(Boolean));
    else cells = digitBoxes(Number(ch), 0, 0).map((b) => [Math.round(b[0] / 0.07) + 1, Math.round(b[1] / 0.07)]);
    for (const [col, row] of cells) {
      const u = x0 + (col + 0.5) * px, v = (row - 2) * px;
      if (outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) put(u + dx * px * 0.55, v + dy * px * 0.55, -px * 0.5, px * 1.1, 0x2b1d14, 0);
      put(u, v, 0, px, hex, glow);
    }
  });
  return out;
}

/** XYZ euler (the order glyphs() applies) of a quaternion [x, y, z, w]. */
function eulerOf(q) {
  const [x, y, z, w] = q;
  const m11 = 1 - 2 * (y * y + z * z), m12 = 2 * (x * y - w * z), m13 = 2 * (x * z + w * y), m23 = 2 * (y * z - w * x), m33 = 1 - 2 * (x * x + y * y);
  const ry = Math.asin(Math.max(-1, Math.min(1, m13)));
  return Math.abs(m13) < 0.9999999 ? [Math.atan2(-m23, m33), ry, Math.atan2(-m12, m11)] : [Math.atan2(2 * (y * z + w * x), 1 - 2 * (x * x + z * z)), ry, 0];
}
const rotate = (q, v) => { const [x, y, z, w] = q; const [vx, vy, vz] = v; const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx); return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)]; };
/**
 * The streak number ("x5", from 2 in a row) clear above Bossy's head on the screen: 1.9 m from the head's centre `headAt` along the camera's own
 * up, moved 0.6 m toward the camera so nothing hides it, turned to face it (`cameraQuaternion` [x, y, z, w]). Cubes 0.22 m, a dark outline
 * behind each; it hops by `hop` (0..1).
 */
export function streakBoxes(streak, headAt, hop, style = 'bouncy', cameraQuaternion = [0, 0, 0, 1]) {
  if (streak < 2) return [];
  const j = style === 'crisp' ? 0.0 : 0.45 * hop; const sc = 1 + (style === 'crisp' ? 0.45 * hop : 0.25 * hop);
  const up = rotate(cameraQuaternion, [0, 1, 0]), toward = rotate(cameraQuaternion, [0, 0, 1]);
  const at = [headAt[0] + up[0] * (1.9 + j) + toward[0] * 0.6, headAt[1] + up[1] * (1.9 + j) + toward[1] * 0.6, headAt[2] + up[2] * (1.9 + j) + toward[2] * 0.6];
  return glyphs(`x${Math.min(streak, 99)}`, at, 0.22 * sc, streak >= 5 ? GOLD_HI : 0xfff3c9, streak >= 5 ? 1.2 : 0.6, true, eulerOf(cameraQuaternion), 1);
}

/** A wooden sign with the count in block digits ("the number on the sign ticks up one by one"); `pop` 0..1 pulses the digits. */
export function signBoxes(at, count, pop = 0) {
  const out = [box(at[0] - 0.55, 0.6, at[2], 0.1, 1.2, 0.1, 0xb88a55, 0.4), box(at[0] + 0.55, 0.6, at[2], 0.1, 1.2, 0.1, 0xb88a55, 0.4), box(at[0], 1.35, at[2] - 0.02, 1.4, 0.8, 0.1, 0xd9a566, 0.45), box(at[0], 1.35, at[2] - 0.09, 1.5, 0.9, 0.04, 0x8a5a2e, 0.3)];
  out.push(...glyphs(String(count), [at[0], at[1] + 0.9, at[2] + 0.06], 0.12 * (1 + 0.3 * pop), 0x3a2616, 0.4 + pop));
  return out;
}

/** The cart as it stands on the farm (blocky/farm/farm.mjs, the 'cart' entity), at x, bounced by `dy` and squashed by `sq`. */
export function cartBoxes(x, z, dy = 0, sq = 1) {
  const L = [[-0.5, 0.28, -0.32, 0.5, 0.34, 0.32, 0x8a5a2e], [-0.5, 0.34, -0.32, 0.5, 0.62, -0.26, 0x6b4a2f], [-0.5, 0.34, 0.26, 0.5, 0.62, 0.32, 0x6b4a2f], [-0.5, 0.34, -0.32, -0.44, 0.62, 0.32, 0x6b4a2f], [0.44, 0.34, -0.32, 0.5, 0.62, 0.32, 0x6b4a2f], [-0.36, 0, -0.38, -0.12, 0.28, -0.32, 0x3a3d42], [0.12, 0, -0.38, 0.36, 0.28, -0.32, 0x3a3d42], [-0.36, 0, 0.32, -0.12, 0.28, 0.38, 0x3a3d42], [0.12, 0, 0.32, 0.36, 0.28, 0.38, 0x3a3d42]];
  return L.map(([x0, y0, z0, x1, y1, z1, hex], i) => {
    const wheel = i >= 5; const k = wheel ? 1 : sq; const lift = wheel ? 0 : dy;
    return box(x + (x0 + x1) / 2, 0.07 + (y0 * (wheel ? 1 : 1) + (y1 - y0) * k / 2) + lift * 0 + (wheel ? 0 : lift), z + (z0 + z1) / 2, x1 - x0, (y1 - y0) * k, z1 - z0, hex);
  });
}

/** What lies in the cart bed: one cube for each landed crop (`landed`: [{ crop, golden }]), piled up (3 across, rising), golden ones on top. */
export function loadBoxes(cartAt, landed, dy = 0) {
  const out = [];
  const order = [...landed.filter((l) => !l.golden), ...landed.filter((l) => l.golden)];
  order.forEach((l, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const [c1] = cropColours(l.crop);
    out.push(box(cartAt[0] - 0.28 + col * 0.28, 0.07 + 0.4 + row * 0.26 + dy, cartAt[1] + ((i * 7) % 3 - 1) * 0.06, 0.28, 0.26, 0.28, l.golden ? GOLD : c1, l.golden ? 1 : 0.25));
  });
  return out;
}
