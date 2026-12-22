// WINDMILL WORKS: helpers shared by the two landmark mills (towermill.js, twinmill.js) and the creatures.
// Nothing here is a building. It holds three things:
//   Raster          a 0.05 m lattice that turns thin shapes (struts, gear teeth) into few merged boxes (METRES)
//   splitDetails    wraps a kit so every free box is cut into pieces of at most one block per side (the picture tool
//                   sorts boxes by their near corner, so long thin boxes would vanish under their neighbours)
//   drawModel       draws a model's movable parts in their REST POSE with kit.detail (metres -> blocks x 2). A part may be
//                   given a rest turn { axis: 'z' | 'x', deg }; its boxes are then rasterised on a 0.1 m lattice, turned about
//                   the part's pivot. The game turns the part itself; this is for the picture tool only.

export const L = 0.05;

export class Raster {
  constructor(cell = L) {
    this.cell = cell;
    this.cells = new Map();
  }
  put(i, j, k, c, e) {
    const key = `${i},${j},${k}`;
    if (!this.cells.has(key)) this.cells.set(key, [i, j, k, c, e ? 1 : 0]);
  }
  box(x0, y0, z0, x1, y1, z1, c, e) {
    const s = this.cell;
    const a = [x0, y0, z0].map((v) => Math.round(v / s));
    const b = [x1, y1, z1].map((v) => Math.round(v / s));
    for (let i = a[0]; i < b[0]; i++) for (let j = a[1]; j < b[1]; j++) for (let k = a[2]; k < b[2]; k++) this.put(i, j, k, c, e);
  }
  // greedy merge into boxes (metres), each shifted by -pivot
  boxes(pivot = [0, 0, 0]) {
    const s = this.cell;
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
        const box = [r(i * s - pivot[0]), r(j * s - pivot[1]), r(k * s - pivot[2]), r((i1 + 1) * s - pivot[0]), r((j1 + 1) * s - pivot[1]), r((k1 + 1) * s - pivot[2]), c];
        if (e === '1') box.push(1);
        out.push(box);
      }
    }
    return out;
  }
}

// Cut every free box into pieces of at most one block per side.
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

// Turn the boxes of one part about its pivot (rest turn) and return merged boxes in the same shape, still relative to the pivot.
function turnedBoxes(part, axis, deg) {
  const th = (deg * Math.PI) / 180;
  const cs = Math.cos(th);
  const sn = Math.sin(th);
  const cell = 0.1;
  const r = new Raster(cell);
  // 'z': turn in the x-y plane, +deg moves the tip of an arm that points up toward +x (clockwise seen from the south).
  // 'x': turn in the z-y plane, +deg moves the tip of an arm that points up toward +z.
  const fwd = (a, b) => [a * cs + b * sn, -a * sn + b * cs];
  const inv = (a, b) => [a * cs - b * sn, a * sn + b * cs];
  for (const [x0, y0, z0, x1, y1, z1, c, e] of part.boxes) {
    const [ua0, ua1, ub0, ub1] = axis === 'z' ? [x0, x1, y0, y1] : [z0, z1, y0, y1];
    const corners = [fwd(ua0, ub0), fwd(ua1, ub0), fwd(ua0, ub1), fwd(ua1, ub1)];
    const minA = Math.min(...corners.map((q) => q[0]));
    const maxA = Math.max(...corners.map((q) => q[0]));
    const minB = Math.min(...corners.map((q) => q[1]));
    const maxB = Math.max(...corners.map((q) => q[1]));
    const depth0 = axis === 'z' ? z0 : x0;
    const depth1 = axis === 'z' ? z1 : x1;
    const d0 = Math.round(depth0 / cell);
    const d1 = Math.max(d0 + 1, Math.round(depth1 / cell));
    for (let ia = Math.floor(minA / cell); ia <= Math.ceil(maxA / cell); ia++)
      for (let ib = Math.floor(minB / cell); ib <= Math.ceil(maxB / cell); ib++) {
        const [qa, qb] = inv((ia + 0.5) * cell, (ib + 0.5) * cell);
        if (qa < ua0 || qa >= ua1 || qb < ub0 || qb >= ub1) continue;
        for (let d = d0; d < d1; d++) {
          if (axis === 'z') r.put(ia, ib, d, c, e);
          else r.put(d, ib, ia, c, e);
        }
      }
  }
  return r.boxes([0, 0, 0]);
}

// Draw every movable part of a model with kit.detail, at the model origin (at.x, ground, at.z), metres -> blocks x 2.
// rest = { partName: { axis: 'z' | 'x', deg } } turns that part about its pivot first.
export function drawModel(rawKit, at, model, rest = {}, skip = []) {
  const kit = splitDetails(rawKit);
  for (const [name, part] of Object.entries(model.parts)) {
    if (skip.includes(name)) continue;
    const [px, py, pz] = part.pivot;
    const turn = rest[name];
    const boxes = turn && turn.deg ? turnedBoxes(part, turn.axis, turn.deg) : part.boxes;
    for (const [x0, y0, z0, x1, y1, z1, c, e] of boxes)
      kit.detail(at.x + 2 * (px + x0), 2 * (py + y0), at.z + 2 * (pz + z0), at.x + 2 * (px + x1), 2 * (py + y1), at.z + 2 * (pz + z1), c, e ? { emissive: 1 } : {});
  }
}

// colour may be a function (x, z) -> name for boards and checks.
// Octagon-ish slab of cells: width w (even), corner cut k (0 = square). Cells x, z in -w/2 .. w/2-1 relative to the centre.
export function slab(kit, ax, az, y, w, k, colour, hole = 0) {
  const h = w / 2;
  for (let x = -h; x < h; x++)
    for (let z = -h; z < h; z++) {
      const a = h - Math.abs(x + 0.5);
      const b = h - Math.abs(z + 0.5);
      if (a + b < k + 0.5 && k > 0) continue;
      if (hole) {
        const ih = hole / 2;
        if (Math.abs(x + 0.5) < ih && Math.abs(z + 0.5) < ih) continue;
      }
      kit.set(ax + x, y, az + z, typeof colour === 'function' ? colour(x, z) : colour);
    }
}
