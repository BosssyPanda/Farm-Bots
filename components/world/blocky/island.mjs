// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/island.js). Changes: D0, D2, D3 (meshWorld comes from voxels-core.mjs, so building runs in a Web Worker). To re-sync: copy the file again and re-apply the named changes.
// Home Farm, composed in half-metre blocks. Layout follows BRIEF.md section 4 (all distances doubled,
// because the unit here is the block). Ground surface is y = 0; ground blocks sit at y = -1 and below.

import { B, VoxelWorld, createKit, bakeLight } from './grid.mjs';
import { meshWorld } from './voxels-core.mjs';
import { mulberry32, fbm2, hash2, clamp } from './shared/util.mjs';
import { build as buildBarn } from './buildings/barn.mjs';
import { build as buildWindmill } from './buildings/windmill.mjs';
import { build as buildFarmhouse } from './buildings/farmhouse.mjs';
import * as smalls from './buildings/smalls.mjs';
import * as trees from './buildings/trees.mjs';
import * as props from './buildings/props.mjs';

const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));

// The site plan, in blocks. Buildings are centred on these points.
export const SITE = {
  field: { bx0: -12, bz0: 2, cols: 12, rows: 8, y: 0 },
  barn: [20, -17],
  windmill: [-24, -19],
  farmhouse: [-31, 6],
  mill: [33, 0],
  coop: [5, -13],
  well: [-19, -6],
  pond: [28, 11, 7.4, 5.2],
};

// D2: `soil: false` leaves the field's inside as the island's own grass block (fence, gate and path border unchanged).
export function buildIsland(seed = 20261212, { soil = true } = {}) {
  const rnd = mulberry32(seed);
  const W = new VoxelWorld([-58, -58, -50], [57, 46, 49]);
  const kit = createKit(W, seed ^ 0x51ed);
  const set = (x, y, z, name) => W.set(x, y, z, B[name]);

  // ------------------------------------------------------------ shape of the land
  const flatRects = [
    [-18, -4, 17, 23], // field, border, fence, gate
    [6, -28, 42, -4], // barn, silo, yard
    [-44, -8, -20, 20], // farmhouse, porch, woodshed, flower rows
    [16, -6, 42, 22], // pond, mill hut, stream
    [-36, -30, -12, -8], // windmill
    [-2, -20, 14, -4], // coop and its run
  ];
  const inFlat = (x, z) => flatRects.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  const mask = (x, z) => {
    const e = (x / 46.6) ** 2 + (z / 38.6) ** 2;
    if (inFlat(x, z)) return Math.min(0.82, e);
    return e + (fbm2(x * 0.065 + 5.2, z * 0.065 + 9.1) - 0.5) * 0.34;
  };
  const rise = (x, z) => {
    if (inFlat(x, z)) return 0;
    const h =
      5.2 * gauss(x, z, -2, -31, 10) + // the oak's hill, behind the field
      2.6 * gauss(x, z, 39, -2, 6) +
      2.4 * gauss(x, z, -37, 26, 7) +
      2.2 * gauss(x, z, 12, 30, 8) +
      (fbm2(x * 0.11 + 40, z * 0.11 + 3) - 0.5) * 2.2;
    return clamp(Math.round(h), 0, 6);
  };
  const tops = new Map();
  const key = (x, z) => x * 4096 + z;
  for (let z = W.oz; z < W.oz + W.nz; z++) {
    for (let x = W.ox; x < W.ox + W.nx; x++) {
      const m = mask(x + 0.5, z + 0.5);
      if (m >= 1) continue;
      const top = -1 + rise(x + 0.5, z + 0.5);
      const thick =
        6 +
        18 * Math.pow(1 - m, 0.8) +
        22 * gauss(x, z, -10, -4, 18) +
        16 * gauss(x, z, 18, 6, 14) +
        10 * gauss(x, z, -28, 12, 10) +
        (fbm2(x * 0.15 + 11, z * 0.15 + 23) - 0.5) * 8;
      let bottom = top - Math.max(4, Math.round(thick));
      // Stalactites: lone columns, two blocks thick, that hang further.
      const spike = hash2((x >> 1) * 7 + 3, (z >> 1) * 13 + 1);
      if (m < 0.92 && spike > 0.9) bottom -= 3 + Math.floor(hash2(x >> 1, z >> 1) * 8);
      bottom = Math.max(bottom, W.oy);
      tops.set(key(x, z), top);
      for (let y = top; y >= bottom; y--) {
        const d = top - y;
        let name;
        if (d === 0) name = 'grass';
        else if (d < 8) name = 'dirt';
        else if (d < 14) name = fbm2(x * 0.2, y * 0.2 + z * 0.2) > 0.6 ? 'cobble' : 'stone';
        else if (d < 21) name = 'strata';
        else if (d < 31) name = 'rock';
        else name = 'deep';
        if (y - bottom < 3 && d > 12) name = d > 24 ? 'deep' : 'rock';
        W.set(x, y, z, B[name]);
      }
    }
  }
  const isLand = (x, z) => tops.has(key(x, z));
  const ground = (x, z) => (isLand(x, z) ? tops.get(key(x, z)) + 1 : null);
  const topName = (x, z) => (isLand(x, z) ? kit.get(x, tops.get(key(x, z)), z) : null);
  const setTop = (x, z, name) => {
    if (isLand(x, z)) set(x, tops.get(key(x, z)), z, name);
  };
  // D2: with `soil: false` the field's inside is grass, but nothing may be planted there, so every later pass
  // (tufts, bushes, pumpkins) sees the same cells as before and the random sequence is unchanged.
  const inSoilRows = (x, z) => !soil && x >= SITE.field.bx0 && x <= SITE.field.bx0 + SITE.field.cols * 2 - 1 && z >= SITE.field.bz0 && z <= SITE.field.bz0 + SITE.field.rows * 2 - 1;
  const free = (x, z) => !inSoilRows(x, z) && topName(x, z) === 'grass' && W.get(x, ground(x, z), z) === 0;

  // Crystal seams under the island (6 clusters) and vines draped over the rim.
  for (const [cx, cz] of [[-12, -6], [18, 6], [-28, 12], [4, 18], [-18, -22], [28, -16]]) {
    if (!isLand(cx, cz)) continue;
    let y = tops.get(key(cx, cz));
    while (W.get(cx, y - 1, cz) !== 0) y--;
    kit.blob(cx, y + 1, cz, 2.6, 'crystal', { ry: 3.4 });
    kit.blob(cx + 2, y + 3, cz - 1, 1.6, 'crystal', { ry: 2.2 });
    kit.count('crystal clusters');
  }
  for (let z = W.oz + 1; z < W.oz + W.nz - 1; z++) {
    for (let x = W.ox + 1; x < W.ox + W.nx - 1; x++) {
      if (!isLand(x, z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (isLand(x + dx, z + dz) || rnd() > 0.2) continue;
        const top = tops.get(key(x, z));
        const len = 2 + Math.floor(rnd() * 7);
        for (let k = 0; k < len; k++) kit.add(x + dx, top - k, z + dz, k % 3 === 2 ? 'leaf_light' : 'leaf');
        kit.count('vines');
      }
    }
  }

  // ------------------------------------------------------------ the crop field, its border and fence
  const F = SITE.field;
  const fx0 = F.bx0;
  const fx1 = F.bx0 + F.cols * 2 - 1;
  const fz0 = F.bz0;
  const fz1 = F.bz0 + F.rows * 2 - 1;
  for (let z = fz0 - 2; z <= fz1 + 2; z++) {
    for (let x = fx0 - 2; x <= fx1 + 2; x++) {
      const inside = x >= fx0 && x <= fx1 && z >= fz0 && z <= fz1;
      setTop(x, z, inside ? (soil ? 'soil' : 'grass') : 'path');
    }
  }
  kit.count('field tiles', F.cols * F.rows);
  {
    const a = fx0 - 3;
    const b = fx1 + 4;
    const c = fz0 - 3;
    const d = fz1 + 4;
    smalls.fenceRun(kit, a, c, b, c);
    // The gate posts stand at x = -2 and 2 m, in the gaps between the wooden column numbers (they stood on columns 4 and 7).
    smalls.fenceRun(kit, a, d, b, d, { gate: [-4, 4] });
    smalls.fenceRun(kit, a, c, a, d);
    smalls.fenceRun(kit, b, c, b, d);
  }

  // ------------------------------------------------------------ paths (three, about 2 m wide)
  const pathLine = (ax, az, bx, bz, half = 1.6) => {
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= len; s += 0.5) {
      const px = ax + ((bx - ax) * s) / len;
      const pz = az + ((bz - az) * s) / len;
      for (let dz = -3; dz <= 3; dz++)
        for (let dx = -3; dx <= 3; dx++) {
          if (Math.hypot(dx, dz) > half + (hash2(Math.floor(px) + dx, Math.floor(pz) + dz) - 0.5) * 0.9) continue;
          const x = Math.floor(px) + dx;
          const z = Math.floor(pz) + dz;
          if (topName(x, z) === 'grass') setTop(x, z, 'path');
        }
    }
  };
  pathLine(-22, 6, -16, 6); // farmhouse porch to the field
  pathLine(0, 22, 0, 28); // out of the south gate
  pathLine(0, 27, -19, 25);
  pathLine(-19, 25, -21, 9);
  pathLine(16, 8, 20, -5); // field to the barn doors
  pathLine(20, -5, 2, -3);
  pathLine(2, -3, -23, -9); // on to the windmill
  pathLine(17, 9, 20, 10); // to the pond
  kit.count('paths', 3);

  // ------------------------------------------------------------ pond, stream and the lip of the fall
  const [pcx, pcz, prx, prz] = SITE.pond;
  const pondE = (x, z) => ((x + 0.5 - pcx) / prx) ** 2 + ((z + 0.5 - pcz) / prz) ** 2;
  for (let z = pcz - 9; z <= pcz + 9; z++) {
    for (let x = pcx - 11; x <= pcx + 11; x++) {
      if (!isLand(x, z)) continue;
      const e = pondE(x, z);
      if (e < 1) {
        set(x, -1, z, 'water');
        set(x, -2, z, e < 0.55 ? 'water' : 'sand');
        set(x, -3, z, 'sand');
      } else if (e < 1.45 && topName(x, z) === 'grass') {
        setTop(x, z, 'sand');
      }
    }
  }
  // A mill race under the wheel.
  for (let z = SITE.mill[1] + 4; z <= pcz - 3; z++) {
    for (let x = SITE.mill[0] - 2; x <= SITE.mill[0] + 2; x++) {
      if (!isLand(x, z) || pondE(x, z) < 1) continue;
      set(x, -1, z, 'water');
      set(x, -2, z, 'cobble');
    }
  }
  const fall = { x0: 0, x1: 0, z0: 0, z1: 0, axis: 'z' };
  {
    let px = pcx + 5;
    let pz = pcz + 3;
    const dir = [0.5, 0.866];
    let last = [Math.floor(px), Math.floor(pz)];
    for (let s = 0; s < 40; s += 0.5) {
      const x = Math.floor(px);
      const z = Math.floor(pz);
      if (!isLand(x, z)) break;
      for (let w = 0; w < 3; w++) {
        if (!isLand(x + w, z)) continue;
        set(x + w, -1, z, 'water');
        if (W.get(x + w, -2, z) !== 0) set(x + w, -2, z, 'cobble');
        last = [x, z];
      }
      for (const [dx, dz] of [[-1, 0], [3, 0]]) if (topName(x + dx, z + dz) === 'grass' && rnd() < 0.6) setTop(x + dx, z + dz, rnd() < 0.5 ? 'sand' : 'cobble');
      px += dir[0] * 0.5;
      pz += dir[1] * 0.5;
    }
    // The fall hangs off whichever side of the last stretch is open.
    const [lx, lz] = last;
    if (!isLand(lx + 1, lz + 1) || !isLand(lx, lz + 1)) Object.assign(fall, { x0: lx, x1: lx + 3, z0: lz + 1, z1: lz + 1.5, axis: 'z' });
    else Object.assign(fall, { x0: lx + 3, x1: lx + 3.5, z0: lz - 1, z1: lz + 2, axis: 'x' });
  }
  kit.count('pond');
  kit.count('waterfall');
  // Lily pads and reeds.
  for (let i = 0; i < 9; i++) {
    const a = rnd() * 6.283;
    const r = 0.25 + rnd() * 0.55;
    const x = pcx + Math.cos(a) * prx * r;
    const z = pcz + Math.sin(a) * prz * r;
    kit.detail(x - 0.55, -0.22, z - 0.55, x + 0.55, -0.14, z + 0.55, 'leaf_light');
    if (i % 3 === 0) kit.bit(x, -0.14, z, 0.3, 0.22, 0.3, 'flower_pink', 0);
  }
  for (let i = 0; i < 60 && (kit.inventory.reeds || 0) < 14; i++) {
    const a = rnd() * 6.283;
    const x = Math.floor(pcx + Math.cos(a) * (prx + 0.8));
    const z = Math.floor(pcz + Math.sin(a) * (prz + 0.8));
    if (topName(x, z) !== 'sand' || W.get(x, 0, z) !== 0) continue;
    for (let k = 0; k < 3; k++) {
      const ox = 0.25 + rnd() * 0.5;
      const oz = 0.25 + rnd() * 0.5;
      const h = 1.6 + rnd() * 1.2;
      kit.bit(x + ox, 0, z + oz, 0.14, h, 0.14, 'leaf_light');
      kit.bit(x + ox, h, z + oz, 0.22, 0.5, 0.22, 'log');
    }
    kit.count('reeds');
  }

  // ------------------------------------------------------------ buildings
  const stone = (x0, z0, x1, z1) => {
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (isLand(x, z) && topName(x, z) === 'grass') setTop(x, z, 'cobble');
  };
  buildBarn(kit, { x: SITE.barn[0], z: SITE.barn[1] });
  buildWindmill(kit, { x: SITE.windmill[0], z: SITE.windmill[1], preview: false });
  buildFarmhouse(kit, { x: SITE.farmhouse[0], z: SITE.farmhouse[1] });
  smalls.millHut(kit, SITE.mill[0], SITE.mill[1], { preview: false });
  const coop = smalls.coop(kit, SITE.coop[0], SITE.coop[1]);
  smalls.well(kit, SITE.well[0], SITE.well[1]);
  stone(SITE.well[0] - 3, SITE.well[1] - 3, SITE.well[0] + 3, SITE.well[1] + 3);
  for (const [x, z] of [[-21, 1], [17, -6], [22, 5], [-27, -9]]) smalls.lampPost(kit, x, z);
  // The two lamps by the gate: poles at x = -2.25 and 2.25 m, lanterns outward at -2.875 and 2.875 m, clear of the number plates.
  smalls.lampPost(kit, -5, 24, 'w');
  smalls.lampPost(kit, 4, 24, 'e');

  // ------------------------------------------------------------ trees (2 blossom, 3 green, 1 oak) and bushes
  const g = (x, z) => ground(x, z) ?? 0;
  // Trees are written for flat ground at y = 0. On a hill, build the tree, then lift what it added.
  const lift = (fn, x, z, opts) => {
    const h = g(x, z);
    if (h === 0) return fn(kit, x, z, opts);
    const before = new Uint8Array(W.cells);
    const out = fn(kit, x, z, opts);
    const added = [];
    for (let y = W.oy; y < W.oy + W.ny; y++) {
      for (let zz = z - 16; zz <= z + 16; zz++) {
        for (let xx = x - 16; xx <= x + 16; xx++) {
          if (!W.inside(xx, y, zz)) continue;
          const i = W.index(xx, y, zz);
          if (W.cells[i] !== before[i]) {
            added.push([xx, y, zz, W.cells[i]]);
            W.cells[i] = before[i];
          }
        }
      }
    }
    for (const [xx, y, zz, id] of added) if (W.inside(xx, y + h, zz)) W.set(xx, y + h, zz, id);
    if (out && out.crown) out.crown[1] += h;
    return out;
  };
  const petals = [];
  lift(trees.oak, -2, -31, { seed: 3 });
  for (const [x, z, s] of [[-13, -33, 11], [40, -3, 12]]) {
    const t = lift(trees.blossom, x, z, { seed: s });
    if (t && t.crown) petals.push(t.crown);
  }
  lift(trees.roundTree, -44, -13, { seed: 21 });
  lift(trees.roundTree, 11, -36, { seed: 22 });
  lift(trees.roundTree, -37, 25, { seed: 23 });
  for (const [x, z, s, flowers] of [
    [-20, 27, 1, null], [-12, 30, 2, 'flower_pink'], [10, 29, 3, null], [18, 27, 4, 'flower_yellow'], [-45, 4, 5, null],
    [-41, -24, 6, null], [20, -31, 7, 'flower_red'], [33, -27, 8, null], [43, 7, 9, null], [-8, -19, 10, null],
    [6, -23, 11, 'flower_pink'], [-30, -29, 12, null], [25, 23, 13, null], [-27, 20, 14, 'flower_cream'],
  ]) if (free(x, z)) lift(trees.bush, x, z, { seed: s, flowers });

  // ------------------------------------------------------------ flower rows, patches and yard clutter
  const tulips = ['flower_red', 'flower_yellow', 'flower_cream', 'flower_pink'];
  for (let i = 0; i < 4; i++) {
    props.flowerRow(kit, -42 + i * 4, 15, -39 + i * 4, 15, tulips[i]);
    props.flowerRow(kit, -42 + i * 4, 17, -39 + i * 4, 17, tulips[(i + 1) % 4]);
    props.flowerRow(kit, -40 + i * 4, -5, -37 + i * 4, -5, tulips[(i + 2) % 4]);
    props.flowerRow(kit, -40 + i * 4, -3, -37 + i * 4, -3, tulips[(i + 3) % 4]);
  }
  kit.count('flower strips', 2);
  for (const [x, z, c, n] of [
    [-9, 27, 'flower_red', 12], [9, 30, 'flower_yellow', 12], [16, 23, 'flower_pink', 10], [-24, 25, 'flower_cream', 10],
    [-43, 9, 'flower_pink', 9], [2, -19, 'flower_yellow', 10], [-12, -23, 'flower_red', 9], [41, 3, 'flower_cream', 8],
    [28, -29, 'flower_red', 8], [-4, 33, 'flower_cream', 8],
  ]) props.flowerPatch(kit, x, z, c, n);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(-46 + rnd() * 92);
    const z = Math.floor(-38 + rnd() * 76);
    if (free(x, z) && g(x, z) === 0) props.grassTufts(kit, x + 0.5, z + 0.5, 1 + Math.floor(rnd() * 2));
  }
  props.scarecrow(kit, fx1 + 2, fz0 - 1);
  props.cart(kit, 8, -6, { load: 'hay', rot: 0 });
  props.hayBale(kit, 26, -7);
  props.hayBale(kit, 28, -7);
  props.hayBale(kit, 27, -5, { rot: 1 });
  props.hayStack(kit, 31, -6);
  props.barrel(kit, 9, -9);
  props.barrel(kit, 11, -9);
  props.crate(kit, 30, -9);
  props.barrel(kit, -23, 12);
  props.crate(kit, -23, 0);
  props.crate(kit, 37, 5);
  props.barrel(kit, 37, -3);
  props.trough(kit, 12, -8);
  props.signpost(kit, 3, 27);
  props.laundryLine(kit, -42, 21);
  props.beehive(kit, -44, -2);
  props.beehive(kit, -46, 1);
  for (const [x, z, small] of [[16, 15, false], [19, 17, true], [16, 19, false], [18, 20, true], [15, 17, true]]) {
    if (free(x, z)) props.pumpkin(kit, x, z, { small });
  }
  props.steppingStones(kit, -8, 28, -3, 27);
  props.steppingStones(kit, 4, 28, 14, 26);
  for (const [x, z] of [[-30, 28], [22, 30], [-46, -8], [44, -10], [30, 26], [-14, 34], [36, 16], [-40, 28]]) if (free(x, z)) props.rock(kit, x, z);

  kit.anchor('bossy', F.bx0 + 1, 0, F.bz0 + 1);

  // ------------------------------------------------------------ bake light, then mesh
  bakeLight(W);
  const mesh = meshWorld(W);
  for (const [x0, y0, z0, x1, y1, z1, color, opts] of kit.details) {
    const [warm, cool] = W.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: opts.emissive || 0, warm: opts.emissive ? 1 : warm, cool });
  }
  return { world: W, kit, mesh, field: F, fall, petals, coop, ground, isLand, site: SITE };
}

// A small floating rock with a tree and a crystal; one of them spills a thin fall.
export function buildIslet({ radius, seed, blossom = false, fall = false }) {
  const rnd = mulberry32(seed);
  const R = Math.ceil(radius) + 2;
  const W = new VoxelWorld([-R - 8, -30, -R - 8], [R + 8, 30, R + 8]);
  const kit = createKit(W, seed);
  for (let z = -R; z <= R; z++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x + 0.5, z + 0.5) / radius + (hash2(x + seed, z - seed) - 0.5) * 0.3;
      if (d >= 1) continue;
      const depth = Math.max(2, Math.round((1 - d) * radius * 1.7 + rnd() * 3));
      for (let k = 0; k <= depth; k++) W.set(x, -1 - k, z, B[k === 0 ? 'grass' : k < 4 ? 'dirt' : k < depth - 2 ? 'rock' : 'deep']);
    }
  }
  if (blossom) trees.blossom(kit, 0, 0, { seed });
  else trees.roundTree(kit, 0, 0, { seed });
  let y = -1;
  while (W.get(0, y - 1, 0) !== 0) y--;
  kit.blob(0, y, 0, 1.6, 'crystal', { ry: 2.4 });
  let fallBox = null;
  if (fall) {
    const fx = Math.floor(radius) - 2;
    for (let k = 0; k < 3; k++) W.set(fx + k, -1, 0, B.water);
    fallBox = { x0: fx + 3, x1: fx + 3.5, z0: 0, z1: 1 };
  }
  for (let i = 0; i < 14; i++) {
    const a = rnd() * 6.283;
    const r = rnd() * radius * 0.8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (W.get(Math.floor(x), -1, Math.floor(z)) === B.grass && W.get(Math.floor(x), 0, Math.floor(z)) === 0) props.grassTufts(kit, x, z, 2);
  }
  bakeLight(W);
  const mesh = meshWorld(W);
  for (const [x0, y0, z0, x1, y1, z1, color, opts] of kit.details) mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: opts.emissive || 0 });
  return { world: W, kit, mesh, fallBox };
}
