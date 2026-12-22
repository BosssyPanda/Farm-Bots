// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/plan.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop (island 03), the ground plan: landmass with iron bands, forge vents, hanging gears and rim chains; the paths, the
// Assembly Floor, the buildings, the edge feature, trees, lamps, props and two islets. Layout follows
// ../../../../islands/clockwork-workshop-brief.md section 3 (metres there; blocks here, x2). One block = 0.5 m, +z south, +x east,
// y = 0 is the first course above the ground (grass = the top of y -1). The oval top has radii rx 46, rz 38 blocks (46 x 38 m).
//
// buildIsland(parts = {}, opts = {}):  opts.option 'A' (default) or 'B'
//   parts.landmark   (kit, at, opts) the landmark building script: option A = gearTower.build, option B = the mill's build. Missing: a plain box.
//   parts.meshWorld  meshWorld from blocky/voxels.js; without it mesh = null and the caller runs island.finish(meshWorld)
// RETURNS { world, kit, mesh, stage, fall, fallBox, ground, isLand, site, land, canal, islets, hangingGears, bossy, finish(meshWorld),
//   slag, pipeEnd, rail, mice, report }
//   stage {x0:-12,z0:2,x1:11,z1:17} (cells, the test bed); fallBox = the water spill (option A) or null; slag = { x, z } lip in blocks (option B)
//   hangingGears [{ x, y, z, r, dir }] blocks, centre of each upright gear (r blocks) under the island; islets [{ name, x, y, z, radius, world,
//   kit, mesh, anchors }] x, y, z blocks; rail { x0, x1, z, y } the track (cells), for the cart; mice [{x, z}] yard cells for the wind-up mice.
// ANCHORS in kit.anchors (ABSOLUTE blocks): tower/mill (landmark `at`), foundry, boiler, tank, lodge, depot, crusher, bossy, fall, plus each
//   building's own (stackA/B, arch0..3, steam, lampLantern..., clockCentre... for the tower) and lampPost0..5, tree0..4, pad0..5, vent0..5.

import { B, bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, paveBorder, carveCanal, scatterTufts, buildIslet } from '../../land.mjs';
import * as trees from '../../buildings/trees.mjs';
import * as hprops from '../../buildings/props.mjs';
import * as stageB from './buildings/assemblyStage.mjs';
import * as foundryB from './buildings/foundry.mjs';
import * as boilerB from './buildings/boilerHouse.mjs';
import * as yardB from './buildings/yard.mjs';
import * as yp from './buildings/yardProps.mjs';
import { wrap, gearXY, lift as liftKit } from './kitUtil.mjs';

const M = (xm, zm) => ({ x: Math.floor(xm * 2), z: Math.floor(zm * 2) });

export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  landmark: { m: [-2, -13], size: { A: [12, 12, 29], B: [24, 14, 28] } },
  foundry: { m: [12.5, -8] }, // brief (13, -9): nudged 1 m south-west so its west wall clears the blueprint wall and its NE corner stays on land
  boiler: { m: [13, 7] },
  tank: { m: [17, 3] },
  lodge: { m: [-16, 3] },
  depot: { m: [-15, -9] },
  crusher: { m: [-9, 14.5] }, // brief (-9, 13): 1.5 m south so the main road passes north of it
  rail: { x0: -22, x1: 10, z: -17 }, // cells; 2 wide
  lamps: [[-7.4, 4.4], [-3, 12.5], [3, 12.5], [8.5, -1], [-9.5, -6.5], [17.5, 12]],
  oaks: [[-21.5, -3.5], [9.5, -17], [-17, -17]], // polish pass: the two back oaks stand wider apart so the landmark's outline is clear
  maples: [[-17.5, 12.5], [19, 13]],
  pads: [[-5, 13], [5, 13.5], [-21, 14], [-26.5, -4], [19, -2.5], [-12, -11.5]],
  flowerBeds: [[-16, 8], [8, 17.5]],
  mice: [[-8, 5], [10, 5], [-12, 12], [3, -4], [15, 12], [-18, -2]],
  islets: [
    { name: 'gear', x: -60, y: 8, z: -12, radius: 6, seed: 31 },
    { name: 'bell', x: 58, y: -6, z: -28, radius: 4, seed: 41 },
  ],
};

export function buildIsland(parts = {}, opts = {}) {
  const option = (opts.option || 'A').toUpperCase() === 'B' ? 'B' : 'A';
  const { rx, rz, depth } = SITE.oval;
  const seed = 20261222;
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 62, seed });
  const K = wrap(kit);
  const report = { option, nudges: [], counts: {} };

  // ------------------------------------------------------------ the land
  const keep = [
    [-42, -26, -21, -12], // depot
    [-41, -1, -24, 13], // lodge, its yard
    [-14, -35, 5, -17], // the landmark and its yard
    [-12, -18, 16, 21], // the Assembly Floor
    [9, -29, 41, -1], // foundry, conveyor
    [19, 1, 40, 21], // boiler house, tank
    [-40, 20, -26, 34], // outfall, south-west rim (polish pass: it left the east rim, behind the Run button)
    [-24, 23, -12, 34], // scrap crusher
    [-8, 21, 8, 34], // the front approach
  ];
  const lobes = [
    { x: -15, z: -7, r: 16, amp: 1 },
    { x: 17, z: 8, r: 13, amp: 0.8 },
    { x: -5, z: 19, r: 10, amp: 0.6 },
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 11, depth, lobes, rimNoise: 0.32, keep, crystals: 0, vines: 0.12 });

  // ---- three riveted iron bands round the underside: rows d 9..10, 18..19 and 27..28 below the top, on every exposed block
  const solidAt = (x, y, z) => world.get(x, y, z) !== 0;
  const exposure = (x, y, z) => {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!solidAt(x + dx, y, z + dz)) return [dx, dz];
    return solidAt(x, y - 1, z) ? null : [0, 0];
  };
  const { ox, oy, oz, nx, nz } = world;
  let rivets = 0;
  for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
    if (!land.isLand(x, z)) continue;
    const top = land.ground(x, z) - 1;
    for (const d0 of [9, 18, 27]) for (let d = d0; d <= d0 + 1; d++) {
      const y = top - d;
      if (!solidAt(x, y, z)) continue;
      const e = exposure(x, y, z);
      if (!e) continue;
      kit.set(x, y, z, 'iron');
      if (d === d0 && (x + z * 3) % 4 === 0 && (e[0] || e[1]) && rivets < 420) {
        const fx = e[0] > 0 ? x + 1 : e[0] < 0 ? x - 0.14 : x + 0.35;
        const fz = e[1] > 0 ? z + 1 : e[1] < 0 ? z - 0.14 : z + 0.35;
        kit.detail(fx, y + 0.35, fz, fx + 0.14 + (e[0] ? 0 : 0.3), y + 0.65, fz + 0.14 + (e[1] ? 0 : 0.3), 'brass');
        rivets++;
      }
    }
  }
  report.counts.rivets = rivets;

  // ---- six forge vents on the underside: a 2 x 2 patch of forge blocks pressed into the rock, with a light
  const vents = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.45;
    const dirx = Math.cos(a);
    const dirz = Math.sin(a);
    const yTop = -1 - (13 + (i % 3) * 5);
    for (let r = 60; r > 4; r -= 0.5) {
      const x = Math.floor(dirx * r);
      const z = Math.floor(dirz * r);
      if (!solidAt(x, yTop, z)) continue;
      const px = Math.floor(-dirz * 0.9 + 0.5 * Math.sign(-dirz || 1));
      const pz = Math.floor(dirx * 0.9 + 0.5 * Math.sign(dirx || 1));
      for (const [ddx, ddz, ddy] of [[0, 0, 0], [0, 0, 1], [px, pz, 0], [px, pz, 1]]) if (solidAt(x + ddx, yTop + ddy, z + ddz)) kit.set(x + ddx, yTop + ddy, z + ddz, 'forge');
      const gx = x + 0.5 + dirx * 1.6;
      const gz = z + 0.5 + dirz * 1.6;
      kit.glows.push([gx, yTop + 1, gz]);
      kit.light(Math.round(gx), yTop, Math.round(gz), 12);
      kit.anchor(`vent${i}`, gx, yTop + 1, gz);
      vents.push([gx, yTop + 1, gz]);
      break;
    }
  }

  // ---- two upright gears hanging under the island (they turn: 20 s a turn, opposite ways); find the bottom of a column and hang below it
  const bottomOf = (x, z) => {
    for (let y = -1; y >= oy; y--) if (!solidAt(x, y - 1, z)) return y;
    return oy;
  };
  const hangingGears = [];
  for (const [gx, gz, dir] of [[-26, 12, 1], [24, -8, -1]]) {
    const b = bottomOf(gx, gz);
    hangingGears.push({ x: gx, y: b - 5, z: gz, r: 4, dir });
    for (let y = b; y >= b - 2; y--) kit.set(gx, y, gz, 'iron'); // the axle bracket, from the rock down to the hub
    kit.set(gx, b - 3, gz, 'brass');
  }

  // ---- eight chains hung over the rim (the rim top gets a brass post, the cliff a hanging chain)
  const chains = [];
  for (let i = 0; i < 8; i++) {
    const a = 0.3 + i * 0.785;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    for (let r = 60; r > 8; r -= 0.5) {
      const x = Math.floor(dx * r);
      const z = Math.floor(dz * r);
      if (!land.isLand(x, z)) continue;
      const out = Math.abs(dx) * rz > Math.abs(dz) * rx ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
      if (land.isLand(x + out[0], z + out[1])) break;
      kit.set(x, 0, z, 'brass');
      const fx = out[0] > 0 ? x + 1 : out[0] < 0 ? x - 0.12 : x + 0.38;
      const fz = out[1] > 0 ? z + 1 : out[1] < 0 ? z - 0.12 : z + 0.38;
      for (let k = 0; k < 9; k++) {
        const yy = -1.5 - k * 0.95;
        kit.detail(fx, yy, fz, fx + 0.12 + (out[0] ? 0 : 0.24), yy + 0.62, fz + 0.12 + (out[1] ? 0 : 0.24), k % 2 ? 'steel' : 'iron');
      }
      chains.push([x, z]);
      break;
    }
  }
  report.counts.chains = chains.length;

  // ------------------------------------------------------------ paving: roads, the foundry apron, the track
  const A = (name, m, y = 0) => { const at = M(...m); kit.anchor(name, at.x, y, at.z); return at; };
  pavePath(land, [[-32, 12], [-32, 22], [27, 22]], 4, 'cobble'); // main road: lodge door, gate, east
  pavePath(land, [[0, 19], [0, 36]], 4, 'cobble'); // the gate road to the front rim
  pavePath(land, [[16, 22], [16, -2]], 4, 'cobble'); // east road up to the foundry apron
  pavePath(land, [[26, 19], [26, 22]], 4, 'cobble'); // boiler house door
  pavePath(land, [[-26, 6], [-14, 6]], 3, 'cobble'); // lodge to the bed
  pavePath(land, [[-4, -20], [-4, -14], [-26, -14], [-26, 22]], 4, 'cobble'); // the tower road
  paveRect(land, 11, -9, 39, -2, 'cobble', { only: ['grass'] }); // foundry apron
  paveBorder(land, 11, -9, 39, -2, 1, 'path', { only: ['grass'] });
  paveRect(land, -38, -13, -22, -10, 'path', { only: ['grass'] }); // depot yard
  paveRect(land, -17, 21, -13, 24, 'path', { only: ['grass'] });

  // ------------------------------------------------------------ the buildings
  const at = {};
  at.landmark = A('landmark', SITE.landmark.m);
  const lm = parts.landmark;
  // Option B: the mill stands on a 2 m stone plinth (4 blocks) so its giant cog clears the blueprint wall and the gantry from the camera.
  const LIFT = option === 'B' ? 4 : 0;
  if (LIFT) {
    const { x: mx, z: mz } = at.landmark;
    for (let z = mz - 10; z <= mz + 8; z++) for (let x = mx - 9; x <= mx + 9; x++) {
      if (!land.isLand(x, z)) continue;
      kit.fill(x, 0, z, x, LIFT - 2, z, 'stone');
      kit.set(x, LIFT - 1, z, 'cobble');
    }
    for (let k = 0; k < 3; k++) for (let x = mx - 1; x <= mx + 3; x++) {
      const z = mz + 9 + k;
      if (!land.isLand(x, z)) continue;
      kit.fill(x, 0, z, x, LIFT - 2 - k, z, 'stone');
      kit.set(x, LIFT - 1 - k, z, 'cobble');
    }
  }
  if (typeof lm === 'function') lm(LIFT ? liftKit(kit, LIFT) : kit, at.landmark, { parts: false, option });
  else {
    const [w, d, h] = SITE.landmark.size[option];
    kit.fill(at.landmark.x - Math.floor(w / 2), 0, at.landmark.z - Math.floor(d / 2), at.landmark.x - Math.floor(w / 2) + w - 1, h - 1, at.landmark.z - Math.floor(d / 2) + d - 1, option === 'A' ? 'cream' : 'plank_dark');
    kit.count('placeholder landmark');
  }
  stageB.build(kit, { x: 0, z: 0 });
  kit.anchor('stage', 0, 0, 10);
  at.foundry = A('foundry', SITE.foundry.m);
  foundryB.build(kit, at.foundry);
  at.boiler = A('boiler', SITE.boiler.m);
  boilerB.build(kit, at.boiler);
  at.tank = A('tank', SITE.tank.m);
  boilerB.tank(kit, at.tank);
  at.lodge = A('lodge', SITE.lodge.m);
  yardB.lodge(kit, at.lodge);
  at.depot = A('depot', SITE.depot.m);
  yardB.depot(kit, at.depot);
  at.crusher = A('crusher', SITE.crusher.m);
  yardB.crusher(kit, at.crusher);
  const bossy = [-11, 0, 3]; // tile (0, 0) of the bed, x -5.5 m, z 1.5 m
  kit.anchor('bossy', ...bossy);

  // foundry: lantern brackets on the three piers between the arches
  for (let i = 0; i < 3; i++) {
    const a0 = kit.anchors[`arch${i}`];
    const a1 = kit.anchors[`arch${i + 1}`];
    const px = (a0[0] + a1[0]) / 2;
    const z = a0[2] + 0.9;
    K.detail(px - 0.12, 5.2, z - 0.1, px + 0.12, 6.4, z + 0.1, 'iron');
    K.detail(px - 0.12, 6.3, z - 0.1, px + 0.12, 6.5, z + 1.0, 'iron');
    kit.lantern(px, 5.7, z + 0.9);
  }

  // ------------------------------------------------------------ the rail track, z -17..-16 (m -8.5..-7.5), depot to foundry
  yp.railTrack(kit, SITE.rail.x0, SITE.rail.x1, SITE.rail.z);
  kit.anchor('rail', SITE.rail.x0, 0, SITE.rail.z + 1);

  // ------------------------------------------------------------ the edge feature
  let fall = null;
  let canal = null;
  let slag = null;
  let pipeEnd = null;
  // The outfall is on the SOUTH-WEST rim (polish pass; it was on the east rim, behind the Run button). A 5-block (2.5 m) wide runnel from a
  // header tank spills off the rim: hot copper water (A) or glowing slag (B).
  {
    const lo = -36;
    const hi = -32;
    const tankMat = option === 'A' ? 'copper_cw' : 'iron';
    kit.fill(-30, 0, 24, -28, 3, 26, tankMat);
    kit.fill(-30, 4, 24, -28, 4, 26, 'brass_lit');
    for (const y of [1, 3]) K.detail(-30.15, y - 0.1, 23.85, -27.85, y + 0.2, 26.15, 'brass');
    kit.lantern(-29, 5.4, 25);
    K.detail(-31.2, 1.4, 24.6, -32.4, 2.1, 25.4, tankMat);
    K.detail(-32.2, 0.9, 24.6, -32.8, 2.1, 25.4, tankMat);
    canal = carveCanal(land, { axis: 'z', from: 23, to: 'rim', lo, hi, edge: option === 'A' ? 'copper_cw' : 'iron', bed: option === 'A' ? 'copper_cw' : 'iron' });
    fall = canal.fall;
    kit.anchor('fall', (fall.x0 + fall.x1) / 2, 0, fall.z0);
    if (option === 'A') {
      pipeEnd = [-34, 0.5, 26];
    } else {
      for (let x = lo; x <= hi; x++) for (let z = 23; z <= fall.z0 - 0.5; z++) if (land.isLand(x, z)) kit.set(x, -1, z, 'forge');
      slag = { x: (fall.x0 + fall.x1) / 2, z: fall.z0, box: fall };
      kit.anchor('slag', slag.x, 0, slag.z);
      for (let z = 24; z < fall.z0; z += 4) kit.glows.push([(lo + hi + 1) / 2, 0.6, z + 0.5]);
    }
  }

  // ------------------------------------------------------------ trees: 3 oaks (copper maples in option A only), lamps, props
  const placed = [];
  const tryPlace = (xm, zm, w, d) => {
    const at0 = M(xm, zm);
    for (let z = at0.z - 1; z <= at0.z + d; z++) for (let x = at0.x - 1; x <= at0.x + w; x++) if (!land.isLand(x, z)) return null;
    return at0;
  };
  SITE.oaks.forEach(([xm, zm], i) => {
    const p = tryPlace(xm, zm, 4, 4);
    if (!p) { report.nudges.push(`oak ${i} off land`); return; }
    trees.oak(kit, p.x, p.z, { seed: 3 + i * 5 });
    kit.anchor(`tree${i}`, p.x, 0, p.z);
    placed.push(['oak', p]);
  });
  SITE.maples.forEach(([xm, zm], i) => {
    const p = tryPlace(xm, zm, 4, 4);
    if (!p) { report.nudges.push(`maple ${i} off land`); return; }
    if (option === 'A') yp.maple(kit, p, { seed: 6 + i * 4 });
    else trees.roundTree(kit, p.x, p.z, { seed: 6 + i * 4 });
    kit.anchor(`tree${3 + i}`, p.x, 0, p.z);
  });
  const lampSpots = [];
  SITE.lamps.forEach(([xm, zm], i) => {
    const p = M(xm, zm);
    yp.lampPost(kit, p);
    kit.anchor(`lampPost${i}`, p.x + 0.5, 0, p.z + 0.5);
    lampSpots.push([p.x + 0.5, p.z + 0.5]);
  });
  SITE.pads.forEach(([xm, zm], i) => {
    const p = M(xm, zm);
    if (![...Array(16).keys()].every((k) => land.isLand(p.x - 2 + (k % 4), p.z - 2 + Math.floor(k / 4)))) return;
    yp.brassPad(kit, p);
    kit.anchor(`pad${i}`, p.x, 0, p.z);
  });
  SITE.flowerBeds.forEach(([xm, zm], i) => yp.flowerBed(kit, M(xm, zm), { colours: i ? ['flower_pink', 'flower_cream'] : ['flower_yellow', 'flower_red'] }));

  // yard clutter: 3 gear heaps, 6 barrels, 8 crates, anvil, 4 oil drums, 2 tyre stacks, wheelbarrow, 2 ladders, rusting tractor
  const clutter = [];
  const put = (kind, xm, zm, fn) => {
    const p = M(xm, zm);
    if (!land.isLand(p.x, p.z)) return;
    fn(p);
    clutter.push({ kind, x: p.x, z: p.z });
  };
  for (const [x, z] of [[-18.5, -6.5], [-9.5, -8.8], [9.2, -0.2]]) put('gearHeap', x, z, (p) => yp.gearHeap(kit, p));
  for (const [x, z] of [[-13.2, -10.5], [-12.5, -10.8], [14.5, -12.8], [20.2, 1.5], [-23.5, 6.5], [-8.6, 17.5]]) put('barrel', x, z, (p) => hprops.barrel(kit, p.x, p.z));
  for (const [x, z] of [[-17.5, -12.5], [-16.5, -12.7], [-8, -15.6], [-23, 2.5], [19.2, 9.5], [18.5, 5.8], [-3.8, 17.2], [7.5, -2.2]]) put('crate', x, z, (p) => (x % 2 ? yp.crateStack(kit, p) : hprops.crate(kit, p.x, p.z)));
  put('anvil', -9.5, 4.5, (p) => yp.anvil(kit, p));
  for (const [x, z, c] of [[-13.6, 7.5, 'steel_blue'], [-13.6, 8.6, 'copper_cw'], [11, 11.5, 'steel_blue'], [-14.2, 16, 'brick']]) put('drum', x, z, (p) => yp.oilDrum(kit, p, { colour: c }));
  put('tyres', -10.6, 17.2, (p) => yp.tyreStack(kit, p));
  put('tyres', -9.4, 17.8, (p) => yp.tyreStack(kit, p));
  put('wheelbarrow', -20.6, 7.6, (p) => yp.wheelbarrow(kit, p));
  put('ladder', -13.6, 0.2, (p) => yp.ladder(kit, { x: p.x, z: p.z }));
  put('ladder', 18.8, -3.1, (p) => yp.ladder(kit, { x: p.x, z: p.z }, { lean: 0.3 }));
  put('tractor', -2.5, -17.5, (p) => yp.rustTractor(kit, p));
  put('gearPost', 4.2, 13.4, (p) => yp.gearPost(kit, p));

  // bushes, flower patches, grass tufts
  const lift = (fn, x, z, o) => fn(kit, x, z, o);
  for (const [x, z, sd, fl] of [[-40, 16, 1, null], [38, 26, 2, 'flower_yellow'], [-44, -6, 3, null], [30, -34, 4, null], [-26, -34, 5, 'flower_cream'], [12, 34, 6, null], [-34, 30, 7, null], [42, 4, 8, 'flower_red'], [-1, -37, 9, null]])
    if (land.free(x, z)) lift(trees.bush, x, z, { seed: sd, flowers: fl });
  for (const [x, z, c, n] of [[-30, 17, 'flower_yellow', 7], [20, 29, 'flower_red', 7], [-8, 36, 'flower_cream', 7], [40, -24, 'flower_pink', 6], [-30, -4, 'flower_pink', 6]])
    if (land.free(x, z)) hprops.flowerPatch(kit, x, z, c, n);
  scatterTufts(land, 240, 5);

  // ------------------------------------------------------------ light, then the islets
  bakeLight(world);
  const islets = SITE.islets.map((spec, si) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: false, top: 'grass' });
    const ik = built.kit;
    const IK = wrap(ik);
    const anchors = {};
    if (si === 0) {
      // a 6 m islet with an upright brass gear (4 m = 8 blocks across, turns once in 9 s: the scene adds the mesh) on an iron stand
      ik.fill(-1, 0, -1, 0, 1, 0, 'iron');
      ik.fill(-2, 0, -2, 1, 0, 1, 'stone');
      anchors.gear = [0, 8.5, 0.5];
      trees.bush(ik, 3, 2, { seed: 5, flowers: 'flower_yellow' });
      trees.bush(ik, -3, -3, { seed: 6 });
      hprops.flowerPatch(ik, 2, -3, 'flower_red', 5);
      ik.lantern(2, 1.6, 2);
      ik.fill(2, 0, 2, 2, 0, 2, 'iron');
    } else {
      // a 4 m islet with a bell post and a small copper tree
      ik.fill(-1, 0, 0, -1, 7, 0, 'timber');
      ik.fill(1, 0, 0, 1, 7, 0, 'timber');
      ik.fill(-1, 7, 0, 1, 7, 0, 'timber');
      ik.detail(-0.5, 5.2, -0.15, 0.5, 6.8, 0.15, 'brass');
      ik.detail(-0.15, 4.9, -0.1, 0.15, 5.2, 0.1, 'iron');
      ik.fill(0, 7, 0, 0, 8, 0, 'iron');
      IK.detail(-1.25, 7.9, -0.5, 1.25, 8.2, 0.5, 'roof_slate');
      yp.maple(ik, { x: -3, z: 1 }, { seed: 9 });
      ik.lantern(2, 1.6, 1);
      ik.fill(2, 0, 1, 2, 0, 1, 'iron');
      anchors.bell = [0, 6, 0.5];
    }
    bakeLight(built.world);
    return { ...spec, world: built.world, kit: ik, mesh: null, fallBox: built.fallBox, anchors };
  });

  const island = {
    world, kit, mesh: null, stage: { x0: -12, z0: 2, x1: 11, z1: 17, y: 0 }, fall, fallBox: option === 'A' ? fall : null, slagBox: option === 'B' ? fall : null, ground: land.ground, isLand: land.isLand, site: SITE, land, canal,
    islets, hangingGears, vents, chains, slag, pipeEnd, option, landmarkLift: LIFT, bossy, lampPosts: lampSpots, buoyLamps: [], clutter, report,
    rail: { ...SITE.rail, y: 0 }, mice: SITE.mice.map(([xm, zm]) => M(xm, zm)),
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
  void gearXY;
  return island;
}
