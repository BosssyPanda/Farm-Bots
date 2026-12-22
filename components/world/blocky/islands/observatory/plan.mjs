// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/plan.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Observatory (island 09), the ground plan: the landmass and its underside, the cobble paths with star pips, the stage (Data Board,
// Forecast Field, Gene Rack, Crop Oracle), the landmark (Great Dome or refractor tower, from the other helper's files), the lodge, the
// planetarium, the data shed, the weather mast, the reflecting pool and the starfall off the rim, trees, lamp posts, yard props,
// four hanging lens-glints under the island and two islets.
// One block = 0.5 m. +z is SOUTH (toward the camera), +x is EAST, y = 0 is the first course above the grass (grass = the top of y = -1).
// The oval top has radii rx 46, rz 38 BLOCKS (the island is 46 x 38 m).
//
// buildIsland(parts, opts)
//   parts.landmark   { build(kit, at, opts), size: [w, d, h] }   the Great Dome or the refractor tower; a plain box of `size` when missing
//   parts.meshWorld  meshWorld from blocky/voxels.js; without it the caller runs island.finish(meshWorld)
//   opts.option      'A' | 'B'   (A: Great Dome, B: refractor tower; the plan is the same, the landmark and the light differ)
//   opts.drawParts   true draws the landmark's and the buildings' movable parts at rest (pictures only); default false
//
// SITE (metres in the brief -> blocks here = metres x 2). NUDGES from the brief, all because the oval is only 46 x 38 m:
//   Great Dome (-2,-13) -> (-2,-12)        its back corner at z -17 was 0.99 of the oval
//   Planetarium (-15,-9) -> (-12,-8)       corner (-18.5,-12.5) was 1.08 of the oval
//   Data shed (12,-9) -> (10,-9.5)         corner (17,-12) was 0.95
//   Weather station (11,-2) -> (13,-0.5)   the aisle in front of the board needed the row z -4..-2.5 free
//   Starfall (19,11) -> channel x 17..18, off the rim at about z 12.5   (the rim at x 19 is already at z 10)
// LAYOUT (blocks): board x -12..11 z -11..-10 | field tiles x -12..11 z 2..17, border x -14..13 z 0..19 | rack z 21 | oracle x 7..10 z -7..-4
//   dome (-4,-24) 20 x 20 | planetarium (-24,-16) 14 x 14 | lodge (-32,6) 12 x 10 | data shed (20,-19) 20 x 12 | mast cells x 23..28 z -4..1
//   pool x 23..36 z 5..14 | channel x 34..36 z 14..rim
// ANCHORS in kit.anchors (ABSOLUTE blocks): see stage.js, lodge.js, planetarium.js, dataShed.js, plus bossy (-11, 0, 3), landmark (-4, 0, -24),
//   pool (30, 0, 9.5), fall (the lip of the starfall), perchDome / perchMast / perchLodge (owl perches), lensGlint0..3, lampPost0..5, pine0..2.

import { bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, carveCanal, buildIslet, scatterTufts } from '../../land.mjs';
import { mulberry32, hash2 } from '../../shared/util.mjs';
import * as trees from '../../buildings/trees.mjs';
import * as hprops from '../../buildings/props.mjs';
import * as lodgeB from './buildings/lodge.mjs';
import * as planetariumB from './buildings/planetarium.mjs';
import * as dataShedB from './buildings/dataShed.mjs';
import * as stageB from './buildings/stage.mjs';
import * as yard from './buildings/props.mjs';

const M = (xm, zm) => ({ x: Math.round(xm * 2), z: Math.round(zm * 2) });

export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  landmarkAt: M(-2, -12),
  landmarkSize: { A: [20, 20, 25], B: [10, 10, 28] },
  planetariumAt: M(-12, -8),
  lodgeAt: M(-16, 3),
  shedAt: M(10, -9.5),
  mastCell: { x: 23, z: -4 },
  pool: { x0: 23, z0: 5, x1: 36, z1: 14 },
  channel: { lo: 34, hi: 36 },
  lamps: [[-29, 12], [-16, 16], [-16, -4], [16, -4], [4, 24], [-12, 24]],
  pines: [[-38, -8, 14], [38, -6, 13], [8, -31, 16]],
  blossoms: [[-30, 22], [21, 26]],
  islets: [
    { name: 'telescope', x: -60, y: 8, z: -12, radius: 6, seed: 61, kind: 'telescope' },
    { name: 'pine', x: 58, y: -6, z: -28, radius: 4, seed: 73, kind: 'pine' },
  ],
  seed: 20261222,
};

export function buildIsland(parts = {}, opts = {}) {
  const option = opts.option === 'B' ? 'B' : 'A';
  const { rx, rz, depth } = SITE.oval;
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 70, seed: SITE.seed });
  const rnd = mulberry32(SITE.seed);
  const report = { nudges: [], skipped: [], counts: {} };

  // ------------------------------------------------------------ the land
  const keep = [
    [-16, -12, 16, 24], // stage
    [-42, -28, 38, -8], // the north row: planetarium, dome, board, shed
    [-42, -2, -20, 26], // lodge and its yard
    [20, -28, 34, -12], // shed
    [20, 2, 40, 28], // pool and starfall
    [-14, 20, 14, 30], // south apron
    [-42, -12, -34, -4], [34, -10, 42, -2], [4, -35, 14, -28], // pines
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 19, depth, lobes: 3, rimNoise: 0.25, keep, crystals: 6, vines: 0, spikes: true });
  const dirtyTop = (x, z) => land.isLand(x, z);
  void dirtyTop;

  // ------------------------------------------------------------ paths: cobble, 4 blocks (2 m) wide, with star pips
  const W = 4;
  const pathPts = [
    [[-33, 11], [-33, 24], [0, 24], [0, 21]], // lodge door -> south apron -> the field gate
    [[-16, 25], [-16, -7], [-14, -7]], // the west road
    [[-16, -6.5], [27, -6.5]], // the aisle in front of the board, on to the shed
    [[26, -6.5], [26, -13]], // shed door
    [[-16, -7], [-16, -24], [-14, -24]], // to the dome's west steps
    [[-24, -9], [-24, -7], [-16, -7]], // planetarium door to the west road
  ];
  for (const pts of pathPts) pavePath(land, pts, W, 'cobble', { only: ['grass', 'dirt'] });
  // pips: a pale block every 6 cells along the straight runs
  const pips = [];
  const pipRun = (x0, z0, x1, z1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let s = 3; s < n; s += 6) {
      const x = Math.round(x0 + ((x1 - x0) * s) / n);
      const z = Math.round(z0 + ((z1 - z0) * s) / n);
      if (land.topName(x, z) === 'cobble') { land.setTop(x, z, 'dome_white'); pips.push([x, z]); }
    }
  };
  pipRun(-33, 12, -33, 23); pipRun(-32, 24, -1, 24); pipRun(-16, 24, -16, -6); pipRun(-15, -6, 26, -6); pipRun(26, -7, 26, -12);

  // ------------------------------------------------------------ the stage
  const stage = stageB.buildStage(land, kit);
  const reserved = [
    { name: 'field', x0: -14, z0: 0, x1: 13, z1: 22 },
    { name: 'board', x0: -13, z0: -12, x1: 12, z1: -8 },
    { name: 'rods', x0: 13, z0: -9, x1: 25, z1: -6 },
    { name: 'oracle', x0: 5, z0: -8, x1: 12, z1: -3 },
  ];

  // ------------------------------------------------------------ buildings
  const at = {
    landmark: SITE.landmarkAt, planetarium: SITE.planetariumAt, lodge: SITE.lodgeAt, shed: SITE.shedAt,
  };
  const partOpts = opts.drawParts ? {} : { parts: false };
  const lm = parts.landmark;
  const lmSize = lm && lm.size ? lm.size : SITE.landmarkSize[option];
  if (lm && typeof lm.build === 'function') lm.build(kit, at.landmark, partOpts);
  else {
    const [w, d, h] = lmSize;
    const x0 = at.landmark.x - Math.floor(w / 2);
    const z0 = at.landmark.z - Math.floor(d / 2);
    kit.fill(x0, 0, z0, x0 + w - 1, h - 1, z0 + d - 1, option === 'A' ? 'dome_white' : 'indigo');
    kit.count('placeholder landmark');
  }
  kit.anchor('landmark', at.landmark.x, 0, at.landmark.z);
  planetariumB.build(kit, at.planetarium, partOpts);
  lodgeB.build(kit, at.lodge);
  dataShedB.build(kit, at.shed);
  yard.weatherMast(kit, SITE.mastCell.x, SITE.mastCell.z, partOpts);
  const lmRect = { x0: at.landmark.x - Math.floor(lmSize[0] / 2) - 1, z0: at.landmark.z - Math.floor(lmSize[1] / 2) - 1, x1: at.landmark.x + lmSize[0] - Math.floor(lmSize[0] / 2), z1: at.landmark.z + lmSize[1] - Math.floor(lmSize[1] / 2) };
  reserved.push({ name: 'landmark', ...lmRect });
  reserved.push({ name: 'planetarium', x0: at.planetarium.x - 8, z0: at.planetarium.z - 8, x1: at.planetarium.x + 7, z1: at.planetarium.z + 8 });
  reserved.push({ name: 'lodge', x0: at.lodge.x - 6, z0: at.lodge.z - 5, x1: at.lodge.x + 5, z1: at.lodge.z + 5 });
  reserved.push({ name: 'shed', x0: at.shed.x - 11, z0: at.shed.z - 7, x1: at.shed.x + 10, z1: at.shed.z + 7 });
  reserved.push({ name: 'mast', x0: SITE.mastCell.x - 1, z0: SITE.mastCell.z - 1, x1: SITE.mastCell.x + 6, z1: SITE.mastCell.z + 6 });

  // ------------------------------------------------------------ the reflecting pool and the starfall
  const P = SITE.pool;
  for (let z = P.z0; z <= P.z1; z++) for (let x = P.x0; x <= P.x1; x++) {
    if (!land.isLand(x, z)) continue;
    const edge = x === P.x0 || x === P.x1 || z === P.z0 || z === P.z1;
    if (edge) land.setTop(x, z, 'dome_white');
    else { kit.set(x, -1, z, 'water'); kit.set(x, -2, z, 'board_navy'); }
  }
  // a few star pips in the kerb, and stepping stones to the pool edge
  for (const [x, z] of [[24, 5], [28, 5], [32, 5], [23, 8], [36, 8], [26, 14], [30, 14]]) if (land.isLand(x, z)) kit.set(x, -1, z, 'cream');
  const canal = carveCanal(land, { axis: 'z', from: P.z1, to: 'rim', dir: 1, lo: SITE.channel.lo, hi: SITE.channel.hi, edge: 'dome_white', bed: 'board_navy' });
  const fall = canal.fall;
  kit.anchor('pool', (P.x0 + P.x1 + 1) / 2, 0, (P.z0 + P.z1 + 1) / 2);
  kit.anchor('fall', (fall.x0 + fall.x1) / 2, 0, (fall.z0 + fall.z1) / 2);
  reserved.push({ name: 'pool', x0: P.x0 - 1, z0: P.z0 - 1, x1: SITE.channel.hi + 2, z1: 34 });

  // ------------------------------------------------------------ occupancy helpers for the loose props
  const overlap = (a, b) => a.x0 <= b.x1 && a.x1 >= b.x0 && a.z0 <= b.z1 && a.z1 >= b.z0;
  const placed = [];
  const place = (name, fn, x, z, w, d, ...args) => {
    const r = { name, x0: x, z0: z, x1: x + w - 1, z1: z + d - 1 };
    const cells = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]];
    const bad = (rr) => [[rr.x0, rr.z0], [rr.x1, rr.z0], [rr.x0, rr.z1], [rr.x1, rr.z1], [(rr.x0 + rr.x1) >> 1, (rr.z0 + rr.z1) >> 1]].some(([cx, cz]) => !land.isLand(cx, cz) || land.topName(cx, cz) === 'water' || (rr !== r && land.topName(cx, cz) === 'cobble')) || reserved.some((b) => overlap(rr, b)) || placed.some((b) => overlap(rr, b));
    if (!bad(r)) {
      fn(kit, x, z, ...args);
      placed.push(r);
      report.counts[name] = (report.counts[name] || 0) + 1;
      return true;
    }
    // a prop that lands in the sky or on another building is nudged to the nearest free ground (closest first, at most 9 blocks)
    if (name !== 'lampPost' && name !== 'pine' && name !== 'blossom') {
      const tries = [];
      for (let dz = -9; dz <= 9; dz++) for (let dx = -9; dx <= 9; dx++) if (dx || dz) tries.push([dx, dz, dx * dx + dz * dz * 1.2]);
      tries.sort((a, b) => a[2] - b[2]);
      for (const [dx, dz] of tries) {
        const rr = { name, x0: x + dx, z0: z + dz, x1: x + dx + w - 1, z1: z + dz + d - 1 };
        if (bad(rr)) continue;
        fn(kit, x + dx, z + dz, ...args);
        placed.push(rr);
        report.counts[name] = (report.counts[name] || 0) + 1;
        report.nudges.push(`${name} ${x},${z} -> ${x + dx},${z + dz}`);
        return true;
      }
    }
    report.skipped.push(`${name} @ ${x},${z}`);
    return false;
  };

  // ------------------------------------------------------------ lamp posts (3 m), pines, blossom trees
  const lampSpots = [];
  SITE.lamps.forEach(([x, z], i) => {
    if (place('lampPost', yard.lampPost, x, z, 1, 1)) { kit.anchor(`lampPost${i}`, x + 0.5, 0, z + 0.5); lampSpots.push([x + 0.5, 5.7, z + 0.5]); }
  });
  const treeAt = [];
  SITE.pines.forEach(([x, z, h], i) => {
    if (place('pine', yard.pine, x - 3, z - 3, 7, 7, { height: h, seed: i + 3 })) { kit.anchor(`pine${i}`, x + 0.5, 0, z + 0.5); treeAt.push([x, z]); }
  });
  const petals = [];
  SITE.blossoms.forEach(([x, z], i) => {
    if (place('blossom', (k, xx, zz) => trees.blossom(k, xx + 3, zz + 3, { seed: 40 + i }), x - 3, z - 3, 7, 7)) {
      if (kit.anchors.crown) petals.push([...kit.anchors.crown]);
    }
  });

  // ------------------------------------------------------------ yard clutter: 3 telescope stands, 2 easels, 4 benches, 6 film crates, 2 globes,
  // 3 sundials, 2 flower beds 6 x 2 m, 6 pads 2 x 2 m
  const yardList = [
    ['telescopeStand', yard.telescopeStand, -24, 14, 3, 3, 0], ['telescopeStand', yard.telescopeStand, 18, 17, 3, 3, 0], ['telescopeStand', yard.telescopeStand, -6, -30, 3, 3, 1],
    ['easel', yard.easel, -21, 20, 3, 2, 0], ['easel', yard.easel, 24, 19, 3, 2, 0],
    ['bench', yard.bench, -29, 14, 4, 2, 0], ['bench', yard.bench, 17, 22, 4, 2, 0], ['bench', yard.bench, -22, -8, 4, 2, 0], ['bench', yard.bench, 29, 18, 2, 4, 1],
    ['filmCrates', yard.filmCrates, -25, 3, 3, 2], ['filmCrates', yard.filmCrates, -25, 6, 3, 2], ['filmCrates', yard.filmCrates, 10, -12, 3, 2], ['filmCrates', yard.filmCrates, 14, -12, 3, 2], ['filmCrates', yard.filmCrates, 32, -4, 3, 2], ['filmCrates', yard.filmCrates, 34, 22, 3, 2],
    ['globe', yard.globe, -19, 12, 2, 2], ['globe', yard.globe, 27, 24, 2, 2],
    ['sundial', yard.sundial, -20, 25, 3, 3], ['sundial', yard.sundial, 20, 24, 3, 3], ['sundial', yard.sundial, -3, 26, 3, 3],
    ['flowerBed', yard.flowerBed, -38, 14, 12, 4], ['flowerBed', yard.flowerBed, -38, 19, 12, 4],
    ['pad', yard.pad, -23, 3, 4, 4], ['pad', yard.pad, -37, -4, 4, 4], ['pad', yard.pad, 31, 25, 4, 4], ['pad', yard.pad, 37, 6, 4, 4], ['pad', yard.pad, 20, 6, 4, 4], ['pad', yard.pad, 30, -9, 4, 4],
  ];
  for (const [name, fn, x, z, w, d, ...a] of yardList) place(name, fn, x, z, w, d, ...a);
  report.counts.yardTotal = placed.filter((p) => !['lampPost', 'pine', 'blossom'].includes(p.name)).length;

  // greenery: bushes, patches, tufts
  const greens = [[-40, 6, 1, null], [40, 2, 2, 'flower_cream'], [-42, 24, 3, null], [38, 16, 4, 'flower_cream'], [-6, -34, 5, null], [30, -28, 6, 'flower_cream'], [-38, -20, 7, null], [24, 30, 8, null], [-24, 32, 9, 'flower_cream']];
  for (const [x, z, sd, fl] of greens) if (land.free(x, z) && !reserved.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) && !placed.some((b) => x >= b.x0 - 1 && x <= b.x1 + 1 && z >= b.z0 - 1 && z <= b.z1 + 1)) trees.bush(kit, x, z, { seed: sd, flowers: fl });
  for (const [x, z, c, n] of [[-34, 28, 'flower_cream', 8], [-8, 30, 'blossom', 7], [10, 29, 'flower_cream', 8], [36, 20, 'flower_pink', 6], [-40, -2, 'flower_cream', 7], [32, -22, 'blossom', 7]]) {
    if (land.free(x, z)) hprops.flowerPatch(kit, x, z, c, n);
  }
  scatterTufts(land, 320, 9);

  // ------------------------------------------------------------ lens-glints: four starlight beads on ropes under the island
  const lenses = [];
  [[-22, 4], [10, 14], [-4, -10], [26, -4]].forEach(([x, z], i) => {
    let y = -3;
    while (world.get(x, y - 1, z) !== 0) y--;
    const bottom = y;
    kit.detail(x + 0.45, bottom - 9, z + 0.45, x + 0.55, bottom, z + 0.55, 'rope');
    kit.detail(x, bottom - 11, z, x + 1, bottom - 9, z + 1, 'starlight', { emissive: 1 });
    kit.detail(x + 0.2, bottom - 8.9, z + 0.2, x + 0.8, bottom - 8.6, z + 0.8, 'brass');
    kit.anchor(`lensGlint${i}`, x + 0.5, bottom - 10, z + 0.5);
    lenses.push([x + 0.5, bottom - 10, z + 0.5]);
  });

  // ------------------------------------------------------------ owl perches (the owls themselves come from the animal files)
  // A: the top edge of the Data Board, in front of the white drum (the dome shell and its drum leave no free ledge). B: the tower's gallery deck, on the rail by the south-west lantern.
  if (option === 'A') kit.anchor('perchDome', -8, 9, -10.5);
  else kit.anchor('perchDome', at.landmark.x - 3.4, 21, at.landmark.z + 4.9);
  kit.anchor('perchMast', SITE.mastCell.x + 3, 16, SITE.mastCell.z + 3);
  if (kit.anchors.lodge_ridge) kit.anchor('perchLodge', ...kit.anchors.lodge_ridge);
  kit.anchor('bossy', stage.anchors.bossy[0], 0, stage.anchors.bossy[1]);

  // ------------------------------------------------------------ light, then the islets
  bakeLight(world);
  const islets = SITE.islets.map((spec) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: spec.kind === 'pine', top: spec.kind === 'telescope' ? 'stone' : 'grass' });
    const ik = built.kit;
    const anchors = {};
    if (spec.kind === 'telescope') {
      // a rock, a small telescope on it, and a crystal
      ik.fill(-2, 0, -1, 1, 1, 1, 'rock');
      ik.fill(-1, 2, -1, 0, 2, 0, 'stone');
      yard.telescopeStand(ik, -1, -1, 0);
      ik.blob(3, 1.5, 2, 1.1, 'crystal', { ry: 2 });
      ik.detail(2.4, 3.2, 1.4, 3.6, 3.5, 2.6, 'aurora', { emissive: 0.8 });
      ik.world.addLight(3, 2, 2, 11, 'cool');
      ik.glows.push([3, 2.5, 2, 0x7ff0d4]);
      anchors.crystal = [3, 2.5, 2];
    } else {
      trees.roundTree(ik, 0, 0, { seed: 5 });
      ik.blob(0, 2, 0, 2.2, 'leaf_dark', { ry: 3, add: true });
      anchors.pine = [0, 0, 0];
    }
    bakeLight(built.world);
    return { ...spec, world: built.world, kit: ik, mesh: null, fallBox: built.fallBox, anchors };
  });

  // ------------------------------------------------------------ the object the scene reads
  const island = {
    world, kit, mesh: null, stage: stage.anchors, fall, fallBox: fall, canal, ground: land.ground, isLand: land.isLand, site: SITE, land, islets, option,
    petals, lensGlints: lenses, lampSpots, treeAt, pips, report, landmarkSize: lmSize, reserved, placed,
    finish(meshWorld) {
      const addDetails = (w, k, mesh) => {
        for (const [x0, y0, z0, x1, y1, z1, color, o] of k.details) {
          const [warm, cool] = w.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: o.emissive || 0, warm: o.emissive ? 1 : warm, cool: o.emissive ? 0 : cool });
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
  void rnd; void hash2;
  if (typeof parts.meshWorld === 'function') island.finish(parts.meshWorld);
  return island;
}
