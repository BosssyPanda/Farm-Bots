// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/plan.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up), D19 (option B is the default; opts.freeze and opts.railDepth: the game's island arrives with no search drawn on the floor and no cube on the rail, because no run has played). To re-sync: copy the file again and re-apply the named changes.
// Hedge Maze (island 08), the ground plan: landmass, paths, the Maze and the Call Rail, every building placed where the brief says.
// Layout follows islands/hedge-maze-brief.md section 3 (metres there, blocks here: multiply by 2). One block = half a metre. +z is SOUTH
// (toward the camera), +x is EAST, y = 0 is the first course above the ground.
//
// buildIsland(parts, opts)
//   parts.belvedere, parts.fractalTree   landmark scripts (kit, at, opts) for option A and B; a plain box of the brief's size stands in
//   parts.cottage, parts.glasshouse      building scripts (kit, at, opts); parts.meshWorld is optional (island.finish(meshWorld) later)
//   opts.option   'A' (Belvedere tower, green-gold dusk) or 'B' (12 m fractal topiary tree, moonlit)
//   opts.wall     wall height of the maze in blocks: 3 (1.5 m, default) or 2 (1.0 m)
// Returns { world, kit, mesh, fall, fallBox, land, islets, anchors..., lampPosts, glows, clutter, finish(meshWorld) } (same shape as Harbor's).

import { B, bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, paveBorder, carveCanal, scatterTufts, buildIslet } from '../../land.mjs';
import * as trees from '../../buildings/trees.mjs';
import { stripZoneTest } from '../../shared/stripZone.mjs';
import * as hprops from '../../buildings/props.mjs';
import { buildMaze, MAZE } from './maze.mjs';
import { buildRail } from './callrail.mjs';
import * as garden from './buildings/gardenprops.mjs';

const M = (xm, zm) => ({ x: Math.floor(xm * 2), z: Math.floor(zm * 2) }); // metres -> block the footprint is centred on

// The site plan, in metres from the brief (x east, z south) with the blocks it becomes.
export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  belvedere: { m: [0, -13], size: [12, 12, 25] },
  fractalTree: { m: [0, -13], size: [12, 12, 24] },
  cottage: { m: [-18, -3], size: [10, 8, 12] },
  glasshouse: { m: [17, -9], size: [16, 10, 8] },
  shed: { m: [-20, -10] },
  arch: { m: [-6, 14.5] },
  cutter: { m: [-9.5, 11] },
  fountain: { m: [9, -8] },
  topiaryTree: { m: [14, 3] },
  quicksort: { m: [-10, -7] },
  gourd: { m: [-13.5, 7] },
  pool: { m: [16, 12], size: [16, 8] },
  lamps: [[-9, 13], [9, 13], [-9, -3], [9, -3], [-3, -9], [3, -9]],
  islets: [
    { name: 'spiral', kind: 'spiral', m: [-30, -4], y: 5, radius: 6, seed: 31 },
    { name: 'arch', kind: 'arch', m: [29, -16], y: -3, radius: 4, seed: 32 },
  ],
};

export function buildIsland(parts = {}, opts = {}) {
  const option = opts.option === 'A' ? 'A' : 'B';
  const wallBlocks = opts.wall === 2 ? 2 : 3;
  const hedgeName = option === 'B' ? 'hedge_moon' : 'hedge';
  const capName = option === 'B' ? 'leaf_moon' : 'leaf_light';
  const go = { hedge: hedgeName, cap: capName };
  const { rx, rz, depth } = SITE.oval;
  const seed = 20261212;
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 64, seed });

  // ------------------------------------------------------------ the land: an oval with three bulges (south lawn, south-east pool lobe, north-west shed)
  const keep = [
    [-46, -26, -34, -14], // tool shed, shear rack
    [-46, -12, -30, 2], // cottage
    [-14, -36, 14, -18], // belvedere and its yard
    [22, -26, 44, -10], // glasshouse
    [-24, 31, 26, 43], // south lawn, call rail, hedgehogs
    [22, 14, 47, 33], // reflecting pool and the lip of the falls
    [-30, 6, -14, 26], // gourd patch, cutter
  ];
  const lobes = [
    { x: -18, z: 8, r: 15, amp: 1 },
    { x: 20, z: -4, r: 13, amp: 0.78 },
    { x: -2, z: -24, r: 11, amp: 0.58 },
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 11, depth, lobes, rimNoise: 0.32, keep, crystals: 6, vines: 0.26 });

  // ------------------------------------------------------------ paving first (grass tops), everything else stands on it
  const ap = M(...SITE.arch.m);
  paveRect(land, -24, 26, 26, 35, 'flagstone', { only: ['grass'] }); // the front terrace: arch, rail
  paveBorder(land, -24, 26, 26, 35, 1, 'cobble', { only: ['grass'] });
  pavePath(land, [[ap.x, 26], [ap.x, 25]], 4, 'path'); // arch to the maze entrance
  const maze = buildMaze(land, kit, { wallBlocks, hedge: hedgeName, cap: capName, freeze: opts.freeze ?? 0.78 });
  paveBorder(land, MAZE.x0, MAZE.z0, MAZE.x0 + 29, MAZE.z0 + 29, 1, 'cobble', { only: ['grass'] }); // a kerb round the maze
  // paths, 2 m wide cobble: exit to tower, tower to cottage, tower to glasshouse
  pavePath(land, [[12, -6], [12, -14], [5, -20], [2, -21]], 4, 'cobble', { only: ['grass', 'dirt'] });
  pavePath(land, [[-5, -24], [-31, -24], [-31, 0], [-36, 0], [-36, -2]], 4, 'cobble', { only: ['grass'] });
  pavePath(land, [[6, -24], [20, -22], [28, -12], [34, -12]], 4, 'cobble', { only: ['grass'] });
  paveRect(land, -7, -23, 6, -20, 'flagstone', { only: ['grass', 'cobble'] }); // the forecourt of the landmark
  paveBorder(land, -7, -23, 6, -20, 1, 'cobble', { only: ['grass'] });

  // ------------------------------------------------------------ the reflecting pool and the falls
  const pp = M(...SITE.pool.m);
  const px0 = pp.x - 8;
  const pz0 = pp.z - 4;
  paveBorder(land, px0, pz0, px0 + 15, pz0 + 7, 1, 'flagstone');
  for (let z = pz0; z < pz0 + 8; z++) for (let x = px0; x < px0 + 16; x++) {
    if (!land.isLand(x, z)) continue;
    land.setTop(x, z, 'water');
    kit.set(x, land.tops.get(x * 4096 + z) - 1, z, 'cobble');
  }
  const canal = carveCanal(land, { axis: 'x', from: px0 + 14, to: 'rim', lo: pp.z - 1, hi: pp.z + 1, edge: 'flagstone', bed: 'cobble' });
  const fall = canal.fall;

  // ------------------------------------------------------------ helpers
  const clutter = [];
  const at = (m) => M(m[0], m[1]);
  const placeholder = (name, a, w, d, h, colour, dx = 0, dz = 0) => {
    const x0 = a.x - Math.floor(w / 2) + dx;
    const z0 = a.z - Math.floor(d / 2) + dz;
    kit.fill(x0, 0, z0, x0 + w - 1, h - 1, z0 + d - 1, colour);
    kit.count(`placeholder ${name}`);
  };
  const building = (name, colour, o = {}) => {
    const { m, size } = SITE[name];
    const a = at(m);
    kit.anchor(name, a.x, 0, a.z);
    if (typeof parts[name] === 'function') parts[name](kit, a, { ...go, option, ...o });
    else placeholder(name, a, ...size, colour);
    return a;
  };
  const put = (fn, xb, zb, o = {}) => {
    if (!land.isLand(xb, zb)) return false;
    clutter.push({ kind: fn.name, x: xb, z: zb });
    fn(kit, { x: xb, z: zb }, { ...go, ...o });
    return true;
  };

  // ------------------------------------------------------------ the Call Rail
  buildRail(kit, { depth: opts.railDepth ?? 4 });

  // ------------------------------------------------------------ landmark: option A the Belvedere, option B the fractal topiary tree
  const lm = option === 'A' ? 'belvedere' : 'fractalTree';
  const tower = building(lm, option === 'A' ? 'marble' : hedgeName);
  kit.anchor('landmark', tower.x, 0, tower.z);

  // ------------------------------------------------------------ buildings
  building('cottage', 'plaster');
  building('glasshouse', 'glass');
  garden.entranceArch(kit, ap, go);
  kit.anchor('arch', ap.x, 0, ap.z);

  // tool shed: 3 x 3 m, plank_dark walls, a one metre lean-to roof of slate, the cutter parked by it
  {
    const s = at(SITE.shed.m);
    const x0 = s.x - 3;
    const z0 = s.z - 3;
    kit.walls(x0, 0, z0, x0 + 5, 0, z0 + 5, 'cobble');
    kit.fill(x0, 1, z0, x0 + 5, 5, z0 + 5, 'plank_dark');
    kit.fill(x0 + 1, 1, z0 + 1, x0 + 4, 5, z0 + 4, 'air');
    for (const [x, z] of [[x0, z0], [x0 + 5, z0], [x0, z0 + 5], [x0 + 5, z0 + 5]]) kit.fill(x, 1, z, x, 5, z, 'timber');
    for (let y = 1; y <= 4; y++) { kit.set(x0 + 2, y, z0 + 5, 'air'); kit.set(x0 + 3, y, z0 + 5, 'air'); kit.set(x0 + 2, y, z0 + 4, 'door'); kit.set(x0 + 3, y, z0 + 4, 'door'); }
    kit.set(x0, 3, z0 + 2, 'window');
    kit.set(x0, 3, z0 + 3, 'window');
    // lean-to, high at the north (3 courses of slope over 6 blocks, 1 m of rise)
    for (let z = 0; z < 6; z++) {
      const y = 6 + Math.floor((5 - z) / 2.5);
      kit.fill(x0 - 1, y - 0, z0 + z, x0 + 6, y, z0 + z, z % 2 ? 'roof_slate' : 'roof_slate_cap');
    }
    kit.lantern(x0 + 4.9, 3.6, z0 + 6.3);
    kit.detail(x0 + 4.8, 3.6, z0 + 6.0, x0 + 5.0, 4.6, z0 + 6.4, 'iron');
    kit.anchor('shed', s.x, 0, s.z);
  }
  // Hedge Cutter: 2 x 2 m, 2 m tall: a timber frame on four wheels with a brass shear arm
  {
    const c = at(SITE.cutter.m);
    const x0 = c.x - 2;
    const z0 = c.z - 2;
    kit.fill(x0, 1, z0, x0 + 3, 1, z0 + 3, 'timber');
    kit.fill(x0, 2, z0, x0 + 3, 2, z0 + 3, 'plank_dark');
    kit.fill(x0, 3, z0, x0, 6, z0, 'timber');
    kit.fill(x0 + 3, 3, z0, x0 + 3, 6, z0, 'timber');
    kit.fill(x0, 3, z0 + 3, x0, 6, z0 + 3, 'timber');
    kit.fill(x0 + 3, 3, z0 + 3, x0 + 3, 6, z0 + 3, 'timber');
    kit.fill(x0, 7, z0, x0 + 3, 7, z0 + 3, 'iron');
    kit.fill(x0 + 1, 3, z0 + 1, x0 + 2, 4, z0 + 2, 'barn_red'); // the motor
    for (const [wx, wz] of [[x0 - 0.3, z0 - 0.1], [x0 + 3.3, z0 - 0.1], [x0 - 0.3, z0 + 3.1], [x0 + 3.3, z0 + 3.1]]) kit.detail(wx - 0.3, 0, wz - 0.15, wx + 0.5, 1.8, wz + 0.2, 'iron');
    // the shear arm reaching north: two brass blades that open and close
    kit.detail(x0 + 0.5, 4.2, z0 - 3.6, x0 + 1.2, 4.5, z0, 'brass');
    kit.detail(x0 + 1.4, 4.2, z0 - 3.6, x0 + 2.1, 4.5, z0, 'brass');
    kit.detail(x0 + 0.4, 5.0, z0 + 0.4, x0 + 2.6, 5.3, z0 + 0.7, 'iron');
    kit.anchor('cutter', c.x, 0, c.z);
  }

  // ------------------------------------------------------------ garden: fountain, topiary tree, quicksort row, gourd patch
  put(garden.fountain, ...Object.values(at(SITE.fountain.m)));
  put(garden.topiaryTree, ...Object.values(at(SITE.topiaryTree.m)), {});
  put(garden.quicksortRow, ...Object.values(at(SITE.quicksort.m)));
  put(garden.gourdPatch, ...Object.values(at(SITE.gourd.m)));

  // lamp posts (6), light spreads 12 blocks
  const lampSpots = [];
  for (const m of SITE.lamps) {
    const a = at(m);
    if (land.isLand(a.x, a.z)) lampSpots.push(garden.lampPost(kit, a));
  }

  // cypress columns (3, 6 m), round oaks (3), blossom (2): rim and back
  const treeSpots = { cypress: [[-26, -30], [30, -28], [-40, 6], [40, -4], [10, -32], [-16, -32], [-38, 26], [38, 20], [-30, 34], [24, 36], [44, 10], [-44, -6]], oak: [[-42, 18], [40, 14], [-22, 36], [26, 38], [36, 36]], blossom: [[-26, -33], [20, -34], [-38, 24]] };
  let n = 0;
  for (const [x, z] of treeSpots.cypress) if (n < 5 && land.free(x, z) && land.mask(x, z) < 0.9) { garden.cypress(kit, { x, z }, { height: 12, colour: 'hedge_yew' }); clutter.push({ kind: 'cypress', x, z }); n++; }
  n = 0;
  for (const [x, z] of treeSpots.oak) if (n < 3 && land.free(x, z) && land.mask(x, z) < 0.86) { trees.roundTree(kit, x, z, { seed: 50 + n }); clutter.push({ kind: 'oak', x, z }); n++; }
  n = 0;
  for (const [x, z] of treeSpots.blossom) if (n < 2 && land.free(x, z) && land.mask(x, z) < 0.86) { trees.blossom(kit, x, z, { seed: 70 + n }); clutter.push({ kind: 'blossom', x, z }); n++; }

  // yard clutter: 6 benches, 6 urns, 1 sundial, 1 wheelbarrow, 4 topiary balls, 3 shear racks, 1 hose reel
  [[-18, 33, 's'], [20, 33, 's'], [-2, -16, 's'], [22, -2, 'w'], [-22, 0, 'e'], [8, 20, 'w']].forEach(([x, z, face]) => { put(garden.bench, x, z, { face }); });
  [[-8, -21], [6, -21], [-16, 31], [-8, 33], [16, 31], [24, 31]].forEach(([x, z], i) => put(garden.urn, x, z, { flower: i % 2 ? 'flower_pink' : 'leaf' }));
  put(garden.sundial, -22, -2);
  put(garden.wheelbarrow, -30, 22);
  [[-20, 29], [-5, -19], [21, 29], [4, -19]].forEach(([x, z]) => put(garden.topiaryBall, x, z));
  [[-38, -26], [-24, 24], [25, -25]].forEach(([x, z]) => put(garden.shearRack, x, z));
  put(garden.hoseReel, -16, 33);

  // parterres: low yew borders round beds of striped flowers (skips any cell that is not free grass)
  const parterre = (x0, z0, x1, z1, colours) => {
    const freeCell = (x, z) => land.free(x, z);
    for (let z = z0; z <= z1; z++) {
      for (let x = x0; x <= x1; x++) {
        if (!freeCell(x, z)) continue;
        const edge = x === x0 || x === x1 || z === z0 || z === z1;
        if (edge) {
          kit.set(x, 0, z, 'hedge_yew');
        } else {
          const stripe = colours[(((option === 'A' ? x : z) % colours.length) + colours.length) % colours.length];
          land.setTop(x, z, 'soil');
          kit.set(x, 0, z, stripe);
          if ((x + z) % 2 === 0) kit.bit(x + 0.5, 1, z + 0.5, 0.34, 0.28, 0.34, stripe, 1.1);
        }
      }
    }
    kit.count('parterres');
  };
  parterre(-20, -22, -10, -16, ['flower_pink', 'flower_cream', 'flower_yellow']);
  parterre(8, -17, 18, -13, ['flower_yellow', 'flower_red', 'flower_cream']);
  parterre(-26, 37, -12, 41, ['flower_red', 'flower_cream', 'flower_pink']);
  parterre(14, 37, 28, 41, ['flower_yellow', 'flower_pink', 'flower_cream']);
  parterre(-31, -2, -24, 3, ['flower_cream', 'flower_pink']);
  // The lesson box stands on the south lawn (strip x0 -5, z0 18.5): no tree, bush or flower patch in its zone.
  const onBox = stripZoneTest({ x0: -5, z0: 18.5 });
  for (const [x, z] of [[-21, 27], [23, 27], [-4, 37], [8, 38]]) if (!onBox(x, z)) { garden.cypress(kit, { x, z }, { height: 10, colour: 'hedge_yew' }); clutter.push({ kind: 'cypress', x, z }); }

  // flowers and bushes round the edges, tufts
  for (const [x, z, sd, flowers] of [
    [-34, 12, 1, 'flower_pink'], [36, 0, 2, 'flower_cream'], [-30, 30, 3, null], [30, 32, 4, 'flower_yellow'], [-14, 36, 5, 'flower_pink'], [14, 37, 6, null],
    [-42, -4, 7, null], [-26, -28, 8, 'flower_cream'], [24, -30, 9, null], [-36, 18, 10, null], [40, 28, 11, 'flower_pink'],
  ]) if (land.free(x, z) && land.mask(x, z) < 0.9 && !onBox(x, z)) trees.bush(kit, x, z, { seed: sd, flowers, color: 'hedge' });
  for (const [x, z, c, k] of [[-24, 18, 'flower_yellow', 8], [-10, -16, 'flower_pink', 8], [28, 30, 'flower_cream', 8], [-6, 36, 'flower_red', 8], [38, 8, 'flower_yellow', 7], [-34, 4, 'flower_pink', 7], [16, -18, 'flower_cream', 6], [24, 12, 'flower_pink', 7]])
    if (land.free(x, z) && !onBox(x, z)) hprops.flowerPatch(kit, x, z, c, k);
  scatterTufts(land, 340, 6);

  // ------------------------------------------------------------ anchors for the scene (metres in the brief, blocks here)
  const A = (name, m, y = 0) => { const a = at(m); kit.anchor(name, a.x, y, a.z); };
  A('bossy', [-6, 15.5]);
  A('hedgehogHome', [0, 19]);
  A('owlPerch', [0, -13], 24);
  kit.anchor('beacon', tower.x, 22.5, tower.z);

  // ------------------------------------------------------------ light, then the islets
  bakeLight(world);
  const islets = SITE.islets.map((spec) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: spec.kind === 'arch', top: 'grass' });
    const ik = built.kit;
    if (spec.kind === 'spiral') {
      garden.spiralTopiary(ik, { x: 0, z: 0 }, go);
      garden.urn(ik, { x: 3, z: 2 }, { flower: 'flower_pink' });
      garden.lampPost(ik, { x: -4, z: 2 });
      trees.bush(ik, 3, -3, { seed: 5, flowers: 'flower_cream' });
      ik.anchor('spiral', 0, 0, 0);
    } else {
      // a hedge arch on two marble posts, a thin stream running to the rim
      ik.fill(-2, 0, -1, -1, 5, 0, 'marble');
      ik.fill(1, 0, -1, 2, 5, 0, 'marble');
      ik.fill(-2, 6, -1, 2, 7, 0, go.hedge);
      ik.fill(-1, 6, -1, 1, 6, 0, 'air');
      ik.fill(-2, 8, -1, 2, 8, 0, go.cap);
      ik.fill(-2, 5, -1, -2, 5, 0, 'brass');
      ik.fill(2, 5, -1, 2, 5, 0, 'brass');
      trees.bush(ik, -3, 3, { seed: 6 });
      trees.bush(ik, 3, 3, { seed: 7, flowers: 'flower_pink' });
      ik.lantern(-2.5, 4, 1.2);
    }
    bakeLight(built.world);
    const a = M(...spec.m);
    return { ...spec, x: a.x, y: Math.round(spec.y * 2), z: a.z, world: built.world, kit: ik, mesh: null, fallBox: built.fallBox };
  });

  const island = {
    world, kit, mesh: null, option, fall, fallBox: fall, ground: land.ground, isLand: land.isLand, site: SITE, land, canal, islets, maze,
    lampPosts: lampSpots, clutter, wallBlocks,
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
  return island;
}
