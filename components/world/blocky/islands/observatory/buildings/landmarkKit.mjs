// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/landmarkKit.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Observatory landmarks: shared helpers (a lattice rasteriser for movable parts, a detail splitter for the picture tool,
// and a rest-pose drawer that can tilt and turn a part). Used by greatDome.js and refractorTower.js. No colours are defined here.
//
// Movable parts are plain data in METRES: { height, parts: { name: { pivot: [x, y, z], boxes: [[x0, y0, z0, x1, y1, z1, colour, emissive?]] } } }.
// Model origin = the centre of the footprint on the ground; boxes are relative to their part's pivot.

import { PALETTE } from '../../../grid.mjs';

// A lattice of cubes of side L metres. First put wins, so boxes within one part never overlap; boxes() merges greedily.
export class Raster {
  constructor(L = 0.25) {
    this.L = L;
    this.cells = new Map();
  }
  put(i, j, k, c, e) {
    if (!PALETTE[c]) throw new Error(`unknown colour "${c}"`);
    const key = `${i},${j},${k}`;
    if (!this.cells.has(key)) this.cells.set(key, [i, j, k, c, e ? 1 : 0]);
  }
  has(i, j, k) {
    return this.cells.has(`${i},${j},${k}`);
  }
  // metres
  box(x0, y0, z0, x1, y1, z1, c, e) {
    const L = this.L;
    const a = [x0, y0, z0].map((v) => Math.round(v / L));
    const b = [x1, y1, z1].map((v) => Math.round(v / L));
    for (let i = a[0]; i < b[0]; i++) for (let j = a[1]; j < b[1]; j++) for (let k = a[2]; k < b[2]; k++) this.put(i, j, k, c, e);
  }
  boxes(pivot) {
    const L = this.L;
    const groups = new Map();
    for (const [i, j, k, c, e] of this.cells.values()) {
      const key = `${c}|${e}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push([i, j, k]);
    }
    const out = [];
    const r = (v) => Math.round(v * 1000) / 1000;
    for (const [key, list] of groups) {
      const [c, e] = key.split('|');
      const has = new Set(list.map(([i, j, k]) => `${i},${j},${k}`));
      const used = new Set();
      list.sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
      const free = (i, j, k) => has.has(`${i},${j},${k}`) && !used.has(`${i},${j},${k}`);
      for (const [i, j, k] of list) {
        if (used.has(`${i},${j},${k}`)) continue;
        let i1 = i;
        while (free(i1 + 1, j, k)) i1++;
        let k1 = k;
        const rowFree = (kk, jj) => {
          for (let ii = i; ii <= i1; ii++) if (!free(ii, jj, kk)) return false;
          return true;
        };
        while (rowFree(k1 + 1, j)) k1++;
        let j1 = j;
        const slabFree = (jj) => {
          for (let kk = k; kk <= k1; kk++) if (!rowFree(kk, jj)) return false;
          return true;
        };
        while (slabFree(j1 + 1)) j1++;
        for (let jj = j; jj <= j1; jj++) for (let kk = k; kk <= k1; kk++) for (let ii = i; ii <= i1; ii++) used.add(`${ii},${jj},${kk}`);
        const box = [r(i * L - pivot[0]), r(j * L - pivot[1]), r(k * L - pivot[2]), r((i1 + 1) * L - pivot[0]), r((j1 + 1) * L - pivot[1]), r((k1 + 1) * L - pivot[2]), c];
        if (e === '1') box.push(1);
        out.push(box);
      }
    }
    return out;
  }
}

// The picture tool sorts boxes by their near corner: every detail is cut into pieces of at most one block per side.
export function splitDetails(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const n = [0, 1, 2].map((a) => Math.max(1, Math.ceil(hi[a] - lo[a] - 1e-9)));
    for (let i = 0; i < n[0]; i++)
      for (let j = 0; j < n[1]; j++)
        for (let k = 0; k < n[2]; k++) {
          const a = [i, j, k];
          const p = [0, 1, 2].map((q) => lo[q] + ((hi[q] - lo[q]) * a[q]) / n[q]);
          const s = [0, 1, 2].map((q) => lo[q] + ((hi[q] - lo[q]) * (a[q] + 1)) / n[q]);
          rawKit.detail(p[0], p[1], p[2], s[0], s[1], s[2], color, opts);
        }
  };
  return kit;
}

// Draws movable parts in their REST POSE (metres -> blocks x 2). poses = { partName: { rx, ry } } degrees: pitch about the part's x axis
// (+z tips up), then yaw about the vertical (+z turns toward +x), both about the part's pivot. skip = part names to leave out.
export function drawParts(kit, at, model, poses = {}, skip = []) {
  for (const [name, part] of Object.entries(model.parts)) {
    if (skip.includes(name)) continue;
    const pose = poses[name];
    if (pose && (pose.rx || pose.ry || pose.rz)) drawTurned(kit, at, part, pose);
    else {
      const [px, py, pz] = part.pivot;
      for (const [x0, y0, z0, x1, y1, z1, c, e] of part.boxes)
        kit.detail(at.x + 2 * (px + x0), 2 * (py + y0), at.z + 2 * (pz + z0), at.x + 2 * (px + x1), 2 * (py + y1), at.z + 2 * (pz + z1), c, e ? { emissive: 1 } : {});
    }
  }
}

// rz first (clockwise as seen from the south, like a clock hand: +y turns toward +x), then rx, then ry.
export function turnPoint([x0, y0, z0], rx, ry, rz = 0) {
  const r = (rz * Math.PI) / 180;
  const x = x0 * Math.cos(r) + y0 * Math.sin(r);
  const y = -x0 * Math.sin(r) + y0 * Math.cos(r);
  const z = z0;
  const p = (rx * Math.PI) / 180;
  const q = (ry * Math.PI) / 180;
  const y1 = y * Math.cos(p) + z * Math.sin(p);
  const z1 = z * Math.cos(p) - y * Math.sin(p);
  return [x * Math.cos(q) + z1 * Math.sin(q), y1, z1 * Math.cos(q) - x * Math.sin(q)];
}
function unturnPoint([x, y, z], rx, ry, rz = 0) {
  const p = (rx * Math.PI) / 180;
  const q = (ry * Math.PI) / 180;
  const x1 = x * Math.cos(q) - z * Math.sin(q);
  const z1 = z * Math.cos(q) + x * Math.sin(q);
  const y1 = y * Math.cos(p) - z1 * Math.sin(p);
  const z2 = z1 * Math.cos(p) + y1 * 0 + y * Math.sin(p);
  const r = (rz * Math.PI) / 180;
  return [x1 * Math.cos(r) - y1 * Math.sin(r), x1 * Math.sin(r) + y1 * Math.cos(r), z2];
}

function drawTurned(kit, at, part, { rx = 0, ry = 0, rz = 0 }) {
  const CELL = 0.1; // metres
  const [px, py, pz] = part.pivot;
  let lo = [1e9, 1e9, 1e9];
  let hi = [-1e9, -1e9, -1e9];
  for (const [x0, y0, z0, x1, y1, z1] of part.boxes)
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
      const w = turnPoint([x, y, z], rx, ry, rz);
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], w[a]);
        hi[a] = Math.max(hi[a], w[a]);
      }
    }
  const cells = new Map();
  const key = (i, j, k) => `${i},${j},${k}`;
  const i0 = Math.floor((px + lo[0]) / CELL);
  const i1 = Math.ceil((px + hi[0]) / CELL);
  const j0 = Math.floor((py + lo[1]) / CELL);
  const j1 = Math.ceil((py + hi[1]) / CELL);
  const k0 = Math.floor((pz + lo[2]) / CELL);
  const k1 = Math.ceil((pz + hi[2]) / CELL);
  for (let i = i0; i < i1; i++)
    for (let j = j0; j < j1; j++)
      for (let k = k0; k < k1; k++) {
        const w = [(i + 0.5) * CELL - px, (j + 0.5) * CELL - py, (k + 0.5) * CELL - pz];
        const l = unturnPoint(w, rx, ry, rz);
        for (const [x0, y0, z0, x1, y1, z1, c, e] of part.boxes)
          if (l[0] >= x0 && l[0] < x1 && l[1] >= y0 && l[1] < y1 && l[2] >= z0 && l[2] < z1) {
            cells.set(key(i, j, k), [c, e]);
            break;
          }
      }
  for (const [id, [c, e]] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, d]) => !cells.has(key(i + a, j + b, k + d)));
    if (!open) continue;
    kit.detail(at.x + 2 * i * CELL, 2 * j * CELL, at.z + 2 * k * CELL, at.x + 2 * (i + 1) * CELL, 2 * (j + 1) * CELL, at.z + 2 * (k + 1) * CELL, c, e ? { emissive: 1 } : {});
  }
}

// Bounding box (metres) of a model's parts at rest, after the given poses. For the size check.
export function modelBounds(model, poses = {}, skip = []) {
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const [name, part] of Object.entries(model.parts)) {
    if (skip.includes(name)) continue;
    const pose = poses[name] || {};
    for (const [x0, y0, z0, x1, y1, z1] of part.boxes)
      for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) {
        const w = turnPoint([x, y, z], pose.rx || 0, pose.ry || 0, pose.rz || 0);
        const p = [part.pivot[0] + w[0], part.pivot[1] + w[1], part.pivot[2] + w[2]];
        for (let a = 0; a < 3; a++) {
          lo[a] = Math.min(lo[a], p[a]);
          hi[a] = Math.max(hi[a], p[a]);
        }
      }
  }
  return { lo, hi };
}
