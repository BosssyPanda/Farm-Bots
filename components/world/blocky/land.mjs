// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/land.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Shared ground-making for every island after Home Farm: the landmass, its underside, paving, a canal and small floating
// islets. Generalised from blocky/island.js (which stays as it is). Units: every position and size here is in BLOCKS
// (half a metre) unless a comment says metres. +x is EAST, +z is SOUTH, +y is up. The grass top is the surface y = 0:
// the top layer of ground blocks sits at y = -1 (rises raise it), a building's first course is y = 0.
//
// Typical use:
//   const { world, kit } = createIslandWorld({ rx: 46, rz: 38, depth: 44 });
//   const land = buildLandmass(world, kit, { rx: 46, rz: 38, depth: 44, seed: 7, lobes: 3 });
//   paveRect(land, -18, 4, 17, 23, 'flagstone');
//   const canal = carveCanal(land, { axis: 'x', from: -13, to: 'rim', lo: 28, hi: 30 });
//   ...buildings...
//   bakeLight(world); const mesh = meshWorld(world);

import { B, VoxelWorld, createKit } from './grid.mjs';
import { mulberry32, fbm2, hash2, clamp } from './shared/util.mjs';
import * as trees from './buildings/trees.mjs';
import * as props from './buildings/props.mjs';

const gauss = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
const key = (x, z) => x * 4096 + z;

// ------------------------------------------------------------------------------------------------ world and kit
// Makes the empty block world and the building kit for an island whose oval top has radii rx, rz (blocks).
//   depth   how far the deepest lobe may reach below y = 0 (blocks, default 44)
//   height  how far buildings may rise above y = 0 (blocks, default 60)
//   margin  empty blocks kept around the oval on every side (default 14)
//   seed    seed for the kit's random numbers
// Returns { world, kit }.
export function createIslandWorld({ rx, rz, depth = 44, height = 60, margin = 14, seed = 1 } = {}) {
  const mx = Math.ceil(rx) + margin;
  const mz = Math.ceil(rz) + margin;
  const world = new VoxelWorld([-mx, -(depth + 16), -mz], [mx - 1, height, mz - 1]);
  const kit = createKit(world, seed ^ 0x51ed);
  return { world, kit };
}

// ------------------------------------------------------------------------------------------------ the landmass
// Builds a floating island: an oval top (radii rx, rz in blocks) with a slightly noisy rim and a flat grass surface at
// y = 0, soil, cobble/stone, strata, rock and deep bands below, an underside that tapers down in lobes with hanging rock
// spikes, crystal clusters on the underside and vines over the rim. Options:
//   rx, rz      oval radii (blocks)
//   seed        any number; the same seed gives the same island
//   depth       thickness of the deepest lobe below y = 0 (blocks); spikes may reach about 10 blocks further
//   lobes       a number (2..5, spread round the middle) or an array of { x, z, r, amp } (blocks; amp 0..1 of the depth)
//   rimNoise    how ragged the rim is, 0 = a perfect oval, 0.3 = Home Farm (default 0.28)
//   keep        rectangles [x0, z0, x1, z1] (blocks, inclusive) that must stay land even where the rim noise would eat them
//   rise        optional function (x, z) -> whole blocks the top is raised there (default flat)
//   crystals    a number of clusters (default 6) or an array of [x, z] positions
//   vines       chance (0..1) that a rim block grows a vine (default 0.2)
//   spikes      false to leave out the hanging rock spikes
// Returns the land object every other helper takes: { world, kit, rnd, rx, rz, tops, isLand(x,z), ground(x,z),
//   topName(x,z), setTop(x,z,name), free(x,z), mask(x,z), lobes, bounds }.
export function buildLandmass(world, kit, opts = {}) {
  const {
    rx, rz, seed = 1, depth = 44, lobes = 3, rimNoise = 0.28, keep = [], rise = null, crystals = 6, vines = 0.2, spikes = true,
  } = opts;
  const rnd = mulberry32(seed ^ 0x9e3779b);
  const oval = (x, z) => (x / (rx + 0.6)) ** 2 + (z / (rz + 0.6)) ** 2;
  const inKeep = (x, z) => keep.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1);
  const mask = (x, z) => {
    const e = oval(x, z);
    if (inKeep(x, z)) return Math.min(0.82, e);
    return e + (fbm2(x * 0.065 + seed * 0.37 + 5.2, z * 0.065 + seed * 0.21 + 9.1) - 0.5) * rimNoise * 1.2;
  };
  // Lobes of the underside. Spread round the middle, none exactly at the centre, unequal in depth.
  const lobeList = Array.isArray(lobes)
    ? lobes
    : Array.from({ length: lobes }, (_, i) => {
        const a = (i / lobes) * Math.PI * 2 + (seed % 7) * 0.4 + 0.6;
        const spread = 0.46;
        return {
          x: Math.cos(a) * rx * spread,
          z: Math.sin(a) * rz * spread,
          r: Math.min(rx, rz) * (0.3 - i * 0.02),
          amp: [1, 0.78, 0.6, 0.5, 0.4][i % 5],
        };
      });
  const baseThick = 5;
  const shellThick = (depth - baseThick) * 0.16;
  const tops = new Map();
  const { ox, oy, oz, nx, ny, nz } = world;
  for (let z = oz; z < oz + nz; z++) {
    for (let x = ox; x < ox + nx; x++) {
      const m = mask(x + 0.5, z + 0.5);
      if (m >= 1) continue;
      const lift = rise ? rise(x + 0.5, z + 0.5) : 0;
      const top = -1 + lift;
      let thick = baseThick + shellThick * Math.pow(1 - clamp(m, 0, 1), 0.8);
      for (const l of lobeList) thick += (depth - baseThick - shellThick) * l.amp * 0.95 * gauss(x + 0.5, z + 0.5, l.x, l.z, l.r);
      thick += (fbm2(x * 0.15 + seed + 11, z * 0.15 + 23) - 0.5) * 7;
      thick = Math.min(thick, depth);
      let bottom = top - Math.max(4, Math.round(thick));
      // Stalactites: lone columns, two blocks thick, that hang further.
      if (spikes) {
        const spike = hash2((x >> 1) * 7 + 3 + seed, (z >> 1) * 13 + 1);
        if (m < 0.92 && spike > 0.9) bottom -= 3 + Math.floor(hash2(x >> 1, (z >> 1) + seed) * 8);
      }
      bottom = Math.max(bottom, oy);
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
        world.set(x, y, z, B[name]);
      }
    }
  }
  const isLand = (x, z) => tops.has(key(x, z));
  const ground = (x, z) => (isLand(x, z) ? tops.get(key(x, z)) + 1 : null);
  const topName = (x, z) => (isLand(x, z) ? kit.get(x, tops.get(key(x, z)), z) : null);
  const setTop = (x, z, name) => {
    if (isLand(x, z)) kit.set(x, tops.get(key(x, z)), z, name);
  };
  const free = (x, z) => topName(x, z) === 'grass' && world.get(x, ground(x, z), z) === 0;
  const land = { world, kit, rnd, rx, rz, tops, isLand, ground, topName, setTop, free, mask, lobes: lobeList, bounds: { ox, oy, oz, nx, ny, nz } };

  // Crystal seams under the island and vines draped over the rim.
  const spots = Array.isArray(crystals)
    ? crystals
    : Array.from({ length: crystals }, (_, i) => {
        const a = i * 2.399 + (seed % 5);
        const r = 0.18 + 0.5 * ((i * 0.618) % 1);
        return [Math.round(Math.cos(a) * rx * r), Math.round(Math.sin(a) * rz * r)];
      });
  for (const [cx, cz] of spots) {
    if (!isLand(cx, cz)) continue;
    let y = tops.get(key(cx, cz));
    while (world.get(cx, y - 1, cz) !== 0) y--;
    kit.blob(cx, y + 1, cz, 2.6, 'crystal', { ry: 3.4 });
    kit.blob(cx + 2, y + 3, cz - 1, 1.6, 'crystal', { ry: 2.2 });
    kit.count('crystal clusters');
  }
  if (vines > 0) {
    for (let z = oz + 1; z < oz + nz - 1; z++) {
      for (let x = ox + 1; x < ox + nx - 1; x++) {
        if (!isLand(x, z)) continue;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (isLand(x + dx, z + dz) || rnd() > vines) continue;
          const top = tops.get(key(x, z));
          const len = 2 + Math.floor(rnd() * 7);
          for (let k = 0; k < len; k++) kit.add(x + dx, top - k, z + dz, k % 3 === 2 ? 'leaf_light' : 'leaf');
          kit.count('vines');
        }
      }
    }
  }
  return land;
}

// ------------------------------------------------------------------------------------------------ paving
// Resolves a colour argument for one cell: a name, an array of names (picked per cell, stable), or a function (x, z) -> name|null.
function pick(colour, x, z) {
  if (typeof colour === 'function') return colour(x, z);
  if (Array.isArray(colour)) return colour[Math.floor(hash2(x * 3 + 1, z * 5 + 2) * colour.length) % colour.length];
  return colour;
}

// Paves a rectangle of the top layer with a colour name (or an array of names, or a function (x, z) -> name|null).
// x0, z0, x1, z1 are block cells, inclusive. Only land cells change. opts.only: an array of colour names; only cells that
// show one of those today are changed (e.g. ['grass'] to leave existing paving alone).
export function paveRect(land, x0, z0, x1, z1, colour, opts = {}) {
  let n = 0;
  for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      if (!land.isLand(x, z)) continue;
      if (opts.only && !opts.only.includes(land.topName(x, z))) continue;
      const c = pick(colour, x, z);
      if (!c) continue;
      land.setTop(x, z, c);
      n++;
    }
  }
  return n;
}

// Paves a path along points [[x, z], ...] (block coordinates; cell centres are x + 0.5) with a given width (blocks, whole
// numbers read best). opts.round: a round brush (soft lane) instead of the default square one (a straight street).
// opts.only as in paveRect. Returns the number of cells set.
export function pavePath(land, points, width, colour, opts = {}) {
  const half = width / 2;
  const seen = new Set();
  let n = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const len = Math.max(Math.hypot(bx - ax, bz - az), 0.001);
    for (let s = 0; s <= len; s += 0.5) {
      const px = ax + ((bx - ax) * s) / len;
      const pz = az + ((bz - az) * s) / len;
      const r = Math.ceil(half) + 1;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = Math.floor(px) + dx;
          const z = Math.floor(pz) + dz;
          const ex = Math.abs(x + 0.5 - (px + 0.5));
          const ez = Math.abs(z + 0.5 - (pz + 0.5));
          const inside = opts.round ? Math.hypot(ex, ez) <= half : ex <= half && ez <= half;
          if (!inside || seen.has(key(x, z))) continue;
          seen.add(key(x, z));
          if (!land.isLand(x, z)) continue;
          if (opts.only && !opts.only.includes(land.topName(x, z))) continue;
          const c = pick(colour, x, z);
          if (!c) continue;
          land.setTop(x, z, c);
          n++;
        }
      }
    }
  }
  return n;
}

// Paves a ring: the rectangle x0..x1, z0..z1 grown by `thick` blocks on every side, without touching the inside.
// Used for kerbs and cobble borders round a plaza. Block cells, inclusive.
export function paveBorder(land, x0, z0, x1, z1, thick, colour, opts = {}) {
  return paveRect(land, x0 - thick, z0 - thick, x1 + thick, z1 + thick, (x, z) => (x >= x0 && x <= x1 && z >= z0 && z <= z1 ? null : pick(colour, x, z)), opts);
}

// ------------------------------------------------------------------------------------------------ canal
// Cuts a straight canal one block deep (water at y = -1, a stone bed at y = -2, stone edges on both banks) and, if it runs
// to the rim, makes it spill over the edge.
//   axis   'x' (east-west) or 'z' (north-south): the direction the water runs
//   from   the block along the axis where the canal starts
//   to     a block along the axis where it ends, or 'rim' to run to the edge of the island
//   dir    +1 runs toward +x / +z (default), -1 toward -x / -z (only for to = 'rim')
//   lo, hi first and last block across the axis (so the canal is hi - lo + 1 blocks wide; 3 blocks = 1.5 m)
//   edge   colour of the bank stones (default 'stone'); bed: colour of the bottom (default 'cobble'); kerb: raise the banks
//          by one block (default false)
// Returns { lip, width, fall } where fall = { x0, x1, z0, z1, axis } is the box the spill hangs in (blocks), in the
// same form as Home Farm's waterfall box, or null when the canal does not run to the rim. Cells past the lip are cleared so
// the water leaves over a clean edge.
export function carveCanal(land, opts) {
  const { axis = 'x', from, to = 'rim', dir = 1, lo, hi, edge = 'stone', bed = 'cobble', kerb = false } = opts;
  const { world, kit } = land;
  const cell = (u, v) => (axis === 'x' ? [u, v] : [v, u]);
  const landAt = (u, v) => land.isLand(...cell(u, v));
  const step = to === 'rim' ? dir : Math.sign(to - from) || 1;
  // Find where each row ends, then take the shortest so every row leaves together.
  let end = to;
  if (to === 'rim') {
    end = Infinity * step;
    for (let v = lo; v <= hi; v++) {
      let u = from;
      while (landAt(u + step, v)) u += step;
      end = step > 0 ? Math.min(end, u) : Math.max(end, u);
    }
  }
  for (let v = lo - 1; v <= hi + 1; v++) {
    for (let u = from; step > 0 ? u <= end : u >= end; u += step) {
      const [x, z] = cell(u, v);
      if (!land.isLand(x, z)) continue;
      const top = land.tops.get(key(x, z));
      if (v >= lo && v <= hi) {
        kit.set(x, top, z, 'water');
        kit.set(x, top - 1, z, bed);
      } else {
        land.setTop(x, z, edge);
        if (kerb) kit.set(x, top + 1, z, edge);
      }
    }
  }
  let fall = null;
  if (to === 'rim') {
    // Clear the ragged land beyond the common lip, in the canal's own columns and its banks.
    for (let v = lo - 1; v <= hi + 1; v++) {
      for (let u = end + step; landAt(u, v); u += step) {
        const [x, z] = cell(u, v);
        const top = land.tops.get(key(x, z));
        for (let y = top; y >= world.oy; y--) world.set(x, y, z, 0);
        land.tops.delete(key(x, z));
      }
    }
    // Round the lip: a stone coping on the last block of both banks.
    for (const v of [lo - 1, hi + 1]) {
      const [x, z] = cell(end, v);
      land.setTop(x, z, edge);
    }
    const a = end + (step > 0 ? 1 : -0.5);
    fall = axis === 'x'
      ? { x0: a, x1: a + 0.5, z0: lo, z1: hi + 1, axis: 'x' }
      : { x0: lo, x1: hi + 1, z0: a, z1: a + 0.5, axis: 'z' };
  }
  kit.count('canal');
  return { lip: end, width: hi - lo + 1, fall };
}

// ------------------------------------------------------------------------------------------------ plain helpers
// Scatters grass tufts on free grass cells of the landmass: n attempts over the oval, stable for a seed.
export function scatterTufts(land, n, seed = 5) {
  const rnd = mulberry32(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor((rnd() * 2 - 1) * land.rx);
    const z = Math.floor((rnd() * 2 - 1) * land.rz);
    if (land.free(x, z) && land.ground(x, z) === 0) props.grassTufts(land.kit, x + 0.5, z + 0.5, 1 + Math.floor(rnd() * 2));
  }
}

// Clears the top of a rectangle to bare ground colours (used to check a keep-empty area): returns the number of cells in
// x0..x1, z0..z1 (inclusive, blocks) that have anything solid at y >= 0, plus every free box or plant cube that reaches more than
// a tenth of a block into the rectangle.
export function countObstacles(land, x0, z0, x1, z1) {
  let n = 0;
  const { world, kit } = land;
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) for (let y = 0; y < 40; y++) if (world.get(x, y, z) !== 0) n++;
  for (const d of kit.details) if (d[3] > x0 + 0.1 && d[0] < x1 + 0.9 && d[5] > z0 + 0.1 && d[2] < z1 + 0.9 && d[4] > 0) n++;
  for (const b of kit.bits) if (b.x + b.sx / 2 > x0 && b.x - b.sx / 2 < x1 + 1 && b.z + b.sz / 2 > z0 && b.z - b.sz / 2 < z1 + 1) n++;
  return n;
}

// ------------------------------------------------------------------------------------------------ islets
// A small floating rock with a tree and a crystal underneath; optionally a thin fall off one side. Generalised from Home
// Farm's buildIslet. Options (all lengths in blocks):
//   radius      radius of the top (blocks)
//   seed        any number
//   tree        'round' (default), 'blossom' or 'none' (also accepts blossom: true)
//   fall        true to make a 3-block stream run off the east side
//   top         top colour (default 'grass'); pave: optional [x0, z0, x1, z1] rectangle laid in `paveColour`
//   depthScale  how steeply it tapers (default 1.7 blocks of depth per block of radius)
// Returns { world, kit, mesh, fallBox } where fallBox = { x0, x1, z0, z1 } (blocks, local to the islet) or null.
// `mesh` is built by the caller's meshWorld (pass it in as opts.meshWorld) so this file stays free of three.js.
export function buildIslet(opts) {
  const { radius, seed = 1, blossom = false, tree = blossom ? 'blossom' : 'round', fall = false, top = 'grass', pave = null, paveColour = 'flagstone', depthScale = 1.7, meshWorld = null, bake = null } = opts;
  const rnd = mulberry32(seed);
  const R = Math.ceil(radius) + 2;
  const world = new VoxelWorld([-R - 8, -30, -R - 8], [R + 8, 30, R + 8]);
  const kit = createKit(world, seed);
  for (let z = -R; z <= R; z++) {
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x + 0.5, z + 0.5) / radius + (hash2(x + seed, z - seed) - 0.5) * 0.3;
      if (d >= 1) continue;
      const depth = Math.max(2, Math.round((1 - d) * radius * depthScale + rnd() * 3));
      for (let k = 0; k <= depth; k++) world.set(x, -1 - k, z, B[k === 0 ? top : k < 4 ? 'dirt' : k < depth - 2 ? 'rock' : 'deep']);
    }
  }
  if (pave) {
    const [x0, z0, x1, z1] = pave;
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (world.get(x, -1, z) !== 0) world.set(x, -1, z, B[paveColour]);
  }
  if (tree === 'blossom') trees.blossom(kit, 0, 0, { seed });
  else if (tree === 'round') trees.roundTree(kit, 0, 0, { seed });
  let y = -1;
  while (world.get(0, y - 1, 0) !== 0) y--;
  kit.blob(0, y, 0, 1.6, 'crystal', { ry: 2.4 });
  let fallBox = null;
  if (fall) {
    const fx = Math.floor(radius) - 2;
    for (let k = 0; k < 3; k++) world.set(fx + k, -1, 0, B.water);
    fallBox = { x0: fx + 3, x1: fx + 3.5, z0: 0, z1: 1 };
  }
  for (let i = 0; i < 14; i++) {
    const a = rnd() * 6.283;
    const r = rnd() * radius * 0.8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (world.get(Math.floor(x), -1, Math.floor(z)) === B.grass && world.get(Math.floor(x), 0, Math.floor(z)) === 0) props.grassTufts(kit, x, z, 2);
  }
  let mesh = null;
  if (meshWorld && bake) {
    bake(world);
    mesh = meshWorld(world);
    for (const [x0, y0, z0, x1, y1, z1, color, o] of kit.details) mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: o.emissive || 0 });
  }
  return { world, kit, mesh, fallBox };
}
