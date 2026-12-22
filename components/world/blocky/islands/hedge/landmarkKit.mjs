// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/landmarkKit.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// Small helpers shared by the two Hedge Maze landmarks (belvedere.js, topiaryTree.js) and creatures.js.
// Not an island plan: no positions of the island live here.
//
//   helpers(kit, at)  -> { F, S, D, L, A }  all take coordinates RELATIVE to `at` (blocks; 1 block = 0.5 m).
//      F(x0,y0,z0,x1,y1,z1,colour)       kit.fill, inclusive cells
//      S(x,y,z,colour)                   kit.set
//      D(x0,y0,z0,x1,y1,z1,colour,opts)  kit.detail, continuous block coordinates; any box longer than 1 block on an axis
//                                        is cut into 1-block pieces (the picture tool paints boxes by their minimum corner,
//                                        so long thin boxes would vanish under their neighbours)
//      L(x,y,z)                          kit.lantern
//      A(name,x,y,z)                     kit.anchor, written in ABSOLUTE coordinates (at added) as the contract demands
//   drawParts(kit, at, items)  draws plain-data movable parts (metres) at rest as a 0.025 m cell map (copy of the technique in
//                              blocky/islands/market/creatures.js). item = { parts, x, y, z, scale, turns }; x, y, z in METRES
//                              from `at`; turns = quarter turns about y (0 = facing +z).

import { PALETTE } from '../../grid.mjs';

export function helpers(kit, at) {
  const ax = at.x;
  const az = at.z;
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const cuts = (a, b) => {
    const n = Math.max(1, Math.ceil((b - a) / 1 - 1e-6));
    const out = [];
    for (let i = 0; i < n; i++) out.push([a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]);
    return out;
  };
  const D = (x0, y0, z0, x1, y1, z1, c, o) => {
    if (x0 > x1) [x0, x1] = [x1, x0];
    if (y0 > y1) [y0, y1] = [y1, y0];
    if (z0 > z1) [z0, z1] = [z1, z0];
    for (const [a, b] of cuts(x0, x1))
      for (const [e, f] of cuts(y0, y1))
        for (const [g, h] of cuts(z0, z1)) kit.detail(ax + a, e, az + g, ax + b, f, az + h, c, o);
  };
  const L = (x, y, z) => kit.lantern(ax + x, y, az + z);
  const A = (name, x, y, z) => kit.anchor(name, ax + x, y, az + z);
  return { F, S, D, L, A };
}

export function drawParts(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const CELL = 0.025;
  const cells = new Map();
  const glow = new Set();
  const key = (i, j, k) => `${i},${j},${k}`;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  const place = (part, x, y, z, s, turns) => {
    const [px, py, pz] = part.pivot;
    for (const bx of part.boxes) {
      const [x0, y0, z0, x1, y1, z1, colour, emi] = bx;
      if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
      let ax0 = px + x0;
      let ax1 = px + x1;
      let az0 = pz + z0;
      let az1 = pz + z1;
      for (let t = 0; t < (turns & 3); t++) [ax0, ax1, az0, az1] = [az0, az1, -ax1, -ax0];
      const i0 = snap(x + ax0 * s);
      const i1 = Math.max(i0 + 1, snap(x + ax1 * s));
      const j0 = snap(y + (py + y0) * s);
      const j1 = Math.max(j0 + 1, snap(y + (py + y1) * s));
      const k0 = snap(z + az0 * s);
      const k1 = Math.max(k0 + 1, snap(z + az1 * s));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) {
        cells.set(key(i, j, k), colour);
        if (emi) glow.add(key(i, j, k));
      }
    }
  };
  for (const it of items) for (const p of Object.values(it.parts)) place(p, it.x || 0, it.y || 0, it.z || 0, it.scale || 1, it.turns || 0);
  const c2 = CELL * 2;
  for (const [id, colour] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    if (j < 0) continue;
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)));
    if (!open) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour, glow.has(id) ? { emissive: 1 } : {});
  }
}

// solidify(boxes): boxes may overlap while you author them (a later box wins); the result has the same shape but NO overlap,
// merged greedily into few boxes. Edges snap to the 0.025 m lattice. Use it on every part that has layered detail.
export function solidify(boxes) {
  const CELL = 0.025;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  const cells = new Map();
  for (const [x0, y0, z0, x1, y1, z1, c, e] of boxes) {
    const a = [snap(x0), snap(y0), snap(z0)];
    const b = [snap(x1), snap(y1), snap(z1)];
    for (let i = a[0]; i < b[0]; i++) for (let j = a[1]; j < b[1]; j++) for (let k = a[2]; k < b[2]; k++) cells.set(`${i},${j},${k}`, `${c}|${e ? 1 : 0}`);
  }
  const keys = [...cells.keys()].map((s) => s.split(',').map(Number)).sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
  const done = new Set();
  const out = [];
  const same = (i, j, k, v) => cells.get(`${i},${j},${k}`) === v && !done.has(`${i},${j},${k}`);
  for (const [i, j, k] of keys) {
    const id = `${i},${j},${k}`;
    if (done.has(id)) continue;
    const v = cells.get(id);
    let ex = i;
    while (same(ex + 1, j, k, v)) ex++;
    let ez = k;
    outer: for (;;) {
      for (let x = i; x <= ex; x++) if (!same(x, j, ez + 1, v)) break outer;
      ez++;
    }
    let ey = j;
    outer2: for (;;) {
      for (let z = k; z <= ez; z++) for (let x = i; x <= ex; x++) if (!same(x, ey + 1, z, v)) break outer2;
      ey++;
    }
    for (let y = j; y <= ey; y++) for (let z = k; z <= ez; z++) for (let x = i; x <= ex; x++) done.add(`${x},${y},${z}`);
    const [c, em] = v.split('|');
    const box = [i * CELL, j * CELL, k * CELL, (ex + 1) * CELL, (ey + 1) * CELL, (ez + 1) * CELL, c];
    if (em === '1') box.push(1);
    out.push(box.map((n) => (typeof n === 'number' ? Math.round(n * 1000) / 1000 : n)));
  }
  return out;
}
