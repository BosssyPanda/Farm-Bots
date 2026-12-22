// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/lib.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Small shared helpers for Archive Tower's own buildings and props (island 05). One block = 0.5 m, +z south, +x east, y 0 = the first
// course above the grass. Nothing here is used by another island.

import { mulberry32 } from '../../shared/util.mjs';

export const rngFor = (seed) => mulberry32((Math.floor(seed) * 2654435761) >>> 0 || 1);

// The cells a w x d footprint centred on `at` covers (the same rule every building script uses).
export const footprint = (at, w, d) => ({
  x0: at.x - Math.floor(w / 2), x1: at.x + w - 1 - Math.floor(w / 2),
  z0: at.z - Math.floor(d / 2), z1: at.z + d - 1 - Math.floor(d / 2),
});

// A box given in (along, up, out) coordinates of a wall face. axis 'x': `along` is x and `out` is z; axis 'z': along is z, out is x.
export function faceBox(kit, axis, a0, y0, o0, a1, y1, o1, colour, opts) {
  if (axis === 'x') kit.detail(a0, y0, o0, a1, y1, o1, colour, opts);
  else kit.detail(o0, y0, a0, o1, y1, a1, colour, opts);
}

// A framed window set INTO a wall: `glass` blocks replace the wall cells, a timber frame, a sill and optional shutters stand proud
// of the wall plane. face = { axis, fixed (the wall's outer cell), dir (+1 faces +z or +x, -1 faces -z or -x) }, s = first cell along
// the face, y = first course, w and h in cells.
export function faceWindow(kit, face, s, y, w, h, o = {}) {
  const { axis, fixed, dir } = face;
  const { glass = 'window', frame = 'timber', sill = 'stone', mullion = h >= 3 || w >= 3, shutter = null, lintel = true, box = null } = o;
  const cell = (a, yy) => (axis === 'x' ? [a, yy, fixed] : [fixed, yy, a]);
  for (let a = s; a < s + w; a++) for (let yy = y; yy < y + h; yy++) kit.set(...cell(a, yy), glass);
  const o0 = dir > 0 ? fixed + 1 : fixed; // outer plane
  const out = (t) => (dir > 0 ? o0 + t : o0 - t); // t blocks proud
  const t = 0.18;
  const ex = (a0, y0, a1, y1, d0, d1, c) => faceBox(kit, axis, a0, y0, Math.min(out(d0), out(d1)), a1, y1, Math.max(out(d0), out(d1)), c);
  ex(s - 0.15, y - 0.15, s + w + 0.15, y, 0, t, frame);
  if (lintel) ex(s - 0.15, y + h, s + w + 0.15, y + h + 0.2, 0, t, frame);
  ex(s - 0.15, y, s, y + h, 0, t, frame);
  ex(s + w, y, s + w + 0.15, y + h, 0, t, frame);
  if (mullion && w >= 2) ex(s + w / 2 - 0.1, y, s + w / 2 + 0.1, y + h, 0, t - 0.04, frame);
  if (h >= 3) ex(s, y + h / 2 - 0.08, s + w, y + h / 2 + 0.08, 0, t - 0.04, frame);
  if (sill) ex(s - 0.3, y - 0.3, s + w + 0.3, y - 0.12, 0, 0.5, sill);
  if (shutter) {
    ex(s - 0.95, y, s - 0.1, y + h, 0, 0.2, shutter);
    ex(s + w + 0.1, y, s + w + 0.95, y + h, 0, 0.2, shutter);
  }
  void box;
}

// A stepped gable roof whose ridge runs along x. f = the walls' footprint; the roof starts on course y0, each course insets one block
// from the north and south eave, `overZ` blocks of eave overhang at the start. layers = number of courses. The ridge course is `cap`.
// With `gable` given, the two end walls are carried up into the triangle in that colour (the roof does not overhang the ends).
export function gableX(kit, f, y0, layers, roof, o = {}) {
  const { overZ = 1, cap = null, gable = null, ends = 0 } = o;
  let top = y0;
  for (let k = 0; k < layers; k++) {
    const z0 = f.z0 - overZ + k;
    const z1 = f.z1 + overZ - k;
    if (z0 > z1) break;
    const last = z0 === z1 || z0 + 1 === z1 || k === layers - 1;
    kit.fill(f.x0 - ends, y0 + k, z0, f.x1 + ends, y0 + k, z1, last && cap ? cap : roof);
    top = y0 + k;
    if (gable) {
      for (const x of [f.x0, f.x1]) {
        const g0 = f.z0 + k;
        const g1 = f.z1 - k;
        if (g0 <= g1 && !(ends > 0)) kit.fill(x, y0 + k, g0, x, y0 + k, g1, gable);
      }
    }
    if (last) break;
  }
  return top;
}

// The same for a ridge along z (the roof insets from the west and east eave).
export function gableZ(kit, f, y0, layers, roof, o = {}) {
  const { overX = 1, cap = null, gable = null } = o;
  let top = y0;
  for (let k = 0; k < layers; k++) {
    const x0 = f.x0 - overX + k;
    const x1 = f.x1 + overX - k;
    if (x0 > x1) break;
    const last = x0 === x1 || x0 + 1 === x1 || k === layers - 1;
    kit.fill(x0, y0 + k, f.z0, x1, y0 + k, f.z1, last && cap ? cap : roof);
    top = y0 + k;
    if (gable) {
      for (const z of [f.z0, f.z1]) {
        const g0 = f.x0 + k;
        const g1 = f.x1 - k;
        if (g0 <= g1) kit.fill(g0, y0 + k, z, g1, y0 + k, z, gable);
      }
    }
    if (last) break;
  }
  return top;
}

// A lit hanging lantern with a glow sprite (kit.lantern) in the island's amber, or a teal one (kit.tealGlows).
export function tealLantern(kit, x, y, z) {
  kit.detail(x - 0.4, y - 0.45, z - 0.4, x + 0.4, y + 0.45, z + 0.4, 'glow_teal', { emissive: 1 });
  kit.detail(x - 0.5, y + 0.45, z - 0.5, x + 0.5, y + 0.65, z + 0.5, 'brass');
  kit.detail(x - 0.5, y - 0.65, z - 0.5, x + 0.5, y - 0.45, z + 0.5, 'brass');
  kit.world.addLight(x, y, z, 12, 'cool');
  (kit.tealGlows ||= []).push([x, y, z]);
  kit.count('teal lamps');
}
