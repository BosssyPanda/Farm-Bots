// Windmill Works (island 07), the ground plan: landmass, tower yard and paths, the Mill Floor stage, the pond and race with the water wheel,
// the buildings, lamps, trees, ribbons, clutter, the rim hoist and two islets. Layout follows islands/windmill-works-brief.md section 3
// (metres there, BLOCKS here: multiply by 2). One block = 0.5 m. +z is SOUTH (toward the camera), +x is EAST, y = 0 is the first course above
// the ground. The oval top has radii rx 46, rz 38 BLOCKS (= 46 x 38 m across).
//
// buildIsland(parts, opts)
//   parts.tower      the landmark's build(kit, at, { parts: false })   towermill.mjs; missing = a plain box
//                    of the brief's size (12 x 12 x 30 blocks, brick, slate band, verdigris cap)
//   parts.granary, .cottage, .forge, .wheelwright, .bakehouse   (kit, at)
//   parts.meshWorld  meshWorld from blocky/voxels.js; without it island.finish(meshWorld) is called later by the scene
// RETURNS { world, kit, mesh, stage, fall, fallBox, islets, anchors (kit.anchors), partAnchors, chimneys, sparks, finish(meshWorld), report }
//
// LAYOUT (blocks; footprint cells inclusive)
//   tower (0,-24) 12 x 12 | granary (-24,-16) 16 x 12 | cottage (30,-18) 12 x 10 | forge (34,-4) 12 x 10 + stack | wheelwright (-34,12) 12 x 10
//   bakehouse (-37,-4) 10 x 10 | stage deck x -14..13, z 2..17 | control post (22,7) | pond x 18..29, z 14..21 | race z 19..21 east to the rim
//   water wheel (35.5, y 3.5, z 20) 6 across over the race | 6 lamp posts | 6 poplars + 2 blossoms | 12 ribbon poles | about 40 yard props
//   rim hoist (-29, 24) south-west | islets: post mill (-60, y 10, -10) radius 6, brazier islet (58, y -6, -28) radius 4

import { B, bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, paveBorder, carveCanal, buildIslet } from '../../land.mjs';
import { mulberry32 } from '../../shared/util.mjs';
import * as hprops from '../../buildings/props.mjs';
import * as trees from '../../buildings/trees.mjs';
import { stripZoneTest } from '../../shared/stripZone.mjs';
import * as stageB from './stage.mjs';
import * as P from './props.mjs';
import { splitKit } from './kitx.mjs';

const OVAL = (x, z) => (x / 46) ** 2 + (z / 38) ** 2;
const fp = (at, w, d) => ({ x0: at[0] - Math.floor(w / 2), x1: at[0] + w - 1 - Math.floor(w / 2), z0: at[1] - Math.floor(d / 2), z1: at[1] + d - 1 - Math.floor(d / 2) });

export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  buildings: {
    tower: { at: [0, -24], size: [12, 12, 30] },
    granary: { at: [-24, -16], size: [16, 12, 14] },
    cottage: { at: [30, -18], size: [12, 10, 13] },
    forge: { at: [34, -4], size: [12, 10, 10] },
    wheelwright: { at: [-34, 12], size: [12, 10, 10] },
    bakehouse: { at: [-37, -4], size: [10, 10, 10] },
  },
  deck: stageB.DECK,
  controlPost: [22, 7],
  pond: { x0: 18, x1: 29, z0: 14, z1: 21 },
  race: { lo: 19, hi: 21, from: 30 },
  wheel: { x: 35.5, y: 3.5, z: 20, r: 3 },
  lamps: [[-16, 1, 'e'], [16, 1, 'w'], [-16, 19, 'e'], [16, 19, 'w'], [-8, -12, 'e'], [8, -12, 'w']],
  poplars: [[-20, -30], [-13, -33], [13, -33], [20, -30], [-42, -12], [42, -12]],
  blossoms: [[-26, -28], [26, -28]],
  hoist: [-29, 24],
  islets: [
    { name: 'postmill', x: -60, y: 10, z: -10, radius: 6, seed: 31 },
    { name: 'brazier', x: 58, y: -6, z: -28, radius: 4, seed: 47 },
  ],
  seed: 20261222,
};
const FP = {};
for (const [n, b] of Object.entries(SITE.buildings)) FP[n] = fp(b.at, b.size[0], b.size[1]);

// the plain stand-in for a missing building: a box of the brief's size
function placeholder(kit, name, at, w, d, h) {
  const x0 = at.x - Math.floor(w / 2);
  const z0 = at.z - Math.floor(d / 2);
  kit.fill(x0, 0, z0, x0 + w - 1, h - 1, z0 + d - 1, name === 'tower' ? 'brick' : 'plaster');
  if (name === 'tower') {
    kit.fill(x0, 14, z0, x0 + w - 1, 15, z0 + d - 1, 'roof_slate');
    kit.fill(x0 + 2, h - 6, z0 + 2, x0 + w - 3, h - 1, z0 + d - 3, 'verdigris');
  }
  kit.count(`placeholder ${name}`);
}

export function buildIsland(parts = {}) {
  const wind = 0.35;
  const { rx, rz, depth } = SITE.oval;
  const seed = SITE.seed;
  const rnd = mulberry32(seed);
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 62, seed });
  const K = splitKit(kit);
  const report = { exceptions: [], counts: {}, checks: {} };
  const partOpts = { parts: false };
  report.checks.oval = Object.fromEntries(Object.entries(FP).map(([n, r]) => [n, +Math.max(OVAL(r.x0, r.z0), OVAL(r.x1, r.z0), OVAL(r.x0, r.z1), OVAL(r.x1, r.z1)).toFixed(3)]));

  // ------------------------------------------------------------ the land
  const keep = [
    ...Object.values(FP).map((r) => [r.x0 - 4, r.z0 - 4, r.x1 + 6, r.z1 + 6]),
    [-16, 0, 16, 22], // stage, rail and the lamp posts beyond it
    [14, -2, 42, 8], // forge forecourt
    [16, 10, 42, 26], // pond, race, wheel
    [-34, 20, -22, 28], // sack hoist
    [-14, -38, 14, -30], // back poplars
    [-24, -34, -10, -26], [10, -34, 24, -26],
    [34, -16, 46, -8], [-46, -16, -36, -8], // the two outer poplars
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 17, depth, lobes: 3, rimNoise: 0.22, keep, crystals: 6, vines: 0.18, spikes: true });

  // ------------------------------------------------------------ paving
  paveRect(land, -12, -35, 11, -16, 'flagstone', { only: ['grass'] }); // the tower yard
  paveBorder(land, -12, -35, 11, -16, 1, 'cobble', { only: ['grass'] });
  paveRect(land, -18, -2, 17, 21, 'path', { only: ['grass'] }); // the apron round the Mill Floor
  pavePath(land, [[0, -16], [0, 1]], 4, 'path', { only: ['grass'] });
  pavePath(land, [[-23, -6], [-23, -1]], 3, 'path', { only: ['grass'] }); // granary door
  pavePath(land, [[-24, -1], [-37, -1], [-37, 3]], 3, 'path', { only: ['grass'] }); // bake house
  pavePath(land, [[-27, 3], [-27, 19], [-33, 19]], 3, 'path', { only: ['grass'] }); // wheelwright
  pavePath(land, [[18, 3], [32, 3], [32, 6]], 3, 'path', { only: ['grass'] }); // forge
  pavePath(land, [[24, 3], [30, 3], [30, -10]], 3, 'path', { only: ['grass'] }); // cottage
  pavePath(land, [[22, 10], [22, 13]], 2, 'path', { only: ['grass'] }); // control post
  paveRect(land, -3, -16, 2, -15, 'flagstone', { only: ['grass', 'path'] });

  // ------------------------------------------------------------ the stage
  stageB.build(kit, { x: 0, z: 10 }, { moving: true });

  // ------------------------------------------------------------ millpond, header cistern, race
  const pd = SITE.pond;
  for (let z = pd.z0 - 1; z <= pd.z1 + 1; z++) {
    for (let x = pd.x0 - 1; x <= pd.x1 + 1; x++) {
      if (!land.isLand(x, z)) continue;
      const inside = x >= pd.x0 && x <= pd.x1 && z >= pd.z0 && z <= pd.z1;
      if (inside) { kit.set(x, -1, z, 'water'); kit.set(x, -2, z, 'cobble'); } else land.setTop(x, z, 'stone');
    }
  }
  const race = carveCanal(land, { axis: 'x', from: SITE.race.from, to: 'rim', lo: SITE.race.lo, hi: SITE.race.hi, edge: 'stone', bed: 'cobble' });
  const fall = race.fall;
  const wh = SITE.wheel;
  // header cistern, a stone box with water on top, fed by a copper pipe from the pond; a plank flume carries it over the wheel
  kit.fill(30, 0, 19, 32, 5, 21, 'stone');
  kit.fill(30, 5, 19, 32, 5, 21, 'cobble');
  kit.fill(31, 5, 20, 31, 5, 20, 'water');
  kit.detail(30.2, 5.5, 19.2, 32.8, 5.8, 19.5, 'plank_dark');
  kit.detail(30.2, 5.5, 21.5, 32.8, 5.8, 21.8, 'plank_dark');
  kit.detail(30.2, 5.5, 19.2, 30.5, 5.8, 21.8, 'plank_dark');
  kit.detail(29.0, 0.4, 20.2, 30.0, 1.0, 20.8, 'copper');
  kit.detail(29.0, 0.4, 20.2, 29.5, 2.2, 20.8, 'copper');
  kit.detail(32.8, 5.0, 19.3, 36.0, 5.3, 21.7, 'plank_dark');
  kit.detail(32.8, 5.3, 19.3, 36.0, 5.8, 19.6, 'plank');
  kit.detail(32.8, 5.3, 21.4, 36.0, 5.8, 21.7, 'plank');
  kit.detail(32.9, 5.3, 19.6, 35.9, 5.55, 21.4, 'water');
  for (const sx of [33.2, 35.6]) { kit.detail(sx, 0, 19.2, sx + 0.4, 5.0, 19.6, 'timber'); kit.detail(sx, 0, 21.4, sx + 0.4, 5.0, 21.8, 'timber'); }
  // wheel pit: two stone cheeks and the axle bearings (the wheel itself is a movable part drawn by the scene)
  kit.fill(33, 0, 18, 38, 1, 18, 'stone');
  kit.fill(33, 0, 22, 38, 1, 22, 'stone');
  kit.detail(wh.x - 0.2, wh.y - 0.2, 18.0, wh.x + 0.2, wh.y + 0.2, 19.0, 'iron');
  kit.detail(wh.x - 0.2, wh.y - 0.2, 21.0, wh.x + 0.2, wh.y + 0.2, 22.0, 'iron');
  kit.detail(wh.x - 0.5, wh.y - 3.6, 17.9, wh.x + 0.5, wh.y - 0.2, 18.6, 'timber');
  kit.detail(wh.x - 0.5, wh.y - 3.6, 21.4, wh.x + 0.5, wh.y - 0.2, 22.1, 'timber');
  kit.anchor('wheel', wh.x, wh.y, wh.z + 0.5);
  kit.anchor('fall', fall.x0, 0, (fall.z0 + fall.z1) / 2);
  kit.anchor('fallBase', fall.x0, -52, (fall.z0 + fall.z1) / 2);

  // ------------------------------------------------------------ buildings
  const atOf = (n) => ({ x: SITE.buildings[n].at[0], z: SITE.buildings[n].at[1] });
  const building = (name, fn, o) => {
    const at = atOf(name);
    kit.anchor(name, at.x, 0, at.z);
    if (typeof fn === 'function') fn(kit, at, o);
    else placeholder(kit, name, at, ...SITE.buildings[name].size);
    return at;
  };
  building('tower', parts.tower, partOpts);
  building('granary', parts.granary, partOpts);
  building('cottage', parts.cottage, partOpts);
  building('forge', parts.forge, partOpts);
  building('wheelwright', parts.wheelwright, partOpts);
  building('bakehouse', parts.bakehouse, partOpts);
  P.controlPost(K, SITE.controlPost[0], SITE.controlPost[1]);
  kit.anchor('controlPost', SITE.controlPost[0], 0, SITE.controlPost[1]);

  // ------------------------------------------------------------ lamps, trees, ribbons
  SITE.lamps.forEach(([x, z, arm]) => P.lampPost(K, x, z, { arm }));
  SITE.poplars.forEach(([x, z], i) => P.poplar(kit, x, z, { seed: i + 1, height: i % 2 ? 13 : 14, lean: 0 }));
  SITE.blossoms.forEach(([x, z], i) => { trees.blossom(kit, x, z, { seed: 11 + i }); });
  const ribbonColours = ['sail_indigo', 'brass', 'ember', 'flour', 'sail_indigo', 'verdigris'];
  [[-31, 4], [-21, 3], [-8, -4], [8, -4], [19, 4], [27, 5], [-14, -10], [14, -10], [-30, -3], [36, 4], [-4, 20], [4, 20]].forEach(([x, z], i) => {
    if (land.isLand(x, z)) P.ribbonPole(K, x, z, { colour: ribbonColours[i % 6], wind, phase: i * 1.3 });
  });

  // ------------------------------------------------------------ yard clutter (about 40 things)
  const items = [];
  const put = (kind, fn, x, z, ...rest) => { fn(...rest); items.push({ kind, x, z }); };
  const stacks = [[-11, -9, 6, 1], [-8, -10, 3, 2], [9, -9, 6, 3], [12, -8, 3, 1], [-18, -8, 3, 4], [-31, -9, 3, 2], [15, 5, 3, 1], [-16, 6, 3, 3]];
  stacks.forEach(([x, z, n, s]) => put('sack stack', P.sackStack, x, z, K, x, z, { n, seed: s }));
  const barrels = [[-14, -9], [-13, -7], [14, -7], [17, -10], [23, 1], [-30, -6], [-19, 21], [19, 11], [-22, 4], [27, 13]];
  barrels.forEach(([x, z]) => put('barrel', hprops.barrel, x, z, kit, x, z));
  put('handcart', hprops.cart, -16, -3, kit, -16, -3, { rot: 0, load: 'hay' });
  put('handcart', hprops.cart, 20, 12, kit, 20, 12, { rot: 2 });
  put('coal pile', P.coalPile, 24, -8, K, 24, -8);
  put('coal pile', P.coalPile, 41, -3, K, 41, -3);
  put('gear pile', P.gearPile, -6, -13, K, -6, -13);
  put('gear pile', P.gearPile, 5, -13, K, 5, -13);
  put('rope coil', P.ropeCoil, -3, -15, K, -3, -15);
  put('rope coil', P.ropeCoil, 25, 4, K, 25, 4);
  put('rope coil', P.ropeCoil, -33, 6, K, -33, 6);
  put('ladder', P.ladder, -29, -10, K, -29, -10, { face: 'n', height: 8 });
  put('ladder', P.ladder, 36, -13, K, 36, -13, { face: 'n', height: 7 });
  put('spare millstone', P.spareStone, -15, -13, K, -15, -13, { flat: true });
  put('spare millstone', P.spareStone, 12, -14, K, 12, -14, { flat: false });
  put('spare millstone', P.spareStone, 18, -9, K, 18, -9, { flat: true });
  put('weather vane', P.weatherVane, -24, -16, K, -28, 14, -16, { dir: 1 });
  put('weather vane', P.weatherVane, 30, -18, K, 24.5, 12, -18, { dir: -1 });
  hprops.woodpile(kit, 39, -14, { rot: 0 });
  put('crate', hprops.crate, -17, 10, kit, -17, 10, { rot: 0 });
  put('crate', hprops.crate, 17, 8, kit, 17, 8, { rot: 1 });
  put('crate', hprops.crate, 18, 15, kit, 18, 15, { rot: 0 });
  put('sack hoist', P.sackHoist, SITE.hoist[0], SITE.hoist[1], K, SITE.hoist[0], SITE.hoist[1], { out: [-1, 1] });
  report.counts.clutter = items.length + 1;

  // ------------------------------------------------------------ greenery
  // The lesson box stands on the lawn south of the apron (strip x0 -5, z0 10.3): no bush or flower patch in its zone.
  const onBox = stripZoneTest({ x0: -5, z0: 10.3 });
  for (const [x, z, sd, flowers] of [
    [-40, -18, 1, null], [-44, 8, 2, 'flower_cream'], [-8, -36, 3, null], [38, -28, 4, 'flower_yellow'], [-30, 22, 5, 'flower_cream'],
    [-17, -30, 7, null], [16, -26, 8, 'flower_pink'], [8, -33, 9, null], [41, -20, 10, 'flower_cream'], [-3, 25, 11, 'flower_yellow'],
    [10, 26, 12, null], [-21, 25, 13, null], [40, 12, 14, null], [-44, -2, 15, 'flower_yellow'],
  ]) if (land.free(x, z) && OVAL(x, z) < 0.82 && !onBox(x, z)) trees.bush(kit, x, z, { seed: sd, flowers });
  for (const [x, z, c, n] of [
    [-8, 24, 'flower_yellow', 8], [8, 24, 'flower_red', 8], [-14, -17, 'flower_cream', 7], [14, -17, 'flower_yellow', 7],
    [-28, 0, 'flower_red', 6], [24, 9, 'flower_cream', 6], [-38, 8, 'flower_cream', 6], [38, 8, 'flower_yellow', 6],
  ]) if (land.free(x, z) && !onBox(x, z)) hprops.flowerPatch(kit, x, z, c, n);
  // grass: wind tufts lean east; grain stalks beside the granary
  let tufts = 0;
  const trng = mulberry32(seed ^ 0x77aa);
  for (let i = 0; i < 2600 && tufts < 330; i++) {
    const x = Math.floor((trng() * 2 - 1) * rx);
    const z = Math.floor((trng() * 2 - 1) * rz);
    if (!land.free(x, z) || land.ground(x, z) !== 0 || OVAL(x, z) > 0.9) continue;
    const blades = 2 + Math.floor(trng() * 2);
    for (let b = 0; b < blades; b++) {
      const cx = x + 0.25 + trng() * 0.5 + (b - 1) * 0.28;
      const cz = z + 0.2 + trng() * 0.6;
      const h = 0.45 + trng() * 0.45;
      const col = trng() < 0.3 ? 'grass_dry' : 'leaf_light';
      const lean = 0.8;
      kit.bit(cx, 0, cz, 0.22, h * 0.55, 0.22, col, 1);
      kit.bit(cx + 0.14 * lean, h * 0.55, cz, 0.2, h * 0.3, 0.2, col, 1.2);
      kit.bit(cx + 0.3 * lean, h * 0.85, cz, 0.18, h * 0.25, 0.18, col, 1.4);
    }
    tufts++;
  }
  kit.count('wind tufts', tufts);
  // barley and wheat rows along the granary's south flank: the stalks lean with the wind
  for (let i = 0; i < 26; i++) {
    const gx = -20 + (i % 13) * 0.9;
    const gz = -9 + Math.floor(i / 13) * 1.0;
    if (!land.free(Math.floor(gx), Math.floor(gz))) continue;
    kit.bit(gx, 0, gz, 0.2, 1.0, 0.2, 'stem', 1);
    kit.bit(gx + 0.12, 1.0, gz, 0.32, 0.5, 0.32, i % 3 ? 'barley' : 'wheat', 1.5);
  }

  // ------------------------------------------------------------ anchors for the scene
  kit.anchor('bossy', -13, 0, 3);
  kit.anchor('catPerch', -24, 14.4, -16);
  const A = kit.anchors;
  const chimneys = [A.cottage_chimney, A.forge_stack, A.bakehouse_chimney].filter(Boolean);
  const sparks = [A.forge_hearth, A.forge_spark].filter(Boolean);

  // ------------------------------------------------------------ light, then the islets
  bakeLight(world);
  const islets = SITE.islets.map((spec, idx) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: false });
    const ik = built.kit;
    const IK = splitKit(ik);
    if (idx === 0) {
      // a small post mill: a timber post, a plank body on top, a slate roof, a ladder, and a four-bar sail
      ik.fill(0, 0, 0, 0, 3, 0, 'timber');
      for (const [dx, dz] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) ik.line(0, 1, 0, dx, 0, dz, 'plank_dark');
      ik.fill(-2, 4, -2, 2, 8, 2, 'plank');
      ik.fill(-2, 4, -2, 2, 4, 2, 'plank_dark');
      ik.fill(-2, 9, -2, 2, 9, 2, 'roof_slate');
      ik.fill(-1, 10, -1, 1, 10, 1, 'roof_slate');
      ik.fill(0, 11, 0, 0, 11, 0, 'roof_slate_cap');
      ik.fill(0, 6, 2, 0, 7, 2, 'window');
      IK.detail(-0.3, 4.4, 2.0, 0.3, 4.8, 3.2, 'plank');
      ik.fill(-1, 5, -3, 1, 5, -2, 'plank_dark');
      // sail hub on the south face and the four bars (the lattice is a thin cross; its cloth is indigo)
      IK.detail(-0.3, 6.7, 2.0, 0.3, 7.3, 3.0, 'brass');
      IK.detail(-0.2, 7.0 - 4.0, 3.0, 0.2, 7.0 + 4.0, 3.18, 'plank_dark');
      IK.detail(-4.0, 6.9, 3.0, 4.0, 7.1, 3.18, 'plank_dark');
      for (const s of [-1, 1]) {
        IK.detail(0.25, s > 0 ? 7.4 : 2.6, 3.18, 1.45, s > 0 ? 10.8 : 6.6, 3.3, 'sail_indigo');
        IK.detail(s > 0 ? 0.25 : -1.45, 6.3, 3.18, s > 0 ? 3.9 : -0.25, 7.7, 3.3, 'sail_indigo');
      }
      ik.set(2, 3, 0, 'flour');
      trees.bush(ik, 3, 3, { seed: 5, flowers: 'flower_cream' });
      trees.bush(ik, -4, -3, { seed: 6 });
      hprops.flowerPatch(ik, 2, -3, 'flower_yellow', 6);
    } else {
      // an ember brazier, two sack stacks and a bench
      ik.fill(-1, 0, -1, 0, 0, 0, 'stone');
      IK.detail(-1.4, 0.9, -1.4, 1.4, 1.5, 1.4, 'iron');
      IK.detail(-1.0, 1.5, -1.0, 1.0, 1.9, 1.0, 'ember', { emissive: 1 });
      for (const [dx, dz] of [[-1.2, -1.2], [1.0, -1.2], [-1.2, 1.0], [1.0, 1.0]]) IK.detail(dx, 0, dz, dx + 0.3, 1.0, dz + 0.3, 'iron');
      ik.light(0, 2, 0, 14);
      P.sackStack(IK, -3, 1, { n: 3, seed: 2 });
      P.sackStack(IK, 1, -3, { n: 3, seed: 4, rot: 1 });
      ik.glows.push([0, 2, 0]);
    }
    bakeLight(built.world);
    return { ...spec, world: built.world, kit: ik, mesh: null, fallBox: built.fallBox };
  });

  // ------------------------------------------------------------ the object the scene reads
  const island = {
    world, kit, mesh: null, stage: SITE.deck, fall, fallBox: fall, ground: land.ground, isLand: land.isLand, site: SITE, land, islets,
    chimneys, sparks, report,
    finish(meshWorld) {
      const addDetails = (w, k, mesh) => {
        for (const [x0, y0, z0, x1, y1, z1, color, o] of k.details) {
          const [warm, cool] = w.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: o.emissive || 0, warm: o.emissive ? 1 : warm, cool });
        }
      };
      const mesh = meshWorld(world);
      addDetails(world, kit, mesh);
      island.mesh = mesh;
      for (const it of islets) {
        it.mesh = meshWorld(it.world);
        addDetails(it.world, it.kit, it.mesh);
      }
      return island;
    },
  };
  if (typeof parts.meshWorld === 'function') island.finish(parts.meshWorld);
  void B;
  void rnd;
  return island;
}
