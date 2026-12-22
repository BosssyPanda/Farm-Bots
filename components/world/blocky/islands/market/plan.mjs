// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/plan.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// Market Town (island 2), the ground plan: landmass, paving, canal, and every building placed where the brief says.
// Layout follows ../../../../islands/market-town-brief.md section 3 (metres there, blocks here: multiply by 2).
// One block = half a metre. +z is SOUTH (toward the camera), +x is EAST, y = 0 is the first course above the ground.
//
// buildIsland(parts) takes the building scripts as a parameter so this file never imports them:
//   parts.clockTower, .guildhall, .rowHouses, .bakery, .weighHouse, .inn, .stalls   functions (kit, at)
//   parts.kit    plazaKit functions: lampPost, treePlanter, fountain, archBridge, binSilo, ledgerPost   (kit, at, opts)
//   parts.props  marketProps functions: berryBed, flowerStrip, rimCrane, ...                             (kit, at, opts)
//   parts.meshWorld  meshWorld from blocky/voxels.js (needs three.js); without it the result has mesh = null and the
//                    caller can run island.finish(meshWorld) later
// A missing part is replaced by a plain plaster box of the right footprint and height so the layout can be judged.
//
// Footprint convention for the boxes: a w x d footprint centred on at covers cells at.x - floor(w/2) .. at.x + w - 1 - floor(w/2)
// and the same in z, exactly as the building scripts do.

import { bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, paveBorder, carveCanal, scatterTufts, countObstacles } from '../../land.mjs';
import * as trees from '../../buildings/trees.mjs';
import * as props from '../../buildings/props.mjs';

const M = (xm, zm) => ({ x: Math.floor(xm * 2), z: Math.floor(zm * 2) }); // metres -> block the footprint is centred on

// The site plan. m = centre in metres (the brief); size = footprint [x blocks, z blocks, height blocks] for placeholders.
export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  stage: { x0: -18, z0: 4, x1: 17, z1: 23 }, // cells, inclusive: x -9..9 m, z 2..12 m
  canal: { z0: 28, z1: 30 }, // cells: z 14..15.5 m
  clockTower: { m: [0, -12], size: [10, 10, 27] },
  guildhall: { m: [-9, -10], size: [18, 12, 15] },
  rowHouses: { m: [11, -10], size: [18, 10, 17] },
  bakery: { m: [-15, 8], size: [12, 10, 11] },
  weighHouse: { m: [15, 8], size: [12, 10, 12] },
  inn: { m: [-17, -1], size: [16, 12, 13] },
  stalls: { m: [0, 3.25], size: [36, 5, 5] },
  binSilo: { m: [20, -3], size: [8, 4, 6] },
  // Nudged from the brief where things collided (reported): lamps at x -4 and 6 sat on the arch bridges; the four plaza
  // tree planters moved 0.5 m outward so their crowns no longer hang over the plaza's edge cells.
  lampPosts: [[-9.5, 12.5], [9.5, 12.5], [-9.5, 2], [9.5, 2], [-5.5, 13], [4.5, 13]],
  treePlanters: [[-11, 2, false], [11, 2, false], [-11, 12, false], [11, 12, false], [-7.5, -16, true], [-3.5, -16, false], [3.5, -16, false], [7.5, -16, true]],
  fountain: [-8, 14.5],
  archBridges: [[-4, 14.75], [6, 14.75]],
  berryBeds: [[-19, 3.8], [-14.5, 3.8]],
  // Nudged: flower strips sat on the bridge approaches; they now start just east of each bridge.
  flowerStrips: [[-1, 13], [9, 13]],
  rimCrane: [-15, 13],
  ledgerPosts: [[-9.5, 3.25], [9.5, 3.25]],
};

// What each kit part looks like when missing: [w, d, h, colour, dx, dz] (dx, dz shift the box from its centred cells).
const FALLBACK = {
  lampPost: [1, 1, 6, 'iron'],
  treePlanter: [3, 3, 8, 'leaf'],
  fountain: [6, 6, 4, 'stone'],
  archBridge: [4, 11, 3, 'stone'],
  binSilo: [8, 4, 6, 'plank_dark'],
  ledgerPost: [1, 1, 7, 'timber'],
  berryBed: [8, 3, 3, 'leaf_dark', -4, -1],
  flowerStrip: [8, 2, 3, 'flower_pink', -4, -1],
  rimCrane: [11, 3, 8, 'iron', -9, -1],
};

export function buildIsland(parts = {}) {
  const { rx, rz, depth } = SITE.oval;
  const seed = 20261213;
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 62, seed });
  const stage = { ...SITE.stage, y: 0 };

  // ------------------------------------------------------------ the land
  // Rectangles that must stay land even where the noisy rim would eat them (building lots near the edge).
  const keep = [
    [-44, -10, -24, 10], // inn, berry beds
    [-38, 9, -22, 22], // bakery
    [22, 9, 38, 22], // weigh house
    [33, -11, 46, -3], // bin silo
    [11, -28, 32, -14], // row houses
    [-30, -28, -8, -13], // guildhall
    [-10, -36, 10, -18], // tower, tower yard
    [-18, -36, 18, -28], // back trees
    [-35, 22, -24, 30], // rim crane
    [-22, 24, -12, 34], // fountain
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 7, depth, lobes: 3, rimNoise: 0.26, keep, crystals: 6, vines: 0.2 });

  // ------------------------------------------------------------ paving
  const s = stage;
  paveRect(land, -27, -9, 26, 27, 'path', { only: ['grass'] }); // wide apron round the plaza and the square behind it
  // streets: east-west street behind the plaza, a link from the tower yard to the plaza, lanes to the side houses. Laid in the
  // apron's sandy colour so the whole square reads as one paved town with the grey plazas inlaid; lanes that run past the
  // apron into grass are the same colour.
  pavePath(land, [[-28, -12], [32, -12]], 6, 'path');
  pavePath(land, [[0, -12], [0, 2]], 6, 'path');
  pavePath(land, [[-24, -10], [-24, 16]], 4, 'path'); // west side: inn, bakery
  pavePath(land, [[-24, 15], [-19, 15]], 3, 'path');
  pavePath(land, [[-27, 0], [-23, 0]], 3, 'path'); // inn door
  pavePath(land, [[23, -10], [23, 16]], 4, 'path'); // east side: weigh house
  pavePath(land, [[23, 15], [20, 15]], 3, 'path');
  pavePath(land, [[24, -6], [35, -6]], 3, 'path'); // bin silo
  // the grand axis: a flagstone carpet from the tower yard straight down to the plaza, edged in cobble
  paveBorder(land, -3, -13, 2, 1, 1, 'cobble');
  paveRect(land, -3, -13, 2, 1, 'flagstone');
  paveRect(land, -10, -33, 9, -14, 'flagstone'); // the tower yard
  paveBorder(land, -10, -33, 9, -14, 1, 'cobble');
  paveBorder(land, s.x0, s.z0, s.x1, s.z1, 2, 'cobble'); // the plaza's 1 m cobble border
  paveRect(land, s.x0, s.z0, s.x1, s.z1, 'flagstone'); // the stage itself, dead flat
  // bridge landings and a short lane on the south bank
  for (const bx of [-8, 12]) pavePath(land, [[bx, 32], [bx, 36]], 4, 'path');

  // ------------------------------------------------------------ canal, spilling off the east rim
  const canal = carveCanal(land, { axis: 'x', from: -13, to: 'rim', lo: SITE.canal.z0, hi: SITE.canal.z1, edge: 'flagstone', bed: 'cobble' });
  const fall = canal.fall;

  // ------------------------------------------------------------ helpers for parts
  const atOf = ([xm, zm]) => M(xm, zm);
  const placeholder = (name, at, w, d, h, colour = 'plaster', dx = 0, dz = 0) => {
    const x0 = at.x - Math.floor(w / 2) + dx;
    const z0 = at.z - Math.floor(d / 2) + dz;
    kit.fill(x0, 0, z0, x0 + w - 1, h - 1, z0 + d - 1, colour);
    kit.count(`placeholder ${name}`);
  };
  const building = (name) => {
    const { m, size } = SITE[name];
    const at = atOf(m);
    kit.anchor(name, at.x, 0, at.z);
    if (typeof parts[name] === 'function') parts[name](kit, at);
    else placeholder(name, at, ...size);
    return at;
  };
  const piece = (group, name, m, opts) => {
    const at = atOf(m);
    const fn = parts[group] && parts[group][name];
    if (typeof fn === 'function') return { at, out: fn(kit, at, opts) };
    const [w, d, h, colour, dx = 0, dz = 0] = FALLBACK[name];
    placeholder(name, at, w, d, h, colour, dx, dz);
    return { at, out: null };
  };

  // ------------------------------------------------------------ anchors for the scene
  const anchorAt = (name, m, y = 0) => {
    const at = atOf(m);
    kit.anchor(name, at.x, y, at.z);
  };
  anchorAt('fountain', SITE.fountain);
  anchorAt('rimCrane', SITE.rimCrane);
  SITE.lampPosts.forEach((m, i) => anchorAt(`lampPost${i}`, m));
  SITE.archBridges.forEach((m, i) => anchorAt(`archBridge${i}`, m));
  SITE.berryBeds.forEach((m, i) => anchorAt(`berryBed${i}`, m));
  SITE.flowerStrips.forEach((m, i) => anchorAt(`flowerStrip${i}`, m));
  SITE.ledgerPosts.forEach((m, i) => anchorAt(`ledgerPost${i}`, m));
  SITE.treePlanters.forEach((m, i) => anchorAt(`treePlanter${i}`, m));
  anchorAt('binSilo', SITE.binSilo.m);
  kit.anchor('fall', fall.x0, 0, (fall.z0 + fall.z1) / 2);
  kit.anchor('bossy', -17, 0, 13);

  // ------------------------------------------------------------ buildings
  for (const name of ['clockTower', 'guildhall', 'rowHouses', 'bakery', 'weighHouse', 'inn', 'stalls']) building(name);

  // ------------------------------------------------------------ plaza furniture
  const petals = [];
  SITE.treePlanters.forEach(([xm, zm, blossom]) => {
    piece('kit', 'treePlanter', [xm, zm], { blossom });
    if (blossom && kit.anchors.crown) petals.push([...kit.anchors.crown]);
  });
  SITE.lampPosts.forEach((m) => piece('kit', 'lampPost', m));
  SITE.ledgerPosts.forEach((m, i) => piece('kit', 'ledgerPost', m, { hook: i === 0 ? 'e' : 'w' }));
  piece('kit', 'fountain', SITE.fountain);
  SITE.archBridges.forEach((m) => piece('kit', 'archBridge', m, { canal: false }));
  piece('kit', 'binSilo', SITE.binSilo.m);
  SITE.berryBeds.forEach((m) => piece('props', 'berryBed', m));
  SITE.flowerStrips.forEach((m) => piece('props', 'flowerStrip', m, { pennant: true }));
  piece('props', 'rimCrane', SITE.rimCrane);

  // ------------------------------------------------------------ greenery: bushes, flower patches, tufts
  const lift = (fn, x, z, opts) => fn(kit, x, z, opts);
  for (const [x, z, sd, flowers] of [
    [-36, -22, 1, null], [-40, 14, 2, 'flower_pink'], [38, -20, 3, null], [40, 12, 4, 'flower_yellow'], [26, 30, 5, null],
    [-28, 33, 6, 'flower_cream'], [-6, 36, 7, 'flower_pink'], [10, 36, 8, null], [-22, -32, 9, null], [22, -33, 10, 'flower_red'],
    [-31, 4, 11, null], [32, 4, 12, 'flower_cream'],
  ]) if (land.free(x, z)) lift(trees.bush, x, z, { seed: sd, flowers });
  for (const [x, z, c, n] of [
    [-18, 34, 'flower_red', 9], [-2, 34, 'flower_yellow', 9], [4, 35, 'flower_pink', 8], [18, 33, 'flower_cream', 9],
    [-30, 28, 'flower_yellow', 8], [-12, -17, 'flower_pink', 8], [14, -34, 'flower_yellow', 8], [-26, -17, 'flower_red', 6],
    [29, 24, 'flower_pink', 8], [-40, -14, 'flower_cream', 8], [36, -14, 'flower_pink', 7], [-8, 36, 'flower_red', 6],
  ]) if (land.free(x, z)) props.flowerPatch(kit, x, z, c, n);
  scatterTufts(land, 300, 5);

  // ------------------------------------------------------------ light and mesh
  bakeLight(world);
  const island = {
    world, kit, mesh: null, stage, fall, fallBox: fall, petals, ground: land.ground, isLand: land.isLand, site: SITE, land, canal,
    // Keep-empty check for the crate stacks and the crate grid (x -9..9 m, z 4.5..12 m = cells x -18..17, z 9..23).
    plazaObstacles: () => countObstacles(land, -18, 9, 17, 23),
    finish(meshWorld) {
      const mesh = meshWorld(world);
      for (const [x0, y0, z0, x1, y1, z1, color, opts] of kit.details) {
        const [warm, cool] = world.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
        mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: opts.emissive || 0, warm: opts.emissive ? 1 : warm, cool });
      }
      island.mesh = mesh;
      return island;
    },
  };
  if (typeof parts.meshWorld === 'function') island.finish(parts.meshWorld);
  return island;
}

