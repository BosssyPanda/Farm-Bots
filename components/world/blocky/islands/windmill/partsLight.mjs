// Adapted from the founder-approved look sample (look-samples commit 9f34654, blocky/islands/windmill/parts.js). Changes: D0, D20. To re-sync: copy the file again and re-apply the named changes.
// D20: the part of parts.js that needs the voxel world, with no three.js, so it runs in the island worker: `litModel` bakes the lantern light each
//      box of a model takes (world.lightAt near the box at the model's rest position) and returns the model as plain data the page's
//      `createModelParts` (parts.mjs) draws. `waterWheel()` is the overshot wheel's model, unchanged.
//   litModel(world, model, origin: [x, y, z] metres) -> { part: { pivot, boxes: [x0, y0, z0, x1, y1, z1, colour, warm, cool, emissive] } }

const BLOCK = 0.5;
const OFFS = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

// a tiny 0.1 m lattice rasteriser for round things; runs are merged along x
function lattice(cell = 0.1) {
  const cells = new Map();
  const put = (i, j, k, c) => { const key = `${i},${j},${k}`; if (!cells.has(key)) cells.set(key, [i, j, k, c]); };
  return {
    put,
    boxes() {
      const groups = new Map();
      for (const [i, j, k, c] of cells.values()) {
        const key = `${c}|${j}|${k}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(i);
      }
      const out = [];
      const r = (v) => Math.round(v * 1000) / 1000;
      for (const [key, list] of groups) {
        const [c, j, k] = key.split('|');
        list.sort((a, b) => a - b);
        let s = list[0];
        let p = list[0];
        for (let n = 1; n <= list.length; n++) {
          if (n < list.length && list[n] === p + 1) { p = list[n]; continue; }
          out.push([r(s * cell), r(+j * cell), r(+k * cell), r((p + 1) * cell), r((+j + 1) * cell), r((+k + 1) * cell), c]);
          s = list[n];
          p = list[n];
        }
      }
      return out;
    },
  };
}

// The overshot water wheel: radius 1.5 m, 1.2 m wide (z -0.6..0.6), axle along z. Two rim rings, 8 spokes each side, 12 buckets between
// the rims (a plank floor and a lip), a brass hub and an iron axle.
export function waterWheel() {
  const L = lattice(0.1);
  const n = 17;
  for (let i = -n; i < n; i++) {
    for (let j = -n; j < n; j++) {
      const x = (i + 0.5) * 0.1;
      const y = (j + 0.5) * 0.1;
      const r = Math.hypot(x, y);
      for (const k of [-6, -5, 5]) {
        // k indexes lattice cells in z: -6..-5 (west rim), 5..6 (east rim)
        void k;
      }
      if (r > 1.28 && r < 1.5) for (const k of [-6, -5, 5, 4]) L.put(i, j, k, 'plank_dark');
      if (r < 0.28) for (let k = -6; k < 6; k++) L.put(i, j, k, 'brass');
      if (r < 0.12) for (let k = -8; k < 8; k++) L.put(i, j, k, 'iron');
    }
  }
  // spokes
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * Math.PI * 2;
    for (let t = 0.28; t < 1.3; t += 0.05) {
      const x = Math.cos(a) * t;
      const y = Math.sin(a) * t;
      for (const k of [-6, 5]) {
        L.put(Math.floor(x / 0.1), Math.floor(y / 0.1), k, 'timber');
        L.put(Math.floor(x / 0.1 + 0.5), Math.floor(y / 0.1 + 0.5), k, 'timber');
      }
    }
  }
  // buckets: 12 radial planks with a short lip, between the rims
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * Math.PI * 2 + 0.13;
    for (let t = 1.08; t < 1.5; t += 0.05) {
      const x = Math.cos(a) * t;
      const y = Math.sin(a) * t;
      const lip = Math.cos(a + 1.1) * 0.0;
      for (let k = -4; k < 4; k++) L.put(Math.floor(x / 0.1 + lip), Math.floor(y / 0.1), k, 'plank');
    }
    // the bucket's back board, leaning 40 degrees from the radial
    for (let t = 0; t < 0.3; t += 0.05) {
      const x = Math.cos(a) * 1.5 + Math.cos(a + 2.0) * t;
      const y = Math.sin(a) * 1.5 + Math.sin(a + 2.0) * t;
      for (let k = -4; k < 4; k++) L.put(Math.floor(x / 0.1), Math.floor(y / 0.1), k, 'plank_dark');
    }
  }
  return { height: 3, parts: { wheel: { pivot: [0, 0, 0], boxes: L.boxes() } } };
}

export function litModel(world, model, origin) {
  function lightNear(x, y, z) {
    const bx = Math.floor(x / BLOCK);
    const by = Math.floor(y / BLOCK);
    const bz = Math.floor(z / BLOCK);
    let w = 0;
    let c = 0;
    for (const [dx, dy, dz] of OFFS) {
      const [a, b] = world.lightAt(bx + dx, by + dy, bz + dz);
      if (a > w) w = a;
      if (b > c) c = b;
    }
    return [w, c];
  }
  const out = {};
  for (const [name, def] of Object.entries(model.parts)) {
    const at = [origin[0] + def.pivot[0], origin[1] + def.pivot[1], origin[2] + def.pivot[2]];
    const boxes = [];
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of def.boxes) {
      if (emissive) boxes.push([x0, y0, z0, x1, y1, z1, colour, 1, 0, 1]);
      else {
        const [warm, cool] = lightNear(at[0] + (x0 + x1) / 2, at[1] + (y0 + y1) / 2, at[2] + (z0 + z1) / 2);
        boxes.push([x0, y0, z0, x1, y1, z1, colour, warm, cool, 0]);
      }
    }
    out[name] = { pivot: def.pivot.slice(), boxes };
  }
  return out;
}
