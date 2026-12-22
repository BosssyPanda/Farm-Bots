// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/landmarkKit.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// SIGNAL LIGHTHOUSE: shared helpers of the two landmark files (lighthouseA.js, lighthouseB.js) and their movable-part data.
// One block = 0.5 m. +z south, +x east, y = 0 the first course above the ground. Parts are plain boxes in METRES,
// model origin = the block edge at.x / at.z (the centre of the tower) on the ground, y up, +z = the model's front.
// A box is [x0, y0, z0, x1, y1, z1, colourName, emissive?], relative to its part's pivot; every edge is on the 0.05 m lattice;
// boxes inside one part never overlap in volume (checked by checkModel()).

import { PALETTE } from '../../grid.mjs';

// ---------------------------------------------------------------- drawing parts in the rest pose (picture tool only)
// Every box becomes kit.detail boxes; anything longer than 1.2 blocks is cut into 1-block pieces so the picture tool's
// painter order cannot hide it (Market Town lesson 2).
export function drawParts(kit, at, model, only, yOff = 0) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  for (const [name, part] of Object.entries(model.parts)) {
    if (only && !only.includes(name)) continue;
    const [px, py, pz] = part.pivot;
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of part.boxes) {
      if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}" in part ${name}`);
      const bx0 = ax + (px + x0) * 2;
      const bx1 = ax + (px + x1) * 2;
      const by0 = (py + y0 + yOff) * 2;
      const by1 = (py + y1 + yOff) * 2;
      const bz0 = az + (pz + z0) * 2;
      const bz1 = az + (pz + z1) * 2;
      const cut = (a, b) => {
        if (b - a <= 1.2) return [[a, b]];
        const out = [];
        for (let v = a; v < b - 1e-9; v += 1) out.push([v, Math.min(b, v + 1)]);
        return out;
      };
      for (const [xa, xb] of cut(bx0, bx1)) for (const [za, zb] of cut(bz0, bz1)) kit.detail(xa, by0, za, xb, by1, zb, colour, emissive ? { emissive: 1 } : {});
    }
  }
}

// Checks a model: known colours, 0.05 m lattice, no overlap inside a part. Returns a list of problems (empty = fine).
export function checkModel(model, step = 0.05) {
  const problems = [];
  const lat = (v) => Math.abs(v / step - Math.round(v / step)) < 1e-6;
  for (const [name, part] of Object.entries(model.parts)) {
    part.boxes.forEach((b, i) => {
      if (!PALETTE[b[6]]) problems.push(`${name}[${i}] colour ${b[6]}`);
      for (let k = 0; k < 6; k++) if (!lat(b[k])) problems.push(`${name}[${i}] off lattice ${b[k]}`);
      if (!(b[3] > b[0] && b[4] > b[1] && b[5] > b[2])) problems.push(`${name}[${i}] empty`);
    });
    for (let i = 0; i < part.boxes.length; i++)
      for (let j = i + 1; j < part.boxes.length; j++) {
        const a = part.boxes[i];
        const b = part.boxes[j];
        if (a[0] < b[3] - 1e-9 && b[0] < a[3] - 1e-9 && a[1] < b[4] - 1e-9 && b[1] < a[4] - 1e-9 && a[2] < b[5] - 1e-9 && b[2] < a[5] - 1e-9) problems.push(`${name}: boxes ${i} and ${j} overlap`);
      }
  }
  return problems;
}

const r3 = (v) => Math.round(v * 1000) / 1000;
export const copyModel = (m) => ({ height: m.height, parts: Object.fromEntries(Object.entries(m.parts).map(([k, p]) => [k, { pivot: p.pivot.slice(), boxes: p.boxes.map((b) => b.slice()) }])) });

// ---------------------------------------------------------------- the beam: a cone of 0.5 m beacon blocks along +z
// The part pivot is the lamp centre. The cone starts at 0.9 m in front of the pivot and grows in six steps from a 0.5 m
// core to 5.5 m across over `length` metres. Each step is a disc cut into 0.5 m rows (one box per row), so no boxes overlap.
// The scene draws it additive at 35 percent and turns the pivot about the vertical axis (one turn per 8 s).
export function beamModel({ lamp = [0, 12.75, 0], length = 40, steps = 10, r0 = 1.0, r1 = 3.5, colour = 'beacon' } = {}) {
  const boxes = [];
  const z0 = 0.9;
  const seg = Math.round((length - z0) / steps / 0.05) * 0.05;
  for (let k = 0; k < steps; k++) {
    const rk = r0 + ((r1 - r0) * k) / (steps - 1);
    const za = r3(z0 + k * seg);
    const zb = r3(z0 + (k + 1) * seg);
    const n = Math.max(1, Math.round(rk / 0.5));
    for (let j = -n; j < n; j++) {
      const c = (j + 0.5) * 0.5;
      const w = Math.sqrt(Math.max(0, rk * rk - (Math.abs(c) - 0.25) * (Math.abs(c) - 0.25)));
      const hw = Math.max(0.25, Math.round(w / 0.5) * 0.5 - (n === 1 ? 0 : 0));
      boxes.push([-hw, r3(j * 0.5), za, hw, r3(j * 0.5 + 0.5), zb, colour, 1]);
    }
  }
  return { height: lamp[1], parts: { beam: { pivot: lamp.slice(), boxes } } };
}

// Draws the beam as bare boxes (the preview has no additive blending, so it is opt-in: opts.beam).
export function drawBeam(kit, at, model) {
  drawParts(kit, at, model);
}

// ---------------------------------------------------------------- the turning lens (shared): pivot = lamp centre, front panel faces +z
export const lensBoxes = () => {
  const b = [];
  // hub pole and top / bottom plates
  b.push([-0.1, -0.5, -0.1, 0.1, 0.5, 0.1, 'brass']);
  b.push([-0.55, -0.6, -0.55, 0.55, -0.5, 0.55, 'brass']);
  b.push([-0.55, 0.5, -0.55, 0.55, 0.6, 0.55, 'brass']);
  // lit lens panels, front (+z) and back (-z): glass 1.0 wide, 0.9 tall in a brass frame
  for (const s of [1, -1]) {
    const z0 = s > 0 ? 0.65 : -0.8;
    const z1 = s > 0 ? 0.8 : -0.65;
    b.push([-0.4, -0.4, z0, 0.4, 0.4, z1, 'beacon', 1]);
    b.push([-0.5, -0.5, z0, 0.5, -0.4, z1, 'brass']);
    b.push([-0.5, 0.4, z0, 0.5, 0.5, z1, 'brass']);
    b.push([-0.5, -0.4, z0, -0.4, 0.4, z1, 'brass']);
    b.push([0.4, -0.4, z0, 0.5, 0.4, z1, 'brass']);
  }
  // dark shutter panels east and west, so the turning reads
  for (const s of [1, -1]) {
    const x0 = s > 0 ? 0.65 : -0.8;
    const x1 = s > 0 ? 0.8 : -0.65;
    b.push([x0, -0.5, -0.5, x1, 0.5, 0.5, 'lamp_off']);
  }
  // spokes from the hub to the panels (below and above the glass)
  b.push([-0.05, -0.5, 0.1, 0.05, -0.45, 0.65, 'brass']);
  b.push([-0.05, -0.5, -0.65, 0.05, -0.45, -0.1, 'brass']);
  return b;
};
