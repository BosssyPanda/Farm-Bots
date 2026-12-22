// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/landmarkKit.js, option B only). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Shared helpers of the two Clockwork Workshop landmarks (gearTower.js, gearMill.js). Movable parts are plain boxes in METRES; they are
// rasterised here on a 0.05 m lattice (first put wins, so nothing overlaps) and merged greedily into few boxes. The picture tool and the
// game sort boxes by their near corner, so every free detail is cut into pieces of at most one block per side (splitDetails).

export const L = 0.05;

export class Raster {
  constructor() {
    this.cells = new Map();
  }
  put(i, j, k, c, e) {
    const key = `${i},${j},${k}`;
    if (!this.cells.has(key)) this.cells.set(key, [i, j, k, c, e ? 1 : 0]);
  }
  box(x0, y0, z0, x1, y1, z1, c, e) {
    const a = [x0, y0, z0].map((v) => Math.round(v / L));
    const b = [x1, y1, z1].map((v) => Math.round(v / L));
    for (let i = a[0]; i < b[0]; i++) for (let j = a[1]; j < b[1]; j++) for (let k = a[2]; k < b[2]; k++) this.put(i, j, k, c, e);
  }
  // like box() but the new colour REPLACES whatever is already in those cells (for studs and glowing cores laid over a finished wheel)
  force(x0, y0, z0, x1, y1, z1, c, e) {
    const a = [x0, y0, z0].map((v) => Math.round(v / L));
    const b = [x1, y1, z1].map((v) => Math.round(v / L));
    for (let i = a[0]; i < b[0]; i++) for (let j = a[1]; j < b[1]; j++) for (let k = a[2]; k < b[2]; k++) this.cells.set(`${i},${j},${k}`, [i, j, k, c, e ? 1 : 0]);
  }
  cube(x, y, z, t, c, e) {
    const n = Math.max(1, Math.round(t / L));
    const i0 = Math.round(x / L - n / 2);
    const j0 = Math.round(y / L - n / 2);
    const k0 = Math.round(z / L - n / 2);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) this.put(i0 + i, j0 + j, k0 + k, c, e);
  }
  strut(p, q, t, c, e) {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const n = Math.max(1, Math.ceil(d / L));
    for (let s = 0; s <= n; s++) this.cube(p[0] + ((q[0] - p[0]) * s) / n, p[1] + ((q[1] - p[1]) * s) / n, p[2] + ((q[2] - p[2]) * s) / n, t, c, e);
  }
  boxes(pivot) {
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

// A toothed wheel whose axis runs along x (it faces east or west). All numbers in METRES, relative to the part pivot (the centre of the
// wheel, x = the middle of the plate). rTip = tooth tips, rRoot = tooth roots, rim = rim width inwards from the root, `spokes` straight
// spokes of width spokeW, a hub disc of radius hubR (thicker than the plate by hubExtra on the inner (-x) face only) and an axle square of side axleW.
// teeth tooth centres start at angle `phase` (degrees, measured from +z toward +y). Colours: rimColour (plate), hubColour (hub and axle).
export function wheelBoxes({ rTip, rRoot, teeth = 0, rim = 0.2, spokes = 6, spokeW = 0.12, hubR = 0.3, hubExtra = 0.05, thick = 0.25, axleW = 0.1, phase = 0, rimColour, hubColour, toothColour = rimColour, spokeColour = rimColour, hollow = true }) {
  const r = new Raster();
  const R = Math.ceil(rTip / L) + 1;
  const half = thick / 2;
  const step = (Math.PI * 2) / Math.max(teeth, 1);
  for (let j = -R; j <= R; j++)
    for (let k = -R; k <= R; k++) {
      const yy = (j + 0.5) * L;
      const zz = (k + 0.5) * L;
      const d = Math.hypot(yy, zz);
      if (d > rTip) continue;
      const a = Math.atan2(yy, zz);
      let colour = null;
      let deep = false; // part of the hub (thicker)
      if (d <= axleW * 0.75) colour = hubColour; // axle (drawn longer below)
      else if (d <= hubR) {
        colour = hubColour;
        deep = true;
      } else if (d <= rRoot) {
        if (d >= rRoot - rim || !hollow) colour = rimColour;
        else {
          for (let s = 0; s < spokes; s++) {
            const ang = (s * Math.PI * 2) / spokes + (phase * Math.PI) / 180;
            const along = zz * Math.cos(ang) + yy * Math.sin(ang);
            const across = Math.abs(-zz * Math.sin(ang) + yy * Math.cos(ang));
            if (along > 0 && across <= spokeW / 2) colour = spokeColour;
          }
        }
      } else if (teeth > 0) {
        const f = (((a - (phase * Math.PI) / 180) / step) % 1 + 1) % 1; // 0 = tooth centre line at f 0
        const dist = Math.min(f, 1 - f) * step * d; // arc distance from the nearest tooth centre line
        const pitch = (Math.PI * 2 * rRoot) / teeth;
        const widthHere = 0.25 * pitch * (1 - 0.35 * ((d - rRoot) / Math.max(rTip - rRoot, 0.01)));
        if (dist <= widthHere) colour = toothColour;
      }
      if (!colour) continue;
      const x0 = deep ? -half - hubExtra : -half;
      const x1 = half;
      r.box(x0, yy - L / 2, zz - L / 2, x1, yy + L / 2, zz + L / 2, colour);
    }
  return r;
}

// One tool: draw a part's boxes at its pivot (metres -> blocks x 2). model origin = the footprint centre on the ground.
export function drawParts(kit, at, model, only) {
  for (const [name, part] of Object.entries(model.parts)) {
    if (only && !only.includes(name)) continue;
    const [px, py, pz] = part.pivot;
    for (const [x0, y0, z0, x1, y1, z1, c, e] of part.boxes) {
      kit.detail(at.x + 2 * (px + x0), 2 * (py + y0), at.z + 2 * (pz + z0), at.x + 2 * (px + x1), 2 * (py + y1), at.z + 2 * (pz + z1), c, e ? { emissive: 1 } : {});
    }
  }
}

// kit whose detail() is cut into pieces of at most one block per side.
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

export const deepCopy = (o) => JSON.parse(JSON.stringify(o));
