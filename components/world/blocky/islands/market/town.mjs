// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/town.js). Changes: D0, D11. To re-sync: copy the file again and re-apply the named changes.
// Market Town, assembled: the plan (plan.js) with the REAL building scripts, then the dressing the brief asks for on top
// (bunting, the Price Ledger cord, planters, yard clutter, the two islets) and the data the scene needs (anchors per
// building, the stage geometry, where the creatures stand). No three.js in here: it runs in the browser and in Node, so
// tools/market-smoke.mjs and tools/market-view.mjs can use it. The caller meshes the result (island.finish(meshWorld)).
//
// Units: blocks (0.5 m) unless a name says metres. +x east, +z south, y = 0 is the first course above the ground.

import { buildIsland, SITE } from './plan.mjs';
import { B, VoxelWorld, createKit, bakeLight, PALETTE } from '../../grid.mjs';
import { buildIslet } from '../../land.mjs';
import * as trees from '../../buildings/trees.mjs';
import * as hp from '../../buildings/props.mjs';
import { build as clockTower } from './buildings/clockTower.mjs';
import { build as guildhall } from './buildings/guildhall.mjs';
import { build as rowHouses } from './buildings/rowHouses.mjs';
import { build as bakery } from './buildings/bakery.mjs';
import { build as weighHouse } from './buildings/weighHouse.mjs';
import { build as inn } from './buildings/inn.mjs';
import { build as stalls } from './buildings/stalls.mjs';
import * as plazaKit from './buildings/plazaKit.mjs';
import * as marketProps from './buildings/marketProps.mjs';

const BLOCK = 0.5;
const mt = (xm, zm) => ({ x: Math.floor(xm * 2), z: Math.floor(zm * 2) });

// D11: the stage numbers (STAGE, slotX, LEDGER, ledgerPoint) live in stageSpec.mjs.
import { STAGE, slotX, LEDGER, ledgerPoint, catenary } from './stageSpec.mjs';
export { STAGE, slotX, LEDGER, ledgerPoint };

// ------------------------------------------------------------------------------------------------ the islets
// Position in metres (x, y, z) of the island group, radius in blocks. Brief: (-30, -4) at y 4 and (29, -14) at y -3.
export const ISLETS = [
  { name: 'parasol', at: [-30, 4, -4], radius: 7, seed: 11, tree: 'none', fall: false },
  { name: 'crates', at: [29, -3, -14], radius: 5.6, seed: 29, tree: 'blossom', fall: true },
];

// Bunting: colours cycle teal, saffron, plum, cream.
const FLAGS = ['awning_teal', 'awning_saffron', 'awning_plum', 'cream'];

// ------------------------------------------------------------------------------------------------ small helpers
// A thin cord as short axis-aligned boxes along a sagging curve. p0, p1 = [x, y, z] in blocks.
function cord(kit, p0, p1, sag, colour = 'rope', thick = 0.1) {
  const len = Math.hypot(p1[0] - p0[0], p1[2] - p0[2], p1[1] - p0[1]);
  const n = Math.max(6, Math.ceil(len / 0.7));
  for (let i = 0; i < n; i++) {
    const a = catenary(p0, p1, sag, i / n);
    const b = catenary(p0, p1, sag, (i + 1) / n);
    kit.detail(Math.min(a[0], b[0]) - thick, Math.min(a[1], b[1]) - thick, Math.min(a[2], b[2]) - thick, Math.max(a[0], b[0]) + thick, Math.max(a[1], b[1]) + thick, Math.max(a[2], b[2]) + thick, colour);
  }
}

// A line of pennants: `count` stepped triangles hanging from the cord, colours cycling.
function bunting(kit, p0, p1, { sag = 1.1, count = 22, phase = 0 } = {}) {
  cord(kit, p0, p1, sag);
  const alongX = Math.abs(p1[0] - p0[0]) >= Math.abs(p1[2] - p0[2]);
  const len = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
  const w = Math.min(0.9, (len / count) * 0.78);
  for (let k = 0; k < count; k++) {
    const [x, y, z] = catenary(p0, p1, sag, (k + 0.5) / count);
    const c = FLAGS[(k + phase) % 4];
    const t = 0.1;
    const rows = [[w, 0.3], [w * 0.66, 0.3], [w * 0.33, 0.3]];
    let top = y - 0.1;
    for (const [rw, rh] of rows) {
      if (alongX) kit.detail(x - rw / 2, top - rh, z - t, x + rw / 2, top, z + t, c);
      else kit.detail(x - t, top - rh, z - rw / 2, x + t, top, z + rw / 2, c);
      top -= rh;
    }
  }
  kit.count('bunting flags', count);
}

// A small iron eye on a wall or post where a line is tied.
function eye(kit, x, y, z) {
  kit.detail(x - 0.18, y - 0.18, z - 0.18, x + 0.18, y + 0.18, z + 0.18, 'iron');
}

// ------------------------------------------------------------------------------------------------ the clutter list
// [maker, x, z, opts, zone, reach]: (x, z) is the block the prop would like to be centred on; the placer slides it up to
// `reach` blocks (default 6) to the nearest spot where it fits with a free block all round, never leaving `zone`
// [x0, z0, x1, z1] (blocks). The first word picks the maker:
//   m:  marketProps (kit, at, opts)      h:  Home Farm props.js (kit, x, z, opts)      k:  plazaKit
const COURT_W = [-23, -12, -6, 1]; // the paved court north of the stalls, west of the grand axis
const COURT_E = [4, -12, 23, 1];
const INN_YARD = [-24, -10, -9, 1];
const BAKERY_LANE = [-27, 5, -21, 22];
const WEIGH_LANE = [20, 5, 24, 22];
const SOUTH_BANK = [-18, 32, 22, 37];
export const CLUTTER = [
  // ---- the court north of the stalls: three planters, stalls' overflow, yard clutter
  ['k:treePlanter', -9, -5, { blossom: false }, COURT_W, 3],
  ['k:treePlanter', 10, -5, { blossom: true }, COURT_E, 3],
  ['k:treePlanter', 19, -9, { blossom: false }, COURT_E, 3],
  ['m:melonPyramid', -15, -2, {}, COURT_W, 6],
  ['m:sackPile', -12, -8, {}, COURT_W, 6],
  ['m:cheeseStand', -17, -9, {}, COURT_W, 7],
  ['m:fruitCrates', -8, 0, { fruit: 'ramp_red' }, COURT_W, 5],
  ['m:signboard', -6, -10, {}, COURT_W, 4],
  ['h:barrel', -21, -10, {}, COURT_W, 3],
  ['h:barrel', -22, -8, {}, COURT_W, 3],
  ['h:crate', -7, -2, {}, COURT_W, 4],
  ['m:stringLightPole', -14, -11, {}, COURT_W, 3],
  ['m:flowerCart', 15, -4, {}, COURT_E, 6],
  ['m:spiceTable', 7, -9, {}, COURT_E, 5],
  ['m:breadRack', 15, -10, {}, COURT_E, 5],
  ['m:weighingTable', 20, -3, {}, COURT_E, 5],
  ['m:sackPile', 6, -2, {}, COURT_E, 4],
  ['m:fruitCrates', 12, 0, { fruit: 'melon' }, COURT_E, 5],
  ['m:signboard', 21, -6, {}, COURT_E, 4],
  ['m:stringLightPole', 12, -11, {}, COURT_E, 3],
  ['h:barrel', 5, -10, {}, COURT_E, 3],
  ['h:crate', 20, 0, {}, COURT_E, 3],
  ['h:crate', 22, -2, {}, COURT_E, 3],
  // ---- by the inn: four outdoor tables, a woodpile and a barrel
  ['m:outdoorTable', -22, -6, {}, INN_YARD, 6],
  ['m:outdoorTable', -22, -1, {}, INN_YARD, 6],
  ['m:outdoorTable', -12, -6, {}, INN_YARD, 6],
  ['m:outdoorTable', -12, -1, {}, INN_YARD, 6],
  // (the lone barrel at -23,3 was removed: nothing else stands near it, so it read as litter)
  // ---- bakery and the west lane
  ['m:signboard', -23, 12, {}, BAKERY_LANE, 4],
  ['h:crate', -23, 9, {}, BAKERY_LANE, 4],
  ['h:crate', -23, 18, {}, BAKERY_LANE, 4],
  // (the lone barrel at -23,21 was removed for the same reason)
  // ---- weigh house and the east lane
  ['m:fruitCrates', 21, 12, { fruit: 'ramp_green' }, WEIGH_LANE, 5],
  ['h:barrel', 21, 21, {}, WEIGH_LANE, 4],
  ['m:signboard', 21, 17, {}, WEIGH_LANE, 4],
  // ---- south bank, along the canal
  ['m:sackPile', -2, 34, {}, SOUTH_BANK, 6],
  ['h:crate', 4, 34, {}, SOUTH_BANK, 4],
  ['h:barrel', 7, 35, {}, SOUTH_BANK, 4],
  ['h:pumpkin', 9, 34, {}, SOUTH_BANK, 3], // beside the crate and barrel at 4..7, 34
  ['m:signboard', -12, 34, {}, SOUTH_BANK, 4],
];

// Where the donkey and its cart stand, as a search: near (31, 7) blocks, inside the sand north of the weigh house.
export const DONKEY_ZONE = [26, 0, 40, 9];
// The donkey faces south; this is the footprint of donkey + cart in cells relative to the donkey's block.
const DONKEY_CELLS = [];
for (let z = -5; z <= 2; z++) for (let x = -2; x <= 1; x++) DONKEY_CELLS.push([x, z]);

// Where people and the cat and pigeons go, metres. `near` is a clutter maker: the person stands in front of the first one
// of that kind that was placed (dz metres south of its block, dx east). yaw 0 faces south (+z), PI faces north.
export const CAST_PLAN = {
  // at = wanted spot (m); the placer slides to the nearest free ground. yaw 0 faces south.
  shoppers: [
    { look: 'baker', at: [-10.4, 7.2], yaw: 1.2 }, // at the west end of the stalls, talking to the next shopper
    { look: 'farmer', at: [-10.9, 6.2], yaw: -1.8 },
    { look: 'scarf', at: [-6.6, -3.2], yaw: 3.0 },
    { look: 'child', at: [10.5, 5.0], yaw: -1.4 }, // at the east end of the stalls
    { look: 'elder', at: [11.4, 5.5], yaw: -1.9 },
    { look: 'tote', at: [7.6, -3.2], yaw: 2.8 },
    { look: 'farmer', at: [-12.4, 12.8], yaw: 0.4 }, // on the west lane of the plaza edge
  ],
  cat: { yaw: 0.15 },
  plazaPigeons: [[-5.5, 12.6, 0.6], [-10.3, 13.2, 2.4]],
};

// ------------------------------------------------------------------------------------------------ the build
export function buildTown() {
  // Anchors per building: each script writes its own anchors into one shared table and later scripts overwrite names
  // they share (perch1..3, chimney, door), so the table is read back after every call.
  const named = {};
  const track = (name, fn) => (kit, at, opts) => {
    const before = { ...kit.anchors };
    const out = fn(kit, at, opts);
    const mine = {};
    for (const [k, v] of Object.entries(kit.anchors)) if (before[k] !== v) mine[k] = v.slice();
    named[name] = { ...(named[name] || {}), ...mine };
    return out;
  };
  const parts = {
    clockTower: track('clockTower', clockTower),
    guildhall: track('guildhall', guildhall),
    rowHouses: track('rowHouses', rowHouses),
    bakery: track('bakery', bakery),
    weighHouse: track('weighHouse', weighHouse),
    inn: track('inn', inn),
    stalls: track('stalls', stalls),
    kit: {
      lampPost: plazaKit.lampPost,
      treePlanter: track('treePlanter', plazaKit.treePlanter),
      fountain: track('fountain', plazaKit.fountain),
      archBridge: plazaKit.archBridge,
      binSilo: track('binSilo', plazaKit.binSilo),
      ledgerPost: track('ledgerPost', plazaKit.ledgerPost),
    },
    props: { berryBed: marketProps.berryBed, flowerStrip: marketProps.flowerStrip, rimCrane: track('rimCrane', marketProps.rimCrane) },
  };
  const island = buildIsland(parts);
  const { world, kit, land } = island;

  // ---- what is already standing, for the clutter placement ------------------------------------------------
  const key = (x, z) => (x + 2048) * 4096 + (z + 2048);
  const unkey = (k) => [Math.floor(k / 4096) - 2048, (k % 4096) - 2048];
  const occ = new Set();
  const markRect = (x0, z0, x1, z1) => {
    for (let z = Math.floor(z0); z < Math.ceil(z1); z++) for (let x = Math.floor(x0); x < Math.ceil(x1); x++) occ.add(key(x, z));
  };
  for (let z = world.oz; z < world.oz + world.nz; z++) {
    for (let x = world.ox; x < world.ox + world.nx; x++) {
      for (let y = 0; y < 4; y++) {
        if (world.get(x, y, z) !== 0) {
          occ.add(key(x, z));
          break;
        }
      }
    }
  }
  for (const d of kit.details) if (d[4] > 0.15 && d[1] < 3.5) markRect(d[0], d[2], d[3], d[5]);
  for (const b of kit.bits) if (b.y < 3.5 && b.y + b.sy > 1.2) markRect(b.x - b.sx / 2, b.z - b.sz / 2, b.x + b.sx / 2, b.z + b.sz / 2);
  // The stage: stalls, price stacks, crate grid (x -9..9 m, z 2..12 m) plus a clear metre round it.
  const reserved = (x, z) => x >= -20 && x <= 19 && z >= 2 && z <= 25;
  const blockedGround = (x, z) => !land.isLand(x, z) || land.topName(x, z) === 'water';

  // A maker's footprint (cells relative to its block), learnt once by running it in a scratch world.
  const report = { placed: [], skipped: [] };
  const rel = new Map();
  function footprint(spec, fn, opts) {
    const id = `${spec}${JSON.stringify(opts || {})}`;
    if (rel.has(id)) return rel.get(id);
    const sw = new VoxelWorld([-24, -4, -24], [24, 40, 24]);
    const sk = createKit(sw, 1);
    fn(sk, { x: 0, z: 0 }, opts);
    const cells = new Set();
    for (let z = sw.oz; z < sw.oz + sw.nz; z++) {
      for (let x = sw.ox; x < sw.ox + sw.nx; x++) {
        for (let y = 0; y < 4; y++) {
          if (sw.get(x, y, z) !== 0) {
            cells.add(key(x, z));
            break;
          }
        }
      }
    }
    for (const d of sk.details) if (d[4] > 0.15 && d[1] < 3.5) for (let z = Math.floor(d[2]); z < Math.ceil(d[5]); z++) for (let x = Math.floor(d[0]); x < Math.ceil(d[3]); x++) cells.add(key(x, z));
    for (const b of sk.bits) if (b.y < 3.5 && b.y + b.sy > 1.2) for (let z = Math.floor(b.z - b.sz / 2); z < Math.ceil(b.z + b.sz / 2); z++) for (let x = Math.floor(b.x - b.sx / 2); x < Math.ceil(b.x + b.sx / 2); x++) cells.add(key(x, z));
    const list = [...cells].map(unkey);
    rel.set(id, list);
    return list;
  }
  const makers = (spec) => {
    const [group, name] = spec.split(':');
    if (group === 'm') return marketProps[name];
    if (group === 'k') return plazaKit[name];
    if (group === 'h') return (k, at, o) => hp[name](k, at.x, at.z, o);
    throw new Error(`clutter maker ${spec}`);
  };
  // Why a footprint cannot stand at (x, z), or null when it can (one free block all round it).
  function blocker(list, x, z, m = 1) {
    for (const [dx, dz] of list) {
      for (let ez = -m; ez <= m; ez++) {
        for (let ex = -m; ex <= m; ex++) {
          const px = x + dx + ex;
          const pz = z + dz + ez;
          if (blockedGround(px, pz)) return `off land or water at ${px},${pz}`;
          if (occ.has(key(px, pz))) return `touches something at ${px},${pz}`;
          if (reserved(px, pz)) return `inside the stage area at ${px},${pz}`;
        }
      }
    }
    return null;
  }
  // Puts a prop as near to (x, z) as it fits, searching outward up to `reach` blocks (inside `zone` when one is given).
  function place(spec, x, z, opts = {}, zone = null, reach = 6) {
    const fn = makers(spec);
    const list = footprint(spec, fn, opts);
    let best = null;
    for (let r = 0; r <= reach && !best; r++) {
      for (let dz = -r; dz <= r && !best; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const px = x + dx;
          const pz = z + dz;
          if (zone && (px < zone[0] || px > zone[2] || pz < zone[1] || pz > zone[3])) continue;
          if (!blocker(list, px, pz, spec.startsWith('h:') ? 0 : 1)) {
            best = [px, pz];
            break;
          }
        }
      }
    }
    if (!best) {
      report.skipped.push({ spec, x, z, why: blocker(list, x, z) });
      return false;
    }
    fn(kit, { x: best[0], z: best[1] }, opts);
    for (const [dx, dz] of list) occ.add(key(best[0] + dx, best[1] + dz));
    report.placed.push({ spec, x: best[0], z: best[1], asked: [x, z] });
    return true;
  }

  // ---- the donkey's spot first, then its hay trough and bales beside it -------------------------------------
  let donkeyBlock = null;
  for (let r = 0; r <= 14 && !donkeyBlock; r++) {
    for (let dz = -r; dz <= r && !donkeyBlock; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const px = 31 + dx;
        const pz = 7 + dz;
        if (px < DONKEY_ZONE[0] || px > DONKEY_ZONE[2] || pz < DONKEY_ZONE[1] || pz > DONKEY_ZONE[3]) continue;
        if (!blocker(DONKEY_CELLS, px, pz)) {
          donkeyBlock = [px, pz];
          break;
        }
      }
    }
  }
  if (donkeyBlock) {
    for (const [dx, dz] of DONKEY_CELLS) occ.add(key(donkeyBlock[0] + dx, donkeyBlock[1] + dz));
    const [dxb, dzb] = donkeyBlock;
    place('m:hayTrough', dxb + 6, dzb + 2, {}, [dxb + 2, dzb - 2, dxb + 12, dzb + 6], 6);
    place('h:hayBale', dxb + 5, dzb - 3, {}, [dxb + 2, dzb - 6, dxb + 12, dzb + 6], 5);
    place('h:hayBale', dxb + 8, dzb - 3, {}, [dxb + 2, dzb - 6, dxb + 12, dzb + 6], 5);
  } else {
    report.skipped.push({ spec: 'donkey', why: 'no free spot near the weigh house' });
  }

  // ---- clutter (so the bunting can hang above it) ---------------------------------------------------
  for (const [spec, x, z, opts, zone, reach] of CLUTTER) place(spec, x, z, opts, zone, reach);

  // ---- people: each stands in front of a stall-like prop ----------------------------------------------------------
  const free1 = (xm, zm, hw = 0.5) => {
    for (const ex of [-hw, hw]) {
      for (const ez of [-0.4, 0.4]) {
        const bx = Math.floor((xm + ex) * 2);
        const bz = Math.floor((zm + ez) * 2);
        if (blockedGround(bx, bz) || occ.has(key(bx, bz))) return false;
      }
    }
    return true;
  };
  const standing = [];
  for (const sp of CAST_PLAN.shoppers) {
    let spot = null;
    for (let r = 0; r <= 10 && !spot; r++) {
      for (let k = 0; k < 8 && !spot; k++) {
        const ang = (k / 8) * Math.PI * 2;
        const xm = sp.at[0] + Math.cos(ang) * r * 0.25;
        const zm = sp.at[1] + Math.sin(ang) * r * 0.25;
        if (free1(xm, zm, sp.look === 'child' ? 0.3 : 0.4) && standing.every((q) => Math.hypot(q[0] - xm, q[1] - zm) > (r === 0 ? 0.7 : 0.8))) spot = [xm, zm];
      }
    }
    if (!spot) {
      report.skipped.push({ spec: `shopper ${sp.look}`, why: `no free ground near ${sp.at}` });
      continue;
    }
    standing.push(spot);
    sp.placed = { x: spot[0], z: spot[1] };
  }

  // ---- pigeons on the plaza: nearest bare flagstone to the wanted spot ------------------------------------------
  const plazaPigeons = [];
  for (const [wx, wz, yaw] of CAST_PLAN.plazaPigeons) {
    let hit = null;
    for (let r = 0; r <= 12 && !hit; r++) {
      for (let k = 0; k < 8 && !hit; k++) {
        const xm = wx + Math.cos((k / 8) * 6.2832) * r * 0.2;
        const zm = wz + Math.sin((k / 8) * 6.2832) * r * 0.2;
        if (free1(xm, zm, 0.12)) hit = { x: xm, z: zm, yaw };
      }
    }
    if (hit) plazaPigeons.push(hit);
    else report.skipped.push({ spec: 'plaza pigeon', why: `no bare ground near ${wx}, ${wz}` });
  }

  // Keep the fill off the people and pigeons already standing (the fill used to land a pumpkin patch under a shopper).
  for (const [sx, sz] of standing) markRect(sx * 2 - 1.2, sz * 2 - 1.2, sx * 2 + 1.2, sz * 2 + 1.2);
  for (const q of plazaPigeons) markRect(q.x * 2 - 0.6, q.z * 2 - 0.6, q.x * 2 + 0.6, q.z * 2 + 0.6);

  // ---- fill: small clutter on any free paved or sandy ground outside the stage area, until the town has ~42 props ----
  const FILL = ['h:barrel', 'h:crate', 'm:sackPile', 'h:barrel', 'm:fruitCrates', 'h:crate', 'm:signboard', 'h:pumpkin'];
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let tries = 0; tries < 600 && report.placed.length < 42 + 3; tries++) {
    const x = Math.floor(-27 + rnd() * 54);
    const z = Math.floor(-13 + rnd() * 50);
    if (reserved(x, z) && !(z > 25)) continue;
    if (land.topName(x, z) === 'grass') continue; // lone cubes on the grass margins read as litter; the fill is for paved and sandy ground
    const spec = FILL[tries % FILL.length];
    const o = spec === 'm:fruitCrates' ? { fruit: ['ramp_red', 'melon', 'ramp_green'][tries % 3] } : {};
    place(spec, x, z, o, null, 0);
  }

  // ---- bunting (4 lines of 22) and the Price Ledger cord ----------------------------------------------------
  const tower = named.clockTower || {};
  const lamp = (i) => {
    const a = kit.anchors[`lampPost${i}`];
    return [a[0] + 0.5, 4.6, a[2] + 0.5];
  };
  const towerAt = kit.anchors.clockTower; // block the tower is centred on
  const faceZ = towerAt[2] + 5; // south face of the tower
  const lines = [
    // lamp post NW of the plaza to the tower's south-west corner
    { a: lamp(2), b: [towerAt[0] - 5.3, 9.0, faceZ + 0.3], sag: 1.2, phase: 0 },
    // lamp post NE to the south-east corner
    { a: lamp(3), b: [towerAt[0] + 5.3, 9.0, faceZ + 0.3], sag: 1.2, phase: 2 },
    // across the canal in front of the plaza, between the two south lamps
    { a: lamp(4), b: lamp(5), sag: 1.3, phase: 1 },
    // from the guildhall to the row houses, over the street in front of the tower
    { a: [kit.anchors.guildhall[0] + 9.3, 9.0, kit.anchors.guildhall[2] + 6.4], b: [kit.anchors.rowHouses[0] - 9.3, 9.6, kit.anchors.rowHouses[2] + 5.4], sag: 1.5, phase: 3 },
  ];
  for (const l of lines) {
    bunting(kit, l.a, l.b, { sag: l.sag, count: 22, phase: l.phase });
    eye(kit, ...l.a);
    eye(kit, ...l.b);
  }
  // The ledger: a short iron stub on each post's hook arm lifts the cord clear of the awnings.
  for (const end of [LEDGER.a, LEDGER.b]) {
    kit.detail(end[0] - 0.08, 5.45, end[2] - 0.08, end[0] + 0.08, end[1], end[2] + 0.08, 'iron');
    eye(kit, end[0], end[1], end[2]);
  }
  cord(kit, LEDGER.a, LEDGER.b, LEDGER.sag, 'rope', 0.08);
  kit.count('price ledger cord');

  // ---- light, again, now everything is down ------------------------------------------------------------------
  bakeLight(world);

  // ---- the two islets (their own little worlds; the caller meshes them) ----------------------------------------
  const islets = ISLETS.map((spec) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: spec.tree, fall: spec.fall });
    const ik = built.kit;
    if (spec.name === 'parasol') {
      marketProps.parasolStall(ik, { x: 0, z: 1 });
      trees.roundTree(ik, -5, -3, { seed: 31 });
      trees.bush(ik, 5, 3, { seed: 32, flowers: 'flower_pink' });
      trees.bush(ik, -4, 4, { seed: 33 });
    } else {
      marketProps.fruitCrates(ik, { x: -2, z: 3 }, { fruit: 'ramp_red' });
      hp.barrel(ik, 2, 3);
      trees.bush(ik, 3, -2, { seed: 34, flowers: 'flower_yellow' });
    }
    bakeLight(built.world);
    return { ...spec, world: built.world, kit: ik, fallBox: built.fallBox };
  });

  // ---- the data the scene reads -----------------------------------------------------------------------------------
  const A = kit.anchors;
  const m = (p) => [p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK];
  const signs = Array.from({ length: STAGE.slots }, (_, i) => m(A[`sign${i}`]));
  const perches = {
    tower: ['perch1', 'perch2', 'perch3', 'perch4'].map((k) => (tower[k] ? m(tower[k]) : null)).filter(Boolean),
    gables: ['perch1', 'perch2', 'perch3'].map((k) => (named.rowHouses[k] ? m(named.rowHouses[k]) : null)).filter(Boolean),
  };
  const chimneys = [named.bakery.chimney, named.inn.chimney, named.guildhall.chimney, named.rowHouses.chimney1, named.rowHouses.chimney2].filter(Boolean).map(m);
  island.dress = {
    named,
    report,
    signs,
    perches,
    chimneys,
    roof3: m(A.roof3),
    clockCentre: m(A.clockCentre),
    bell: m(A.bell),
    spire: m(A.spire),
    islets,
    cast: {
      shoppers: CAST_PLAN.shoppers.filter((q) => q.placed).map((q) => ({ look: q.look, x: q.placed.x, z: q.placed.z, yaw: q.yaw })),
      donkey: donkeyBlock ? { x: (donkeyBlock[0] + 0.5) * BLOCK, z: (donkeyBlock[1] + 0.5) * BLOCK, yaw: 0 } : null,
      plazaPigeons,
    },
    lines: lines.map((l) => ({ a: l.a.slice(), b: l.b.slice() })),
    clutter: report.placed.length,
    // ASCII picture of what stands near the ground (for placing things by hand): # solid, o low, . free ground, ~ water, space = no land
    debugMap(x0, z0, x1, z1) {
      const rows = [];
      for (let z = z0; z <= z1; z++) {
        let r = String(z).padStart(4) + ' ';
        for (let x = x0; x <= x1; x++) r += !land.isLand(x, z) ? ' ' : land.topName(x, z) === 'water' ? '~' : reserved(x, z) ? 'S' : occ.has(key(x, z)) ? '#' : '.';
        rows.push(r);
      }
      return rows.join('\n');
    },
  };
  return island;
}

export { SITE, B, PALETTE, mt };
