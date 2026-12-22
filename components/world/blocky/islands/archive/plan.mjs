// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/plan.js). Changes: D0, D27. To re-sync: copy the file again and re-apply the named changes.
// Archive Tower (island 05), the ground plan: landmass with an underside of flat strata (a stack of books), the Ledger Floor and Result
// Wall, the ring path, the buildings, the Ink Well and the inkfall, trees, lamps, props, hanging lamps and two islets. Layout follows
// the brief (islands/archive-tower-brief.md section 3); metres there, blocks here (x2). One block = 0.5 m, +z is SOUTH, +x is EAST,
// y = 0 is the first course above the grass, the origin is the island centre.
//
// buildIsland(parts, opts) takes the building scripts as parameters (functions (kit, at, opts)):
//   parts.tower, parts.readingHall, parts.scribeCottage, parts.indexHouse, parts.pressHouse   buildings
//   parts.towerOwl   optional (kit, at) the plan calls for the owl's ledge anchor; not needed
//   opts.option      'A' (drawer-and-clock tower, indigo ink) or 'B' (tower of giant books, gold ink)
// A missing building is replaced by a plain box of the brief's size so the layout can be judged.

import { B, bakeLight } from '../../grid.mjs';
import { GeoBuilder } from '../../voxels-core.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, paveBorder, carveCanal, scatterTufts, buildIslet } from '../../land.mjs';
import { fbm2, hash2 } from '../../shared/util.mjs';
import * as trees from '../../buildings/trees.mjs';
import * as hprops from '../../buildings/props.mjs';
import { ginkgo, cypress } from './greens.mjs';
import * as aprops from './props.mjs';
import { ledgerFloor, resultWall, folderRack, FLOOR } from './ledger.mjs';
import { footprint } from './lib.mjs';

const M = (xm, zm) => ({ x: Math.floor(xm * 2), z: Math.floor(zm * 2) });

// the site plan, in blocks (centre cells). size = [x blocks, z blocks, height blocks] for the placeholder box
export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  tower: { at: { x: 0, z: -24 }, size: [14, 14, 32] },
  readingHall: { at: { x: -33, z: -8 }, size: [22, 12, 13] },
  scribeCottage: { at: { x: -30, z: 16 }, size: [12, 10, 11] },
  indexHouse: { at: { x: -24, z: -24 }, size: [10, 8, 9] },
  pressHouse: { at: { x: 30, z: -12 }, size: [14, 10, 11] },
  gazebo: { at: { x: 23, z: 14 }, size: [8, 8, 9] },
  basin: { x0: 28, z0: 10, x1: 37, z1: 17 },
  inkChannel: { from: 18, lo: 31, hi: 33 },
  lamps: [[-7, 21], [6, 21], [-16, 2], [15, 2], [-7, -14], [6, -14]],
  islets: [
    { name: 'lectern', x: -62, y: 10, z: -18, radius: 12, seed: 61 },
    { name: 'pillar', x: 60, y: -8, z: -24, radius: 8, seed: 62 },
  ],
};

const key = (x, z) => x * 4096 + z;

export function buildIsland(parts = {}, opts = {}) {
  const option = opts.option === 'B' ? 'B' : 'A';
  const { rx, rz, depth } = SITE.oval;
  const seed = 20261212;
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 64, seed });
  kit.tealGlows = [];
  const report = { rejected: [], placed: 0 };

  // ------------------------------------------------------------ the land
  const keep = [
    [-47, -16, -20, 0], // reading hall
    [-38, 9, -23, 24], // cottage
    [-32, -30, -18, -18], // index house
    [21, -19, 38, -6], // press house
    [-14, -36, 14, -12], // the tower yard
    [26, 8, 40, 20], // ink well and basin
    [-16, -2, 20, 26], // the stage, its rail and the road round it
    [27, 18, 38, 28], // the inkfall channel
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 9, depth, lobes: 3, rimNoise: 0.2, keep, crystals: 12, vines: 0.12 });
  restrata(world, rx, rz);

  // ------------------------------------------------------------ the roads (2 m wide, cobble) round the stage
  const road = (pts, wdt = 3) => pavePath(land, pts, wdt, 'cobble', { only: ['grass'] });
  road([[-0.5, 19.5], [-0.5, 22.5]]); // from the gate
  road([[-19.5, 22.5], [16.5, 22.5]]); // south leg
  road([[-19.5, 22.5], [-19.5, -14.5], [16.5, -14.5]]); // west leg and the north leg under the tower
  road([[16.5, 22.5], [16.5, -14.5]]); // east leg
  road([[-19.5, -0.5], [-32.5, -0.5]]); // to the reading hall door
  road([[-19.5, 22.5], [-31.5, 22.5]]); // to the cottage
  road([[16.5, -6.5], [30.5, -6.5]]); // to the press house
  road([[16.5, 13.5], [19.5, 13.5]]); // to the ink well
  // the tower yard: flagstone with a cobble border, and a flagstone carpet to the door
  paveBorder(land, -10, -34, 9, -16, 1, 'cobble', { only: ['grass', 'cobble'] });
  paveRect(land, -10, -34, 9, -16, 'flagstone');
  paveRect(land, -2, -16, 1, -13, 'flagstone');

  // ------------------------------------------------------------ the Ink Well: basin of ink and the stream off the rim
  const bz = SITE.basin;
  paveBorder(land, bz.x0, bz.z0, bz.x1, bz.z1, 1, 'stone', { only: ['grass', 'cobble'] });
  for (let z = bz.z0; z <= bz.z1; z++) for (let x = bz.x0; x <= bz.x1; x++) if (land.isLand(x, z)) { kit.set(x, -1, z, 'water'); kit.set(x, -2, z, 'strata_slate'); }
  const canal = carveCanal(land, { axis: 'z', from: SITE.inkChannel.from, to: 'rim', lo: SITE.inkChannel.lo, hi: SITE.inkChannel.hi, edge: 'stone', bed: 'strata_slate' });
  const fall = canal.fall;

  // ------------------------------------------------------------ the stage
  ledgerFloor(kit, land);
  resultWall(kit);
  folderRack(kit);

  // ------------------------------------------------------------ buildings
  const placeholder = (name, at, w, d, h, colour = 'plaster') => {
    const f = footprint(at, w, d);
    kit.fill(f.x0, 0, f.z0, f.x1, h - 1, f.z1, colour);
    kit.count(`placeholder ${name}`);
  };
  for (const name of ['tower', 'readingHall', 'scribeCottage', 'indexHouse', 'pressHouse']) {
    const { at, size } = SITE[name];
    kit.anchor(name, at.x, 0, at.z);
    if (typeof parts[name] === 'function') parts[name](kit, at, { option });
    else placeholder(name, at, ...size, name === 'tower' ? 'roof_slate' : 'plaster');
  }
  // reserved ground: every footprint, the stage with its rail, the wall, the basin, so props never land on them
  const R = [];
  for (const name of ['tower', 'readingHall', 'scribeCottage', 'indexHouse', 'pressHouse', 'gazebo']) {
    const { at, size } = SITE[name];
    const f = footprint(at, size[0], size[1]);
    R.push([f.x0 - 1, f.z0 - 1, f.x1 + 1, f.z1 + 1]);
  }
  R.push([-21, -4, 14, 20], [bz.x0 - 1, bz.z0 - 1, bz.x1 + 1, bz.z1 + 1], [-19, 5, -13, 13], [30, 18, 34, 34]);
  const reserved = (x0, z0, x1, z1) => R.some(([a, b, c, d]) => x1 >= a && x0 <= c && z1 >= b && z0 <= d);
  const cellsFree = (x, z, w, d) => {
    for (let zz = z; zz < z + d; zz++) for (let xx = x; xx < x + w; xx++) {
      if (!land.isLand(xx, zz) || world.get(xx, 0, zz) !== 0) return false;
      if (['water'].includes(land.topName(xx, zz))) return false;
    }
    return !reserved(x, z, x + w - 1, z + d - 1);
  };
  const place = (fn, x, z, w, d, o) => {
    if (!cellsFree(x, z, w, d)) { report.rejected.push([fn.name, x, z]); return false; }
    fn(kit, x, z, o);
    R.push([x - 1, z - 1, x + w, z + d]);
    report.placed++;
    return true;
  };

  // ------------------------------------------------------------ the Ink Well gazebo
  gazebo(kit, SITE.gazebo.at);
  kit.anchor('gazebo', SITE.gazebo.at.x, 0, SITE.gazebo.at.z);
  kit.anchor('basin', (bz.x0 + bz.x1 + 1) / 2, 0, (bz.z0 + bz.z1 + 1) / 2);

  // ------------------------------------------------------------ lamps (teal glass, brass)
  const lampPos = [];
  SITE.lamps.forEach(([x, z], i) => {
    if (!land.isLand(x, z)) return;
    lampPos.push(aprops.lampPost(kit, x, z));
    kit.anchor(`lampPost${i}`, x + 0.5, 5.1, z + 0.5);
  });

  // ------------------------------------------------------------ trees
  const big = M(12, -15);
  const treeList = [
    [ginkgo, big.x, big.z, { height: 18, seed: 1 }, 7],
    [ginkgo, -15, -12, { height: 11, seed: 2 }, 5],
    [ginkgo, 14, -8, { height: 11, seed: 3 }, 5],
    [cypress, -11, -18, { height: 11, seed: 4 }, 2],
    [cypress, 10, -18, { height: 11, seed: 5 }, 2],
    [cypress, -42, 4, { height: 11, seed: 6 }, 2],
    [ginkgo, 28, 24, { height: 11, seed: 7 }, 5], // a little extra shelter by the inkfall
    [ginkgo, -40, 20, { height: 11, seed: 8 }, 5],
  ];
  const crowns = [];
  for (const [fn, x, z, o, r] of treeList) {
    if (!cellsFree(x - 1, z - 1, 3, 3)) { report.rejected.push([fn.name, x, z]); continue; }
    const out = fn(kit, x, z, o);
    crowns.push({ x: out.crown[0], y: out.crown[1], z: out.crown[2], r: out.radius, kind: fn.name });
    R.push([x - 2, z - 2, x + 2, z + 2]);
    void r;
  }

  // ------------------------------------------------------------ yard clutter: 18 things along the paths
  place(aprops.ledgerStack, -38, -1, 2, 2, { n: 5, turn: 0 });
  place(aprops.ledgerStack, -25, 9, 2, 2, { n: 4, turn: 1 });
  place(aprops.ledgerStack, 20, 3, 2, 2, { n: 3, turn: 2 });
  place(aprops.ledgerStack, 10, -12, 2, 2, { n: 4, turn: 1 });
  place(aprops.ledgerStack, 27, -5, 2, 2, { n: 5, turn: 2 });
  place(aprops.inkBarrel, -29, -19, 2, 2);
  place(aprops.inkBarrel, 33, -6, 2, 2);
  place(aprops.inkBarrel, 21, 7, 2, 2);
  place(aprops.inkBarrel, -26, 1, 2, 2);
  place(aprops.filingCabinet, -21, 3, 2, 3, { face: 'E' });
  place(aprops.filingCabinet, 22, -10, 2, 3);
  place(aprops.filingCabinet, -6, -11, 2, 3);
  place(aprops.bench, -12, -8, 5, 1);
  place(aprops.bench, 6, -8, 5, 1);
  place(aprops.noticeBoard, -10, 25, 4, 1);
  place(aprops.mailbox, -23, 20, 1, 1);
  place(aprops.scrollBarrow, -36, 23, 4, 2);
  place(aprops.bookCart, 20, -3, 5, 3);
  // low hedges and planters give the edges a soft line
  place((k, x, z) => aprops.hedgeRow(k, x, z, 8), -18, 26, 8, 2);
  place((k, x, z) => aprops.hedgeRow(k, x, z, 8), 8, 26, 8, 2);
  place((k, x, z) => aprops.hedgeRow(k, x, z, 6), 22, -2, 6, 2);
  place(aprops.ginkgoPlanter, -23, 26, 3, 3);
  place(aprops.ginkgoPlanter, 3, 26, 3, 3);

  // ------------------------------------------------------------ greenery: bushes, flower patches
  for (const [x, z, sd, flowers] of [
    [-44, -20, 1, null], [-44, 12, 2, 'flower_yellow'], [40, -20, 3, null], [42, 4, 4, 'flower_cream'], [-20, 32, 5, null],
    [12, 33, 6, 'flower_yellow'], [-30, -30, 7, null], [30, -26, 8, 'flower_cream'], [-12, -30, 9, null], [-36, 4, 10, 'flower_yellow'],
  ]) if (land.free(x, z) && cellsFree(x - 1, z - 1, 3, 3)) trees.bush(kit, x, z, { seed: sd, flowers });
  for (const [x, z, c, n] of [
    [-16, -22, 'flower_yellow', 8], [14, -24, 'flower_cream', 8], [-36, 12, 'flower_cream', 6], [38, -2, 'flower_yellow', 7],
    [-8, 33, 'flower_yellow', 7], [20, 28, 'flower_cream', 6], [-27, -4, 'flower_yellow', 5], [24, -14, 'flower_cream', 5],
  ]) if (land.free(x, z) && !reserved(x, z, x, z)) hprops.flowerPatch(kit, x, z, c, n);
  scatterTufts(land, 260, 5);

  // ------------------------------------------------------------ hanging lamps: a chain and an amber lantern under the rim
  const hung = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const rr = 0.55 + 0.25 * ((i * 0.618) % 1);
    let x = Math.round(Math.cos(a) * rx * rr);
    let z = Math.round(Math.sin(a) * rz * rr);
    if (!land.isLand(x, z)) { x = Math.round(x * 0.8); z = Math.round(z * 0.8); }
    let y = -Infinity;
    for (const [cx, cz] of [[x - 1, z - 1], [x, z - 1], [x - 1, z], [x, z]]) {
      let t = land.tops.get(key(cx, cz));
      if (t === undefined) { y = -Infinity; break; }
      while (world.get(cx, t - 1, cz) !== 0) t--;
      y = Math.max(y, t);
    }
    if (y === -Infinity) continue;
    const len = 7 + (i % 3);
    kit.detail(x - 0.08, y - len, z - 0.08, x + 0.08, y, z + 0.08, 'iron');
    for (let k = 0; k < len; k += 1.5) kit.detail(x - 0.16, y - k - 0.7, z - 0.16, x + 0.16, y - k - 0.45, z + 0.16, 'brass');
    kit.detail(x - 0.55, y - len - 0.2, z - 0.55, x + 0.55, y - len, z + 0.55, 'brass');
    kit.detail(x - 0.45, y - len - 1.3, z - 0.45, x + 0.45, y - len - 0.2, z + 0.45, 'glow_amber', { emissive: 1 });
    kit.detail(x - 0.55, y - len - 1.5, z - 0.55, x + 0.55, y - len - 1.3, z + 0.55, 'brass');
    kit.world.addLight(x, y - len - 0.8, z, 12);
    hung.push([x, y - len - 0.8, z]);
    kit.anchor(`hanging${i}`, x, y - len - 0.8, z);
  }

  // ------------------------------------------------------------ anchors for the scene
  kit.anchor('bossy', -11, 0, 3);
  kit.anchor('fall', (fall.x0 + fall.x1) / 2, 0, (fall.z0 + fall.z1) / 2);
  kit.anchor('owlLedge', 0, 22, -17); // the tower's south face at y 11 m: informational, the tower script sets its own
  kit.anchor('tealGlowCount', kit.tealGlows.length, 0, 0);

  // ------------------------------------------------------------ the grass turns autumn: dry gold-green over most of the top
  autumnGrass(world, land);

  // ------------------------------------------------------------ light, then the islets
  bakeLight(world);
  const islets = SITE.islets.map((spec) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: spec.name === 'pillar', top: 'grass', depthScale: 1.4 });
    const ik = built.kit;
    const iw = built.world;
    ik.tealGlows = [];
    const anchors = {};
    if (spec.name === 'lectern') {
      // a stone lectern with an open book, a ginkgo, a brass lamp
      ik.fill(-2, 0, 0, 1, 0, 3, 'stone');
      ik.fill(-1, 1, 1, 0, 2, 2, 'strata_slate');
      ik.detail(-1.3, 2.4, 0.5, 1.0, 2.6, 2.6, 'brass');
      ik.detail(-1.15, 2.6, 0.7, -0.05, 2.78, 2.45, 'parchment');
      ik.detail(0.05, 2.6, 0.7, 0.85, 2.78, 2.45, 'parchment');
      ik.detail(-0.08, 2.58, 0.7, 0.08, 2.82, 2.45, 'oxblood');
      for (let i = 0; i < 4; i++) { ik.detail(-1.0, 2.78, 0.95 + i * 0.35, -0.3, 2.86, 1.05 + i * 0.35, 'ink_blue'); ik.detail(0.25, 2.78, 0.95 + i * 0.35, 0.7, 2.86, 1.05 + i * 0.35, 'ink_blue'); }
      ginkgo(ik, 4, -3, { height: 11, seed: 21 });
      aprops.lampPost(ik, -4, 3);
      trees.bush(ik, 6, 4, { seed: 5, flowers: 'flower_yellow' });
      anchors.lamp = [-3.5, 5.1, 3.5];
    } else {
      // a book pillar (stacked ledgers), a crystal and the thin ink fall
      let y = 0;
      const cols = ['book_green', 'oxblood', 'book_blue', 'brass', 'ink_blue', 'oxblood', 'book_green'];
      cols.forEach((c, i) => { const h = i % 2 ? 1 : 2; ik.fill(-1 + (i % 2), y, -1, 1 + (i % 2) - (i === 3 ? 1 : 0), y + h - 1, 1, c); y += h; });
      ik.blob(0.5, y + 1.2, 0.5, 1.2, 'crystal', { ry: 1.8 });
      anchors.crystal = [0.5, y + 1.2, 0.5];
      trees.bush(ik, 3, -2, { seed: 7 });
    }
    bakeLight(iw);
    return { ...spec, world: iw, kit: ik, mesh: null, fallBox: built.fallBox, anchors };
  });

  const island = {
    world, kit, mesh: null, option, fall, fallBox: fall, ground: land.ground, isLand: land.isLand, site: SITE, land, canal, islets,
    crowns, hanging: hung, lampPositions: lampPos, report,
    stage: { x0: FLOOR.x0, z0: FLOOR.z0, x1: FLOOR.x1, z1: FLOOR.z1, y: 0 },
    finish(meshWorld) {
      const addDetails = (w, k, mesh) => {
        for (const [x0, y0, z0, x1, y1, z1, color, o] of k.details) {
          const [warm, cool] = w.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          // D27: the Ledger Floor's file and table cells (ledger.mjs) go to their own mesh, `mesh.ledger`, so the SQL floor can hide them
          const into = o.layer === 'ledger' ? (mesh.ledger ||= new GeoBuilder()) : mesh.solid;
          into.box(x0, y0, z0, x1, y1, z1, color, { emissive: o.emissive || 0, warm: o.emissive ? 1 : warm, cool });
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

// ------------------------------------------------------------------------------------------------ the underside as a stack of books
// Every solid block more than two courses below the grass becomes a flat band of a "cover" colour: bands 2-3 blocks thick, here and
// there a one-block parchment band (the page edges), and the same band at the same height across the whole island, so the lobes read
// as stacked volumes. Crystals and anything not natural ground keep their colour.
function restrata(world, rx, rz) {
  const natural = new Set(['dirt', 'stone', 'cobble', 'strata', 'rock', 'deep'].map((n) => B[n]));
  const covers = ['rock', 'strata_slate', 'strata', 'strata_slate', 'rock', 'strata', 'oxblood', 'strata_slate'];
  // band table by depth below y = -1: thickness and name
  const bands = [];
  let y = 3;
  let i = 0;
  while (y < 90) {
    const thick = 2 + Math.floor(hash2(i * 7 + 3, 11) * 2.2);
    bands.push([y, y + thick - 1, covers[Math.floor(hash2(i * 5 + 1, 3) * covers.length) % covers.length]]);
    y += thick;
    if (i % 3 === 1) { bands.push([y, y, 'parchment']); y += 1; }
    i++;
  }
  const nameAt = (d) => {
    for (const [a, b, n] of bands) if (d >= a && d <= b) return n;
    return 'rock';
  };
  const { ox, oy, oz, nx, ny, nz } = world;
  for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
    // find the column's top (highest solid) to measure depth below the grass
    let top = null;
    for (let yy = oy + ny - 1; yy >= oy; yy--) if (world.get(x, yy, z) !== 0) { top = yy; break; }
    if (top === null) continue;
    // only columns whose top is the island's grass (y = -1) are main land
    for (let yy = top; yy >= oy; yy--) {
      const id = world.get(x, yy, z);
      if (id === 0 || !natural.has(id)) continue;
      const d = -1 - yy;
      if (d < 3) continue;
      world.set(x, yy, z, B[nameAt(d)]);
    }
  }
  void rx; void rz;
}

// The top: most grass becomes dry gold-green by a noise patch, the rest stays Home Farm green. Run after all placement.
function autumnGrass(world, land) {
  const { ox, oz, nx, nz } = world;
  for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
    if (!land.isLand(x, z)) continue;
    const top = land.tops.get(key(x, z));
    if (world.get(x, top, z) !== B.grass) continue;
    world.set(x, top, z, fbm2(x * 0.09 + 3.1, z * 0.09 + 7.7) > 0.42 ? B.grass_dry : B.grass);
  }
}

// The Ink Well gazebo: 8 x 8, a raised plank floor, four timber posts, a stepped slate cupola, a stone pedestal with an ink bowl and a
// quill, two hanging lanterns. Height 9.5 blocks with the finial.
function gazebo(kit, at) {
  const f = footprint(at, 8, 8);
  kit.fill(f.x0, 0, f.z0, f.x1, 0, f.z1, 'plank');
  kit.detail(f.x0 - 0.1, 0, f.z0 - 0.1, f.x1 + 1.1, 0.35, f.z1 + 1.1, 'stone');
  for (const x of [f.x0 + 1, f.x1 - 1]) for (const z of [f.z0 + 1, f.z1 - 1]) kit.fill(x, 1, z, x, 4, z, 'timber');
  // rails between the posts (not on the south side's middle: the entry)
  for (const z of [f.z0 + 1, f.z1 - 1]) for (let x = f.x0 + 2; x <= f.x1 - 2; x++) if (!(z === f.z1 - 1 && x >= at.x - 1 && x <= at.x)) kit.detail(x, 1.1, z + 0.35, x + 1, 1.45, z + 0.65, 'plank_dark');
  for (const x of [f.x0 + 1, f.x1 - 1]) for (let z = f.z0 + 2; z <= f.z1 - 2; z++) kit.detail(x + 0.35, 1.1, z, x + 0.65, 1.45, z + 1, 'plank_dark');
  for (let k = 0; k < 4; k++) {
    const i = f.x0 - 1 + k;
    const j = f.z0 - 1 + k;
    kit.fill(i, 5 + k, j, f.x1 + 1 - k, 5 + k, f.z1 + 1 - k, k === 3 ? 'roof_slate_cap' : 'roof_slate');
  }
  kit.detail(at.x - 0.1, 9, at.z - 0.1, at.x + 0.1, 9.6, at.z + 0.1, 'brass');
  // pedestal, bowl of ink, quill
  const px = at.x - 1;
  const pz = at.z - 1;
  kit.fill(px, 1, pz, px + 1, 1, pz + 1, 'stone');
  kit.detail(px + 0.2, 2, pz + 0.2, px + 1.8, 2.5, pz + 1.8, 'stone');
  kit.detail(px + 0.35, 2.5, pz + 0.35, px + 1.65, 2.7, pz + 1.65, 'brass');
  kit.detail(px + 0.5, 2.7, pz + 0.5, px + 1.5, 2.8, pz + 1.5, 'ink_blue');
  kit.detail(px + 1.3, 2.8, pz + 0.7, px + 1.45, 4.1, pz + 0.85, 'parchment'); // quill
  kit.detail(px + 1.3, 3.9, pz + 0.6, px + 1.45, 4.1, pz + 0.7, 'parchment');
  kit.lantern(f.x0 + 1.5, 4.2, at.z + 0.5);
  kit.lantern(f.x1 - 0.5, 4.2, at.z + 0.5);
  kit.count('ink well');
}
