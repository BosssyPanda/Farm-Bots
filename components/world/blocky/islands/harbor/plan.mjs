// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/plan.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// Harbor Warehouse (island 3), the ground plan: landmass, quay, channel, link, basin, paving, lanes, lamps, pines, clutter,
// hanging buoy lamps, two islets, and every building placed where the brief says (or the nearest checked spot).
// One block = 0.5 m. +z is SOUTH (toward the camera), +x is EAST, y = 0 is the first course above the ground; the
// grass / deck surface is the top of y = -1. The oval top has radii rx 46, rz 38 BLOCKS (= 46 x 38 m full width).
// Picture tool: previews/harbor/island-view.mjs (--rot, --night, --under, --top, --crop, --real, --parts, --islets);
// measuring script: previews/harbor/island-check.mjs. Neither is imported by this file.
//
// EXPORTS  buildIsland(parts = {}, opts = {}),  SITE (the plan data: footprints, basin, link, channel, nudges, islets, ...)
//
// buildIsland(parts, opts)  parts: functions (kit, at, opts) the plan never imports:
//   parts.crane, .warehouse, .harbourmaster, .netloft, .kiosk, .stageDock        building scripts (their `build`)
//   parts.containers = { stack, crate }      stack(kit, at, opts); crate(kit, at, { hue, stack, turn })
//   parts.props = { bollard, buoy, lobsterPot, anchorProp, ropeCoil, harborLamp, mooringPost, windPine, cloverStrip,
//                   buoyLamp, seaBarrel }   (kit, at, opts) as in props_harbor.js (at = footprint centre block;
//                   windPine opts { height, leanDir 'N'|'E'|'S'|'W', lean 0..3, seed }; buoyLamp opts { top } = tie-point y)
//   parts.homeProps = { barrel, crate, cart }   Home Farm props.js (kit, x, z, opts); default: the real ones, imported here
//   parts.meshWorld  meshWorld from blocky/voxels.js; without it mesh = null and the caller runs island.finish(meshWorld)
// opts.drawParts = true calls every building with { } so it draws its movable parts at rest (pictures only); the default
// passes { parts: false } so nothing is drawn twice. A missing building is a plain plaster box of the right footprint and
// height; a missing prop a simple stand-in of the same footprint (see STANDIN below).
//
// buildIsland RETURNS { world, kit, mesh, stage, fall, fallBox, ground, isLand, site, land, canal, islets, finish(meshWorld),
//   partAnchors, boatSlots, creatureSpots, clutter, buoyLamps, lampPosts, pines, report }
//   stage        { x0: -12, z0: 2, x1: 11, z1: 17, y: 0 } cells, inclusive (the stage is at (0, 10))
//   fall, fallBox  { x0: 8, x1: 12, z0, z1, axis: 'z' } blocks: the spill box at the lip of the dock channel (like Market's)
//   islets       [{ name, x, y, z, radius, kind: 'pine' | 'arch', world, kit, mesh, fallBox, anchors }]  x, y, z in blocks:
//                pine islet (-62, +6, -8) radius 6 (pine, lamp, bushes); arch islet (58, -6, -28) radius 4 (rock arch, pool, dinghy
//                placeholder 3 x 2 x 2). Each has its own world; finish(meshWorld) meshes them too (it.mesh).
//   partAnchors  { crane: { swingPivot, jibTip, ... }, warehouse: { door0, ... }, stage: { ... }, ... } every anchor a building or
//                prop set, ABSOLUTE blocks, raw names. kit.anchors holds them as `${building}_${name}` (so lantern0 of five
//                buildings never collide); the raw names are removed from kit.anchors again.
//   boatSlots    { queue: [4 x {n, x, z}], idle: [3 x {n, x, z}], entrance, exit }  absolute blocks (y 0 = water surface)
//   creatureSpots { gullPosts[7], crabSpots[5], sealSpots[3], dockCat }  absolute blocks [x, y, z]
//   clutter      [{ kind, x, z, rot, hue?, stack? }]  (x, z = footprint centre block)
//   report       { nudges, exceptions, counts, checks }  see below
//
// ANCHORS in kit.anchors (ABSOLUTE blocks [x, y, z]). A building's anchor is its `at` point (at.x, 0, at.z) as at Market; small
// things sit on the cell centre (+0.5):
//   crane (-20,0,-10)  warehouse (12,0,-22)  harbourmaster (-34,0,9)  containers (-33,0,-7)  netloft (32,0,-15)  kiosk (18,0,12)
//   stage (0,0,10)  bossy (-11.5,0,4.5)  basin (32,0,0)  clover (-18,0,26)  pine0..5 (cell centres)
//   lampPost0..5  cell centres (-27.5,0,22.5) (-13.5,0,22.5) (0.5,0,22.5) (14.5,0,22.5) (28.5,0,22.5) and the sixth (-27.5,0,3.5)
//   gullPost0..6  top of each mooring post (y 4, from the part's own 'perch' anchor)   crabSpot0..4  on the pier-wall top (y 1)
//   dockCatSpot   kiosk catPerch (16, 6.35, 14) with the real kiosk; (16, 10, 14) with the placeholder
//   boatSlot1..4  the stage queue, front (1, south) to back (4):  (10,0,16.5) (10,0,13.5) (10,0,10.5) (10,0,7.5)
//   boatSlot5..7  idle boats in the basin (27,0,-5) (38,0,-3.5) (38,0,5)    sealSpot0..2  (28,0,-1) (33,0,2.5) (34,0,-3)
//   boatEntrance (10,0,3)   boatExit (10,0,19)
//   fall  the lip of the dock channel spill (10, 0, 37)    fallBase  (10, -52, 37)  (mist base, 26 m = 52 blocks below)
//   buoyLamp0..7  centres of the eight hanging buoy lamps (a rope from the underside, 2 x 2 glowing ball 9 blocks below the tie point)
//
// LAYOUT (blocks; footprint cells inclusive; every corner (x/46)^2 + (z/38)^2 <= 0.88 unless listed under exceptions)
//   stage (0,10)  x -12..11, z 2..17 | dock channel x 8..11, z 2..17 stage / z 18..rim (37) here, kerbs x 7 and 12, spills off the rim
//   link  water x 12..21, z 2..5 | basin outer x 21..42, z -9..8 (water x 22..41, z -8..7, pier_stone bed, kerb ring 1 high)
//   crane (-20,-10) 8x8 | warehouse (12,-22) 28x14 | harbourmaster (-34,9) 12x10 | container stack (-33,-7) 15x12
//   net loft (32,-15) 10x8 | kiosk (18,12) 6x6 | pines, clover strip (16 x 4) at (-18,26)
//   lanes (paved 'path', 4 wide to the big doors): warehouse front z -15..-12, trunk x 8..11 to the stage, loft lane z -11..-10,
//   crane lane x -22..-19, container yard z -1..2, harbourmaster lane z 7..10, kiosk bank x 13..14; the south apron z 18..23 and the
//   quay (outer 5 cells of the pier arc) in brick-bond pier_stone / flagstone; cobble border round the stage; clover lawn z 24..27.
//
// NUDGES  (brief block centre -> used; reasons) -- also in report.nudges
//   warehouse (18,-22) -> (12,-22)    the net loft needs x >= 27 (the basin took the loft's lot); warehouse x1 25
//   harbourmaster (-34,10) -> (-34,9)    corner (-40,14) was 0.89
//   container stack (-38,-18) -> (-33,-7)    corners (-45,-24) outside; clear of the crane by one block
//   net loft (38,-6) -> (32,-15)    moved NORTH, not toward the centre: the basin occupies its lot
//   basin (32,8) -> (32,0)    9 blocks north: the corner (42,16) lay outside the oval
//   lamp post 5 (-28,-2) -> (-28,3)    the container stack stands there
//   clover strip (-24,26) -> (-18,26)    corner (-32,27) was 0.99
//   pines (brief block -> used): (-44,0) -> (-35,-17) | (-46,24) -> (-25,16) | (44,24) -> (35,16) | (42,-28) -> (29,-23) |
//         (0,-32) -> (0,-33) | (-8,-34) -> (-8,-33)   (trunk 3 x 3 corners <= 0.84, crown 7 x 7 corners <= 1.0, clear of every lot)
// EXCEPTION  basin worst corner 0.890 > 0.88: the kiosk (fixed, x 15..20) forbids moving the basin west, and z can move north only
//   9 blocks before the net loft's lot is lost. The keep rectangle guarantees land; the east rim beyond it is 2..3 blocks wide.
//
// CLUTTER (seed 20261213): 50 items: 10 barrels (5 Home Farm, 5 sea barrels), 14 crates (random hues, 40% two high), 4 rope coils, 2 anchors,
//   8 bollards (pier edge, one per ~8 blocks), 6 buoys, 5 lobster pots, 1 handcart (the brief's list adds up to 50, not 45).
//   Also 7 mooring posts (gull perches), 6 lamp posts, 6 pines, 8 buoy lamps, 14 rim boulders, 380 wind-bent tufts.
// UNDERSIDE: buildLandmass, 3 lobes, 5 crystal clusters, spikes; the SE pier arc has a pier_stone fascia in three bands (flagstone,
//   pier_stone, cobble) for 4 courses; eight buoy lamps hang from ropes. No baked fog.

import { B, bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, paveBorder, carveCanal, buildIslet } from '../../land.mjs';
import { mulberry32, hash2, hash3 } from '../../shared/util.mjs';
import * as hprops from '../../buildings/props.mjs';
import * as trees from '../../buildings/trees.mjs';

// ------------------------------------------------------------------------------------------------ the site plan
const key = (x, z) => x * 4096 + z;
const OVAL = (x, z) => (x / 46) ** 2 + (z / 38) ** 2;
const fp = (at, w, d) => ({ x0: at[0] - Math.floor(w / 2), x1: at[0] + w - 1 - Math.floor(w / 2), z0: at[1] - Math.floor(d / 2), z1: at[1] + d - 1 - Math.floor(d / 2) });
const worstCorner = (r) => Math.max(OVAL(r.x0, r.z0), OVAL(r.x1, r.z0), OVAL(r.x0, r.z1), OVAL(r.x1, r.z1));
const overlap = (a, b, gap = 0) => a.x0 - gap <= b.x1 && a.x1 + gap >= b.x0 && a.z0 - gap <= b.z1 && a.z1 + gap >= b.z0;

// [brief block centre (metres x 2), used block centre, footprint [w, d, height]]
const BUILDINGS = {
  crane: { brief: [-20, -10], at: [-20, -10], size: [8, 8, 26] },
  warehouse: { brief: [18, -22], at: [12, -22], size: [28, 14, 14] },
  harbourmaster: { brief: [-34, 10], at: [-34, 9], size: [12, 10, 12] },
  containers: { brief: [-38, -18], at: [-33, -7], size: [15, 12, 12] },
  netloft: { brief: [38, -6], at: [32, -15], size: [10, 8, 10] },
  kiosk: { brief: [18, 12], at: [18, 12], size: [6, 6, 10] },
};
const FP = {};
for (const [n, b] of Object.entries(BUILDINGS)) FP[n] = fp(b.at, b.size[0], b.size[1]);

export const SITE = {
  oval: { rx: 46, rz: 38, depth: 44 },
  stage: { x0: -12, z0: 2, x1: 11, z1: 17 }, // cells; at = (0, 10)
  stageAt: [0, 10],
  channel: { x0: 8, x1: 11, z0: 2 }, // water cells; the stage draws z 2..17, this file carves z 18 .. rim
  link: { x0: 12, x1: 21, z0: 2, z1: 5 }, // water, joins the channel to the basin
  basin: { x0: 21, x1: 42, z0: -9, z1: 8 }, // outer cells (kerb ring included); water x 22..41, z -8..7
  buildings: BUILDINGS,
  footprints: FP,
  lamps: [[-28, 22], [-14, 22], [0, 22], [14, 22], [28, 22], [-28, 3]],
  queueSlots: [{ n: 1, x: 5, z: 8.25 }, { n: 2, x: 5, z: 6.75 }, { n: 3, x: 5, z: 5.25 }, { n: 4, x: 5, z: 3.75 }], // metres
  pines: [[-44, 0, 'W', 14], [-46, 24, 'W', 12], [44, 24, 'E', 13], [42, -28, 'E', 11], [0, -32, 'E', 16], [-8, -34, 'E', 15]],
  clover: { brief: [-24, 26], at: [-18, 26], size: [16, 4] },
  islets: [
    { name: 'pine', x: -62, y: 6, z: -8, radius: 6, seed: 31, kind: 'pine' },
    { name: 'arch', x: 58, y: -6, z: -28, radius: 4, seed: 47, kind: 'arch' },
  ],
  seed: 20261213,
  nudges: [
    ['warehouse', [18, -22], [12, -22], 'netloft needs x >= 27; warehouse x1 25'],
    ['harbourmaster', [-34, 10], [-34, 9], 'corner (-40, 14) was 0.89'],
    ['containers', [-38, -18], [-33, -7], 'corners (-45, -24) out; (-40,-13) 0.873; clear of the crane by one block'],
    ['netloft', [38, -6], [32, -15], 'basin took its place; the loft moved NORTH, not toward the centre (nothing else fits)'],
    ['basin', [32, 8], [32, 0], 'z 9 blocks north: the south-east corner (42, 16) lay outside the oval'],
    ['lampPost5', [-28, -2], [-28, 3], 'the container stack now stands there'],
    ['clover', [-24, 26], [-18, 26], 'corner (-32, 27) was 0.99; lamp row at z 22 kept clear'],
  ],
};

// ------------------------------------------------------------------------------------------------ small helpers
// Details longer than 1.2 blocks are cut into pieces so the picture tool does not paint them under their neighbours.
function splitKit(raw) {
  const kit = Object.create(raw);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const ex = Math.abs(x1 - x0);
    const ey = Math.abs(y1 - y0);
    const ez = Math.abs(z1 - z0);
    const m = Math.max(ex, ey, ez);
    if (m <= 1.2) return raw.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = m === ex ? 0 : m === ey ? 1 : 2;
    const n = Math.ceil(m - 1e-9);
    for (let i = 0; i < n; i++) {
      const a = lo.slice();
      const b = hi.slice();
      a[axis] = lo[axis] + (m * i) / n;
      b[axis] = lo[axis] + (m * (i + 1)) / n;
      raw.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
    }
  };
  return kit;
}

// ------------------------------------------------------------------------------------------------ stand-ins for missing props
// Same footprints as props_harbor.js: bollard 2x2x3, buoy 2x2, lobster pot 3x2, anchor 5x3, rope coil 3x3, lamp 1x1x7,
// mooring post 2x2x4, sea barrel 2x2, wind pine up to 7x7, clover 16x4. at = footprint centre block.
const STANDIN = {
  bollard(k, at) {
    const x = at.x - 1;
    const z = at.z - 1;
    k.detail(x, 0, z, x + 2, 0.3, z + 2, 'iron');
    k.detail(x + 0.4, 0.3, z + 0.4, x + 1.6, 1.7, z + 1.6, 'iron');
    k.detail(x + 0.3, 1.7, z + 0.3, x + 1.7, 1.9, z + 1.7, 'metal');
  },
  buoy(k, at) {
    const x = at.x - 1;
    const z = at.z - 1;
    k.detail(x + 0.2, 0, z + 0.2, x + 1.8, 0.5, z + 1.8, 'white');
    k.detail(x + 0.1, 0.5, z + 0.1, x + 1.9, 1.3, z + 1.9, 'ramp_red');
    k.detail(x + 0.3, 1.3, z + 0.3, x + 1.7, 1.9, z + 1.7, 'white');
    k.detail(x + 0.85, 1.9, z + 0.85, x + 1.15, 2.5, z + 1.15, 'iron');
  },
  lobsterPot(k, at) {
    const x = at.x - 1;
    const z = at.z - 1;
    k.detail(x, 0, z, x + 3, 0.3, z + 2, 'plank_dark');
    k.detail(x + 0.1, 0.3, z + 0.1, x + 2.9, 1.3, z + 1.9, 'rope');
    k.detail(x + 0.5, 1.3, z + 0.4, x + 2.5, 1.7, z + 1.6, 'rope');
    for (const sx of [0.25, 1.4, 2.55]) k.detail(x + sx - 0.1, 0.3, z + 0.05, x + sx + 0.1, 1.5, z + 1.95, 'plank_dark');
  },
  anchorProp(k, at) {
    const x = at.x - 2;
    const z = at.z - 1;
    k.detail(x, 0, z + 1.2, x + 4, 0.4, z + 1.8, 'iron');
    k.detail(x + 3.4, 0, z, x + 4, 0.4, z + 3, 'iron');
    k.detail(x + 0.1, 0.4, z + 0.8, x + 0.5, 0.8, z + 2.2, 'iron');
    k.detail(x + 4, 0, z + 0.2, x + 4.8, 0.5, z + 0.9, 'iron');
    k.detail(x + 4, 0, z + 2.1, x + 4.8, 0.5, z + 2.8, 'iron');
  },
  ropeCoil(k, at) {
    const x = at.x - 1.5;
    const z = at.z - 1.5;
    for (const [i, h] of [[0, 0.25], [1, 0.5]]) {
      k.detail(x + i * 0.4, 0, z + i * 0.4, x + 3 - i * 0.4, h, z + 0.35 + i * 0.4, 'rope');
      k.detail(x + i * 0.4, 0, z + 2.65 - i * 0.4, x + 3 - i * 0.4, h, z + 3 - i * 0.4, 'rope');
      k.detail(x + i * 0.4, 0, z + 0.35 + i * 0.4, x + 0.35 + i * 0.4, h, z + 2.65 - i * 0.4, 'rope');
      k.detail(x + 2.65 - i * 0.4, 0, z + 0.35 + i * 0.4, x + 3 - i * 0.4, h, z + 2.65 - i * 0.4, 'rope');
    }
  },
  harborLamp(k, at) {
    k.set(at.x, 0, at.z, 'pier_stone');
    k.detail(at.x + 0.35, 1, at.z + 0.35, at.x + 0.65, 5, at.z + 0.65, 'iron');
    k.lantern(at.x + 0.5, 5.5, at.z + 0.5);
    k.detail(at.x + 0.3, 6.15, at.z + 0.3, at.x + 0.7, 7, at.z + 0.7, 'iron');
  },
  mooringPost(k, at) {
    const x = at.x - 1;
    const z = at.z - 1;
    k.detail(x + 0.1, 0, z + 0.1, x + 1.9, 0.5, z + 1.9, 'wet_plank');
    k.detail(x + 0.3, 0.5, z + 0.3, x + 1.7, 3.5, z + 1.7, 'log');
    k.detail(x + 0.2, 2, z + 0.2, x + 1.8, 2.6, z + 1.8, 'rope');
    k.detail(x + 0.2, 3.5, z + 0.2, x + 1.8, 4, z + 1.8, 'iron');
  },
  seaBarrel(k, at) {
    hprops.barrel(k, at.x, at.z);
  },
  windPine(k, at, o = {}) {
    const H = Math.max(10, Math.min(16, Math.round(o.height ?? 13)));
    const dirs = { S: [0, 1], E: [1, 0], W: [-1, 0], N: [0, -1] };
    const [dx, dz] = dirs[o.leanDir] || dirs.E;
    const lean = Math.max(0, Math.min(3, o.lean ?? 2));
    const off = (y) => Math.round(lean * (y / H) ** 1.6);
    for (let y = 0; y < H; y++) {
      const ox = dx * off(y);
      const oz = dz * off(y);
      k.set(at.x + ox, y, at.z + oz, 'log');
      if (y < 3) { k.set(at.x - 1 + ox, y, at.z + oz, 'log'); k.set(at.x + ox, y, at.z - 1 + oz, 'log'); }
    }
    const cx = at.x + 0.5 + dx * (off(H) + 0.6);
    const cz = at.z + 0.5 + dz * (off(H) + 0.6);
    const base = Math.floor(H * 0.34);
    for (let y = base, i = 0; y < H + 2; y += 2, i++) {
      const r = Math.max(1.0, 3.6 * (1 - (y - base) / (H + 2 - base)) + 0.8);
      k.blob(cx - dx * 0.15 * (H - y) * 0.2, y + 1, cz - dz * 0.15 * (H - y) * 0.2, r, i % 2 ? 'leaf_dark' : 'hedge', { ry: 1.25, add: true });
    }
    k.blob(cx, H + 1.6, cz, 1.0, 'leaf_light', { ry: 1.3, add: true });
  },
  cloverStrip(k, at) {
    const x0 = at.x - 8;
    const z0 = at.z - 2;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) {
      const h = hash3(i, j, 5);
      k.bit(x0 + i + 0.5, 0, z0 + j + 0.5, 0.7, h < 0.5 ? 0.18 : 0.3, 0.7, h < 0.6 ? 'leaf_light' : 'leaf', 0.6);
      if (h < 0.3) k.bit(x0 + i + 0.5, 0.35, z0 + j + 0.5, 0.3, 0.3, 0.3, 'flower_cream', 1.4);
    }
  },
  buoyLamp(k, at, o = {}) {
    const top = o.top ?? 0;
    const x = at.x - 1;
    const z = at.z - 1;
    k.detail(x + 0.9, top - 8, z + 0.9, x + 1.1, top, z + 1.1, 'rope');
    k.detail(x, top - 10, z, x + 2, top - 8, z + 2, 'egg_yolk', { emissive: 1 });
    k.detail(x + 0.5, top - 8, z + 0.5, x + 1.5, top - 7.6, z + 1.5, 'crane_orange');
  },
};

// ------------------------------------------------------------------------------------------------ the island
export function buildIsland(parts = {}, opts = {}) {
  const { rx, rz, depth } = SITE.oval;
  const seed = SITE.seed;
  const rnd = mulberry32(seed);
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 62, seed });
  const K = splitKit(kit);
  const stage = { ...SITE.stage, y: 0 };
  const report = { nudges: SITE.nudges.map((n) => ({ thing: n[0], from: n[1], to: n[2], why: n[3] })), exceptions: [], counts: {}, checks: {} };
  const props = parts.props || {};
  const containers = parts.containers || {};
  const home = { barrel: hprops.barrel, crate: hprops.crate, cart: hprops.cart, ...(parts.homeProps || {}) };
  const partOpts = opts.drawParts ? {} : { parts: false };

  // Oval check of every footprint (cell indices), recorded in the report.
  const ovalReport = {};
  for (const [n, r] of Object.entries(FP)) ovalReport[n] = +worstCorner(r).toFixed(3);
  ovalReport.basin = +worstCorner(SITE.basin).toFixed(3);
  report.checks.oval = ovalReport;
  if (ovalReport.basin > 0.88) report.exceptions.push(`basin worst corner ${ovalReport.basin} > 0.88: the kiosk (fixed, x 15..20) forbids moving the basin west, and z can only move 9 blocks north before the loft/warehouse lot is lost`);

  // ------------------------------------------------------------ rectangles every other thing must respect
  const reserved = [
    { name: 'stage', x0: -12, z0: 2, x1: 12, z1: 17 },
    { name: 'link', ...SITE.link },
    { name: 'basin', ...SITE.basin },
    ...Object.entries(FP).map(([name, r]) => ({ name, ...r })),
  ];
  const keep = [
    ...Object.values(FP).map((r) => [r.x0 - 3, r.z0 - 3, r.x1 + 3, r.z1 + 3]),
    [SITE.basin.x0 - 2, SITE.basin.z0 - 2, SITE.basin.x1 + 2, SITE.basin.z1 + 2],
    [-34, 20, 34, 34], // the pier apron and the lawn behind the quay
    [-44, -4, -36, 6], // west pine
    [-14, -40, 6, -30], // back pines
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 11, depth, lobes: 3, rimNoise: 0.26, keep, crystals: 5, vines: 0, spikes: true });
  const { ox, oz, nx, nz } = world;

  // ------------------------------------------------------------ distance to the void (1 = outermost cell) and the pier arc
  const dist = new Map();
  const bfs = [];
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const recomputeDist = () => {
    dist.clear();
    bfs.length = 0;
    for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
      if (!land.isLand(x, z)) continue;
      if (N4.some(([dx, dz]) => !land.isLand(x + dx, z + dz))) {
        dist.set(key(x, z), 1);
        bfs.push(x, z);
      }
    }
    for (let h = 0; h < bfs.length; h += 2) {
      const x = bfs[h];
      const z = bfs[h + 1];
      const d = dist.get(key(x, z));
      if (d >= 9) continue;
      for (const [dx, dz] of N4) if (land.isLand(x + dx, z + dz) && !dist.has(key(x + dx, z + dz))) {
        dist.set(key(x + dx, z + dz), d + 1);
        bfs.push(x + dx, z + dz);
      }
    }
  };
  const dAt = (x, z) => dist.get(key(x, z)) ?? 99;
  const theta = (x, z) => Math.atan2((z + 0.5) / rz, (x + 0.5) / rx);
  const inArc = (x, z) => { const t = theta(x, z); return t >= -0.5 && t <= 2.45; };
  const inCanalBand = (x, z) => x >= 5 && x <= 14 && z >= 18;

  // ------------------------------------------------------------ paving that does not depend on the water
  // Brick-bond slabs of two stone colours: reads as laid stone, not as a checkerboard.
  const slab = (x, z) => {
    const course = z;
    const s = Math.floor((x + (course & 1 ? 2 : 0)) / 4);
    return hash2(s * 7 + 3, course * 3 + 1) < 0.5 ? 'pier_stone' : 'flagstone';
  };
  const lanes = []; // rectangles kept clear of clutter
  const lane = (x0, z0, x1, z1, colour = 'path') => { paveRect(land, x0, z0, x1, z1, colour); lanes.push({ x0, z0, x1, z1 }); };

  recomputeDist();
  // the south apron in front of the stage and along the whole pier; the clover lawn behind it stays grass
  paveRect(land, -36, 18, 36, 23, slab, { only: ['grass'] });
  paveBorder(land, SITE.stage.x0, SITE.stage.z0, 12, SITE.stage.z1, 1, 'cobble'); // cobble border where lanes meet the stage
  paveBorder(land, SITE.basin.x0, SITE.basin.z0, SITE.basin.x1, SITE.basin.z1, 1, slab, { only: ['grass'] });
  // lanes (4 wide to the big doors, 2 wide for the small yards)
  lane(0, -15, 25, -12); // warehouse front
  lane(8, -11, 11, 0); // trunk from the warehouse lane to the stage
  lane(12, -11, 34, -10); // loft lane along the north quay of the basin
  lane(33, -13, 34, -12); // loft door
  lane(-22, -6, -19, 6); // crane to the west avenue
  lane(-39, -1, -22, 2); // container yard
  lane(-29, 7, -13, 10); // harbourmaster door to the stage
  lane(13, 6, 14, 17); // kiosk bank
  // the quay: the two outermost cells and the broad edge, on the pier arc; wall course comes after the canal
  for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
    if (!land.isLand(x, z) || !inArc(x, z)) continue;
    const d = dAt(x, z);
    if (d <= 5 && land.topName(x, z) === 'grass') land.setTop(x, z, slab(x, z));
  }

  // ------------------------------------------------------------ the dock channel south of the stage, spilling off the rim
  const canal = carveCanal(land, { axis: 'z', from: 18, to: 'rim', dir: 1, lo: 8, hi: 11, edge: 'pier_stone', bed: 'pier_stone', kerb: true });
  const fall = canal.fall;
  recomputeDist();

  // ------------------------------------------------------------ the link and the harbour basin
  const sb = SITE.basin;
  for (let z = SITE.link.z0 - 1; z <= SITE.link.z1 + 1; z++) {
    for (let x = SITE.link.x0; x <= SITE.link.x1; x++) {
      const top = land.tops.get(key(x, z));
      if (top === undefined) continue;
      if (z >= SITE.link.z0 && z <= SITE.link.z1) {
        kit.set(x, top, z, 'water');
        kit.set(x, top - 1, z, 'pier_stone');
      } else if (x >= 13) {
        land.setTop(x, z, 'pier_stone');
        kit.set(x, 0, z, 'pier_stone'); // raised kerb either side of the link
      }
    }
  }
  const basinWall = (x, z) => x === sb.x0 || x === sb.x1 || z === sb.z0 || z === sb.z1;
  for (let z = sb.z0; z <= sb.z1; z++) {
    for (let x = sb.x0; x <= sb.x1; x++) {
      const top = land.tops.get(key(x, z));
      if (top === undefined) continue;
      if (!basinWall(x, z)) {
        kit.set(x, top, z, 'water');
        kit.set(x, top - 1, z, 'pier_stone');
        kit.set(x, top - 2, z, 'rock');
      } else {
        const gap = x === sb.x0 && z >= SITE.link.z0 && z <= SITE.link.z1;
        if (gap) {
          kit.set(x, top, z, 'water');
          kit.set(x, top - 1, z, 'pier_stone');
        } else {
          land.setTop(x, z, 'pier_stone');
          kit.set(x, 0, z, 'pier_stone'); // the quay wall, one block high
          if ((x * 3 + z * 5) % 7 === 0) kit.detail(x + 0.1, 1, z + 0.1, x + 0.9, 1.25, z + 0.9, 'flagstone'); // coping stones
        }
      }
    }
  }
  // quay furniture on the basin: two ladders (iron rails down the wall), mooring rings
  for (const [lx, lz] of [[26, 7], [38, -8]]) {
    const o = lz === 7 ? 0.9 : 0.1;
    K.detail(lx + 0.1, -1.6, lz + o - 0.05, lx + 0.25, 1.4, lz + o + 0.05, 'iron');
    K.detail(lx + 0.75, -1.6, lz + o - 0.05, lx + 0.9, 1.4, lz + o + 0.05, 'iron');
    for (let r = -1; r < 3; r++) K.detail(lx + 0.25, r * 0.5 - 0.3, lz + o - 0.05, lx + 0.75, r * 0.5 - 0.2, lz + o + 0.05, 'iron');
  }
  recomputeDist();

  // ------------------------------------------------------------ the pier wall on the south and east rim, a rocky shore elsewhere
  const rimCells = []; // outermost cells of the pier arc, sorted by angle
  for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
    if (!land.isLand(x, z)) continue;
    const d = dAt(x, z);
    const top = land.tops.get(key(x, z));
    const water = land.topName(x, z) === 'water';
    if (inArc(x, z)) {
      if (d === 1 || d === 2) {
        if (!water && !inCanalBand(x, z)) land.setTop(x, z, d === 1 ? 'pier_stone' : slab(x, z));
      }
      if (d === 1 && !water && !inCanalBand(x, z)) {
        kit.set(x, 0, z, 'pier_stone'); // the wall course
        for (let y = top - 1; y >= top - 4; y--) if (world.get(x, y, z) !== 0) kit.set(x, y, z, y === top - 1 ? 'flagstone' : y === top - 4 ? 'cobble' : 'pier_stone'); // fascia in three bands
        rimCells.push([x, z, theta(x, z)]);
      } else if (d === 2 && !water && !inCanalBand(x, z)) {
        for (let y = top - 1; y >= top - 2; y--) if (world.get(x, y, z) !== 0 && N4.some(([dx, dz]) => !land.isLand(x + dx, z + dz))) kit.set(x, y, z, 'pier_stone');
      }
    } else if (d <= 2 && land.topName(x, z) === 'grass') {
      const h = hash2(x * 5 + 1, z * 3 + 2);
      land.setTop(x, z, h < 0.34 ? 'stone' : h < 0.55 ? 'moss' : h < 0.75 ? 'cobble' : 'rock');
    }
  }
  rimCells.sort((a, b) => a[2] - b[2]);
  // pier-wall pillars every sixth cell: the wall course gets a second block and a flagstone cap
  rimCells.forEach(([x, z], i) => {
    if (i % 6 === 3) {
      kit.set(x, 1, z, 'pier_stone');
      K.detail(x + 0.05, 2, z + 0.05, x + 0.95, 2.2, z + 0.95, 'flagstone');
    }
  });
  // iron mooring rings on the wall face, every seventh cell, on every open side
  rimCells.forEach(([x, z], i) => {
    if (i % 7 !== 2) return;
    for (const [dx, dz] of N4) {
      if (land.isLand(x + dx, z + dz)) continue;
      const fx = x + 0.5 + dx * 0.5;
      const fz = z + 0.5 + dz * 0.5;
      const tx = dz !== 0 ? 0.28 : 0.07;
      const tz = dx !== 0 ? 0.28 : 0.07;
      K.detail(fx - tx + dx * 0.06, -1.9, fz - tz + dz * 0.06, fx + tx + dx * 0.06, -1.7, fz + tz + dz * 0.06, 'iron');
      K.detail(fx - tx + dx * 0.06, -2.5, fz - tz + dz * 0.06, fx + tx + dx * 0.06, -2.3, fz + tz + dz * 0.06, 'iron');
      K.detail(fx - (dz !== 0 ? 0.28 : 0.07) + dx * 0.06, -2.3, fz - (dx !== 0 ? 0.28 : 0.07) + dz * 0.06, fx - (dz !== 0 ? 0.18 : 0.0) + dx * 0.06 + (dx !== 0 ? 0.07 : 0), -1.9, fz - (dx !== 0 ? 0.18 : 0.0) + dz * 0.06 + (dz !== 0 ? 0.07 : 0), 'iron');
    }
  });
  // vines on the shore side only (the pier stays clean)
  for (let z = oz + 1; z < oz + nz - 1; z++) for (let x = ox + 1; x < ox + nx - 1; x++) {
    if (!land.isLand(x, z) || inArc(x, z) || dAt(x, z) !== 1) continue;
    for (const [dx, dz] of N4) {
      if (land.isLand(x + dx, z + dz) || rnd() > 0.2) continue;
      const top = land.tops.get(key(x, z));
      const len = 2 + Math.floor(rnd() * 6);
      for (let k = 0; k < len; k++) kit.add(x + dx, top - k, z + dz, k % 3 === 2 ? 'leaf_light' : 'leaf');
    }
  }
  // boulders at the west and north rim
  const boulders = [];
  for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) {
    if (!land.isLand(x, z) || inArc(x, z)) continue;
    const d = dAt(x, z);
    if (d < 2 || d > 4) continue;
    if (hash2(x * 11 + 5, z * 7 + 9) > 0.045) continue;
    if (reserved.some((r) => overlap({ x0: x, x1: x, z0: z, z1: z }, r, 3))) continue;
    boulders.push([x, z]);
  }
  boulders.forEach(([x, z], i) => {
    const big = i % 3 === 0;
    kit.blob(x + 0.5, 0.2, z + 0.5, big ? 2.4 : 1.6, i % 2 ? 'stone' : 'rock', { ry: big ? 2.2 : 1.4 });
    if (big) kit.blob(x + 0.2, 1.8, z + 0.6, 1.1, 'moss', { ry: 0.7, add: true });
    kit.count('rim boulders');
  });

  // ------------------------------------------------------------ worn-grass tracks
  const track = (pts, w = 2) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s <= len; s += 0.5) {
        const px = ax + ((bx - ax) * s) / len;
        const pz = az + ((bz - az) * s) / len;
        for (let dz = 0; dz < w; dz++) for (let dx = 0; dx < w; dx++) {
          const x = Math.floor(px) + dx;
          const z = Math.floor(pz) + dz;
          if (land.isLand(x, z) && land.topName(x, z) === 'grass') land.setTop(x, z, hash2(x, z) < 0.35 ? 'path' : 'grass_dry');
        }
      }
    }
  };
  track([[-21, -15], [-22, -20], [-16, -26], [-8, -30]]);
  track([[-41, 3], [-43, -3], [-40, -11], [-36, -17]]);
  track([[26, -14], [30, -20], [24, -26]]);
  track([[-10, 25], [-2, 27], [6, 26], [16, 25]]);

  // ------------------------------------------------------------ calling parts with anchor bookkeeping
  const partAnchors = {};
  const call = (name, fn, at, o) => {
    const before = {};
    for (const [k, v] of Object.entries(kit.anchors)) before[k] = v;
    fn(kit, at, o);
    const mine = {};
    for (const [k, v] of Object.entries(kit.anchors)) if (!(k in before) || before[k] !== v) mine[k] = v;
    for (const k of Object.keys(mine)) { if (k in before) kit.anchors[k] = before[k]; else delete kit.anchors[k]; }
    if (name) {
      partAnchors[name] = { ...(partAnchors[name] || {}), ...mine };
      for (const [k, v] of Object.entries(mine)) kit.anchors[`${name}_${k}`] = v;
    }
    return mine;
  };
  const placeholder = (name, at, w, d, h, colour = 'plaster') => {
    const r = fp([at.x, at.z], w, d);
    kit.fill(r.x0, 0, r.z0, r.x1, h - 1, r.z1, colour);
    kit.count(`placeholder ${name}`);
  };

  // ------------------------------------------------------------ the Loading Dock stage
  if (typeof parts.stageDock === 'function') call('stage', parts.stageDock, { x: 0, z: 10 }, partOpts);
  else {
    // placeholder: a wet_plank deck 24 x 16 with the water channel, pier_stone kerbs
    kit.fill(-12, -1, 2, 7, -1, 17, 'wet_plank');
    kit.fill(7, -1, 2, 7, 0, 17, 'pier_stone');
    kit.fill(8, -2, 2, 11, -2, 17, 'pier_stone');
    kit.fill(8, -1, 2, 11, -1, 17, 'water');
    kit.fill(12, -2, 6, 12, 0, 17, 'pier_stone');
    kit.fill(-12, 0, 2, 7, 0, 2, 'pier_stone');
    kit.fill(-12, 0, 2, -12, 0, 17, 'pier_stone');
    kit.fill(8, 0, 2, 12, 0, 2, 'pier_stone');
    kit.count('placeholder stage');
  }

  // ------------------------------------------------------------ buildings
  const named = {};
  const fnOf = { crane: parts.crane, warehouse: parts.warehouse, harbourmaster: parts.harbourmaster, netloft: parts.netloft, kiosk: parts.kiosk, containers: containers.stack };
  for (const [name, b] of Object.entries(BUILDINGS)) {
    const at = { x: b.at[0], z: b.at[1] };
    kit.anchor(name, at.x, 0, at.z);
    named[name] = at;
    if (typeof fnOf[name] === 'function') call(name, fnOf[name], at, partOpts);
    else placeholder(name, at, ...b.size);
  }

  // ------------------------------------------------------------ prop placement machinery
  const used = new Set();
  const mark = (r, g = 0) => { for (let z = r.z0 - g; z <= r.z1 + g; z++) for (let x = r.x0 - g; x <= r.x1 + g; x++) used.add(key(x, z)); };
  for (const r of reserved) mark(r, 1);
  mark({ x0: 8, x1: 12, z0: 18, z1: 40 }, 1); // the dock channel south of the stage
  for (const l of lanes) mark(l, 0);
  const DOORS = [];
  const doorOf = (name, ...ks) => { for (const k of ks) { const v = partAnchors[name] && partAnchors[name][k]; if (v) DOORS.push([v[0], v[2]]); } };
  doorOf('warehouse', 'door0', 'door1', 'door2');
  doorOf('harbourmaster', 'door');
  doorOf('crane', 'ladderBase');
  doorOf('containers', 'stackFront');
  doorOf('netloft', 'door');
  doorOf('kiosk', 'door');
  if (!DOORS.length) DOORS.push([3, -17], [10, -17], [17, -17], [-29.5, 9], [-19.5, -6], [-32.5, -1], [33.5, -13], [14.3, 11.5]);
  for (const [dx, dz] of DOORS) mark({ x0: Math.floor(dx), x1: Math.floor(dx), z0: Math.floor(dz), z1: Math.floor(dz) }, 2);
  const cellFree = (x, z) => {
    if (used.has(key(x, z)) || !land.isLand(x, z)) return false;
    if (world.get(x, 0, z) !== 0) return false;
    if (land.tops.get(key(x, z)) !== -1) return false;
    const n = land.topName(x, z);
    return n !== 'water' && n !== 'crystal';
  };
  const rectFree = (r) => { for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (!cellFree(x, z)) return false; return true; };

  // ------------------------------------------------------------ lamp posts, mooring posts, bollards, crab spots
  const lampSpots = SITE.lamps.map(([x, z], i) => {
    mark({ x0: x, x1: x, z0: z, z1: z }, 1);
    const fn = props.harborLamp;
    if (typeof fn === 'function') call(null, fn, { x, z }, {});
    else STANDIN.harborLamp(K, { x, z });
    kit.anchor(`lampPost${i}`, x + 0.5, 0, z + 0.5);
    return [x + 0.5, 0, z + 0.5];
  });

  const placeProp = (name, at, o = {}) => {
    const fn = props[name];
    if (typeof fn === 'function') call(null, fn, at, o);
    else STANDIN[name](K, at, o);
  };
  const canalClear = (x, z) => !(x >= 3 && x <= 17 && z >= 18);
  const bySpacing = (cells, want, minGap, offset = 0) => {
    const out = [];
    for (const c of cells.slice(offset)) {
      if (out.length >= want) break;
      if (!canalClear(c[0], c[1])) continue;
      if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) >= minGap)) out.push(c);
    }
    return out;
  };
  const ringAt = (d) => {
    const out = [];
    for (let z = oz; z < oz + nz; z++) for (let x = ox; x < ox + nx; x++) if (land.isLand(x, z) && inArc(x, z) && dAt(x, z) === d && land.topName(x, z) !== 'water' && !inCanalBand(x, z) && world.get(x, 0, z) === 0) out.push([x, z, theta(x, z)]);
    return out.sort((a, b) => a[2] - b[2]);
  };
  // mooring posts (also the gull perches): d = 3 cells so a 2 x 2 post sits just inside the wall
  const postCells = ringAt(3).filter(([, z]) => z > -12);
  const posts = bySpacing(postCells, 7, 12, 0);
  const sevenPosts = posts.length === 7 ? posts : bySpacing(postCells, 7, 8, 0);
  sevenPosts.forEach(([x, z], i) => {
    mark({ x0: x - 2, x1: x + 1, z0: z - 2, z1: z + 1 });
    const keepA = call(null, props.mooringPost || ((k, at, o) => STANDIN.mooringPost(K, at, o)), { x, z }, {});
    kit.anchor(`gullPost${i}`, x, 4, z);
    if (keepA.perch) kit.anchor(`gullPost${i}`, keepA.perch[0], keepA.perch[1], keepA.perch[2]);
  });
  // crab spots on the wall top, five, half a step off the posts
  const wallCells = rimCells.filter(([x, z]) => canalClear(x, z) && z > -12);
  const crabs = bySpacing(wallCells.slice().reverse(), 5, 14, 3);
  crabs.forEach(([x, z], i) => kit.anchor(`crabSpot${i}`, x + 0.5, 1, z + 0.5));
  // bollards along the pier edge, one per eight blocks
  const bolCells = ringAt(4).filter(([, z]) => z > -12);
  const bollards = [];
  let acc = 8;
  let prev = null;
  for (const c of bolCells) {
    if (prev) acc += Math.hypot(c[0] - prev[0], c[1] - prev[1]);
    prev = c;
    if (acc >= 8 && bollards.length < 8 && canalClear(c[0], c[1]) && !sevenPosts.some((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) < 4)) {
      bollards.push(c);
      acc = 0;
    }
  }
  bollards.forEach(([x, z]) => {
    mark({ x0: x - 2, x1: x + 1, z0: z - 2, z1: z + 1 });
    placeProp('bollard', { x, z });
  });

  // ------------------------------------------------------------ pines, nudged inside the oval and clear of everything
  const treeAt = [];
  const pineRects = [];
  SITE.pines.forEach(([bx, bz, dir, h], i) => {
    let best = null;
    for (let dz = -22; dz <= 22; dz++) for (let dx = -22; dx <= 22; dx++) {
      const x = bx + dx;
      const z = bz + dz;
      const r = { x0: x - 3, x1: x + 3, z0: z - 3, z1: z + 3 };
      if (worstCorner({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 }) > 0.84 || worstCorner(r) > 1.0) continue;
      if (reserved.some((q) => overlap(r, q, 0)) || lanes.some((q) => overlap({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 }, q, 0))) continue;
      if (pineRects.some((q) => overlap(r, q, 0))) continue;
      let coreUsed = false;
      for (let cz = z - 1; cz <= z + 1; cz++) for (let cx = x - 1; cx <= x + 1; cx++) if (used.has(key(cx, cz))) coreUsed = true;
      if (coreUsed) continue;
      if (z >= 17 && z <= 31 && x > -40 && x < 40) continue; // keep the apron and the clover lawn clear
      if (x >= 5 && x <= 15 && z >= 15) continue; // dock channel
      if (!land.isLand(x, z) || land.topName(x, z) === 'water') continue;
      const c = dx * dx + dz * dz;
      if (!best || c < best.c) best = { c, x, z, r };
    }
    if (!best) { report.exceptions.push(`pine ${i} found no spot`); return; }
    pineRects.push(best.r);
    mark(best.r, 0);
    if (best.x !== bx || best.z !== bz) report.nudges.push({ thing: `pine${i}`, from: [bx, bz], to: [best.x, best.z], why: 'oval / clear of buildings' });
    const lean = i === 1 || i === 2 ? 3 : i === 0 || i === 3 ? 2 : 1;
    const out = call(null, props.windPine || ((k, at, o) => STANDIN.windPine(K, at, o)), { x: best.x, z: best.z }, { height: h, leanDir: dir, lean, seed: 3 + i });
    treeAt.push([best.x, best.z, dir]);
    kit.anchor(`pine${i}`, best.x + 0.5, 0, best.z + 0.5);
    void out;
  });

  // ------------------------------------------------------------ Clover Border
  {
    const c = SITE.clover;
    const at = { x: c.at[0], z: c.at[1] };
    const r = { x0: at.x - 8, x1: at.x + 7, z0: at.z - 2, z1: at.z + 1 };
    report.checks.cloverWorst = +worstCorner(r).toFixed(3);
    for (let z = r.z0; z <= r.z1; z++) for (let x = r.x0; x <= r.x1; x++) if (land.isLand(x, z) && land.topName(x, z) !== 'grass') land.setTop(x, z, 'grass');
    mark(r, 0);
    placeProp('cloverStrip', at, {});
    kit.anchor('clover', at.x, 0, at.z);
  }

  // ------------------------------------------------------------ clutter: a seeded generator, about 50 items
  const clutter = [];
  const hues = ['teal', 'mustard', 'navy', 'oxblood', 'orange', 'cream'];
  const zones = {
    dock: [[3, -9, 4], [12, -8, 4], [21, -8, 4], [-1, -11, 3]],
    yard: [[-30, 4, 4], [-34, -17, 5], [-27, -17, 4], [-25, 4, 3]],
    loft: [[39, -15, 3], [32, -23, 3], [26, -13, 2], [39, -22, 3]],
    kiosk: [[16, 17, 3], [15, 21, 3], [30, 13, 5], [38, 13, 3]],
    pierEdge: null,
  };
  const pierCells = ringAt(5).concat(ringAt(6)).filter(([x, z]) => z > -12 && canalClear(x, z));
  const tryPlace = (kind, w, d, zone) => {
    for (let t = 0; t < 400; t++) {
      let cx;
      let cz;
      if (zone === 'pierEdge') {
        const c = pierCells[Math.floor(rnd() * pierCells.length)];
        cx = c[0] + 1;
        cz = c[1] + 1;
      } else {
        const z = zones[zone][Math.floor(rnd() * zones[zone].length)];
        const a = rnd() * 6.2832;
        const rr = Math.sqrt(rnd()) * z[2];
        cx = Math.round(z[0] + Math.cos(a) * rr);
        cz = Math.round(z[1] + Math.sin(a) * rr);
      }
      const r = { x0: cx - Math.floor(w / 2), x1: cx + w - 1 - Math.floor(w / 2), z0: cz - Math.floor(d / 2), z1: cz + d - 1 - Math.floor(d / 2) };
      if (!rectFree(r)) continue;
      mark(r, 0);
      return { x: cx, z: cz, r };
    }
    report.exceptions.push(`clutter ${kind}: no spot in ${zone}`);
    return null;
  };
  const addItem = (kind, w, d, zone, draw, extra = {}) => {
    const p = tryPlace(kind, w, d, zone);
    if (!p) return;
    const rot = Math.floor(rnd() * 4);
    draw(p, rot);
    clutter.push({ kind, x: p.x, z: p.z, rot, ...extra });
  };
  const homeCrateOrReal = (p, rot, hue, stack) => {
    if (typeof containers.crate === 'function') call(null, containers.crate, { x: p.x, z: p.z }, { hue, stack, turn: rot });
    else home.crate(kit, p.x, p.z, { rot });
  };
  addItem('cart', 11, 5, 'dock', (p, rot) => home.cart(kit, p.x, p.z, { rot: rot & 1 ? 0 : 2, load: 'hay' }));
  for (let i = 0; i < 10; i++) {
    const zone = ['dock', 'dock', 'yard', 'loft', 'kiosk'][i % 5];
    addItem('barrel', 2, 2, zone, (p) => (i % 2 && props.seaBarrel ? call(null, props.seaBarrel, { x: p.x, z: p.z }, {}) : i % 2 ? STANDIN.seaBarrel(K, { x: p.x, z: p.z }) : home.barrel(kit, p.x, p.z)));
  }
  for (let i = 0; i < 14; i++) {
    const zone = ['dock', 'yard', 'dock', 'yard', 'loft', 'kiosk', 'dock'][i % 7];
    const hue = hues[Math.floor(rnd() * hues.length)];
    const stack = rnd() < 0.4 ? 2 : 1;
    addItem('crate', 2, 2, zone, (p, rot) => homeCrateOrReal(p, rot, hue, stack), { hue, stack });
  }
  for (let i = 0; i < 4; i++) addItem('ropeCoil', 3, 3, ['dock', 'kiosk', 'pierEdge', 'yard'][i], (p) => placeProp('ropeCoil', { x: p.x, z: p.z }));
  for (let i = 0; i < 2; i++) addItem('anchor', 5, 3, ['pierEdge', 'pierEdge'][i], (p) => placeProp('anchorProp', { x: p.x, z: p.z }));
  for (let i = 0; i < 6; i++) addItem('buoy', 2, 2, ['pierEdge', 'loft', 'pierEdge', 'pierEdge', 'loft', 'yard'][i], (p) => placeProp('buoy', { x: p.x, z: p.z }, { lit: i % 3 === 0 }));
  for (let i = 0; i < 5; i++) addItem('lobsterPot', 3, 2, ['loft', 'kiosk', 'pierEdge', 'pierEdge', 'kiosk'][i], (p) => placeProp('lobsterPot', { x: p.x, z: p.z }));
  // bollards were placed above; count them with the rest
  for (let i = 0; i < bollards.length; i++) clutter.push({ kind: 'bollard', x: bollards[i][0], z: bollards[i][1], rot: 0 });
  for (const c of clutter) report.counts[c.kind] = (report.counts[c.kind] || 0) + 1;
  report.counts.total = clutter.length;
  report.counts.pines = treeAt.length;
  report.counts.lampPosts = lampSpots.length;
  report.counts.mooringPosts = sevenPosts.length;

  // ------------------------------------------------------------ greenery: bushes, flowers, wind-bent tufts
  for (const [x, z, sd, flowers] of [
    [-38, -22, 1, null], [-44, 14, 2, 'flower_cream'], [-3, -35, 3, null], [20, -31, 4, 'flower_yellow'], [-28, 28, 5, 'flower_cream'],
    [24, 28, 6, null], [-18, -29, 7, null], [8, 28, 8, 'flower_pink'], [30, -27, 9, null], [-12, 29, 10, 'flower_cream'],
    [-26, -23, 11, 'flower_cream'], [-9, -27, 12, null], [5, -29, 13, 'flower_yellow'], [17, -29, 14, null], [36, -23, 15, 'flower_cream'],
    [-31, -16, 16, null], [-6, -21, 17, 'flower_cream'], [26, -26, 18, null], [38, 18, 19, null], [-42, 6, 20, 'flower_yellow'],
  ]) if (land.free(x, z) && OVAL(x, z) < 0.8 && !used.has(key(x, z))) { trees.bush(kit, x, z, { seed: sd, flowers }); mark({ x0: x - 2, x1: x + 2, z0: z - 2, z1: z + 2 }); }
  for (const [x, z, c, n] of [
    [-3, 28, 'flower_cream', 8], [18, 27, 'flower_yellow', 7], [26, 31, 'flower_cream', 6], [-24, 31, 'flower_cream', 8], [-36, 22, 'flower_yellow', 6],
    [-14, -30, 'flower_cream', 8], [22, -30, 'flower_yellow', 6], [36, -26, 'flower_cream', 6], [2, -26, 'flower_cream', 6], [-30, -22, 'flower_yellow', 6],
    [-10, -22, 'flower_cream', 7], [14, -27, 'flower_cream', 7], [30, -22, 'flower_yellow', 5], [-18, -22, 'flower_yellow', 6], [40, 10, 'flower_cream', 5],
    [-6, 31, 'flower_yellow', 6], [12, 31, 'flower_cream', 6], [-40, 18, 'flower_cream', 5],
  ]) if (land.free(x, z) && !used.has(key(x, z))) hprops.flowerPatch(kit, x, z, c, n);
  // a few boulders inland, mossy, in twos and threes (hand-picked spots on the meadows)
  for (const [x, z, r] of [[-12, -24, 0], [-14, -26, 1], [14, -24, 2], [22, -26, 3], [-30, -26, 1], [37, -28, 2], [-39, 20, 0]]) {
    if (land.free(x, z) && OVAL(x, z) < 0.82 && !used.has(key(x, z))) { hprops.rock(kit, x, z, { rot: r }); mark({ x0: x - 2, x1: x + 2, z0: z - 2, z1: z + 2 }); }
  }
  // grass bent by the west wind: three small bits per blade, each shifted east
  let tufts = 0;
  const trng = mulberry32(seed ^ 0x77aa);
  for (let i = 0; i < 2400 && tufts < 380; i++) {
    const x = Math.floor((trng() * 2 - 1) * rx);
    const z = Math.floor((trng() * 2 - 1) * rz);
    if (!land.free(x, z) || land.ground(x, z) !== 0 || used.has(key(x, z)) || OVAL(x, z) > 0.9) continue;
    const blades = 2 + Math.floor(trng() * 2);
    for (let b = 0; b < blades; b++) {
      const cx = x + 0.25 + trng() * 0.5 + (b - 1) * 0.28;
      const cz = z + 0.2 + trng() * 0.6;
      const h = 0.45 + trng() * 0.45;
      const col = trng() < 0.3 ? 'grass_dry' : 'leaf_light';
      kit.bit(cx, 0, cz, 0.22, h * 0.55, 0.22, col, 1);
      kit.bit(cx + 0.14, h * 0.55, cz, 0.2, h * 0.3, 0.2, col, 1.2);
      kit.bit(cx + 0.3, h * 0.85, cz, 0.18, h * 0.25, 0.18, col, 1.4);
    }
    tufts++;
  }
  kit.count('wind tufts', tufts);

  // ------------------------------------------------------------ anchors for the scene
  kit.anchor('stage', 0, 0, 10);
  kit.anchor('bossy', -11.5, 0, 4.5);
  kit.anchor('basin', 32, 0, 0);
  kit.anchor('fall', (fall.x0 + fall.x1) / 2, 0, fall.z0);
  kit.anchor('fallBase', (fall.x0 + fall.x1) / 2, -52, fall.z0);
  const queue = SITE.queueSlots.map((s) => ({ n: s.n, x: s.x * 2, z: s.z * 2 }));
  queue.forEach((s) => kit.anchor(`boatSlot${s.n}`, s.x, 0, s.z));
  const idle = [{ n: 5, x: 27, z: -5 }, { n: 6, x: 38, z: -3.5 }, { n: 7, x: 38, z: 5 }];
  idle.forEach((s) => kit.anchor(`boatSlot${s.n}`, s.x, 0, s.z));
  const seals = [[28, -1], [33, 2.5], [34, -3]];
  seals.forEach(([x, z], i) => kit.anchor(`sealSpot${i}`, x, 0, z));
  kit.anchor('boatEntrance', 10, 0, 3);
  kit.anchor('boatExit', 10, 0, 19);
  const catPerch = partAnchors.kiosk && partAnchors.kiosk.catPerch;
  kit.anchor('dockCatSpot', ...(catPerch || [16, 10, 14]));

  // water-route and spacing checks
  {
    const inner = { x0: sb.x0 + 1, x1: sb.x1, z0: sb.z0 + 1, z1: sb.z1 }; // interior edges x 22..42, z -8..8
    const wallDist = ([x, z]) => Math.min(x - inner.x0, inner.x1 - x, z - inner.z0, inner.z1 - z);
    const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    report.checks.seals = {
      wallMin: +Math.min(...seals.map(wallDist)).toFixed(2),
      sealMin: +Math.min(gap(seals[0], seals[1]), gap(seals[0], seals[2]), gap(seals[1], seals[2])).toFixed(2),
      boatMin: +Math.min(...seals.flatMap((s) => idle.map((b) => gap(s, [b.x, b.z])))).toFixed(2),
    };
  }

  // ------------------------------------------------------------ hanging ropes with eight glowing buoy lamps under the island
  const lamps = [];
  const lampList = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35 + (i % 2) * 0.1;
    const rr = 0.52 + 0.22 * ((i * 0.618) % 1);
    let x = Math.round(Math.cos(a) * rx * rr);
    let z = Math.round(Math.sin(a) * rz * rr);
    if (!land.isLand(x, z)) { x = Math.round(x * 0.8); z = Math.round(z * 0.8); }
    // the tie point is the corner shared by cells x-1..x, z-1..z; its plane is the highest of the four column bottoms
    let y = -Infinity;
    for (const [cx, cz] of [[x - 1, z - 1], [x, z - 1], [x - 1, z], [x, z]]) {
      let t = land.tops.get(key(cx, cz));
      if (t === undefined) { y = -Infinity; break; }
      while (world.get(cx, t - 1, cz) !== 0) t--;
      y = Math.max(y, t);
    }
    if (y === -Infinity) continue;
    lampList.push([x, z, y]);
  }
  lampList.forEach(([x, z, y], i) => {
    // the part draws rope, cap and the glowing 2 x 2 ball below the tie point (x, y, z)
    call(null, props.buoyLamp || ((k, at, o) => STANDIN.buoyLamp(K, at, o)), { x, z }, { top: y });
    kit.anchor(`buoyLamp${i}`, x, y - 9, z);
    lamps.push([x, y - 9, z]);
  });

  // ------------------------------------------------------------ light, then the islets
  bakeLight(world);
  const islets = SITE.islets.map((spec) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: false, top: spec.kind === 'arch' ? 'stone' : 'grass' });
    const ik = built.kit;
    const IK = splitKit(ik);
    const anchors = {};
    if (spec.kind === 'pine') {
      const pine = props.windPine || ((k, at, o) => STANDIN.windPine(IK, at, o));
      pine(ik, { x: -2, z: 1 }, { height: 12, leanDir: 'W', lean: 3, seed: 8 });
      const lampFn = props.harborLamp;
      if (typeof lampFn === 'function') lampFn(ik, { x: 2, z: 2 }, {}); else STANDIN.harborLamp(IK, { x: 2, z: 2 });
      trees.bush(ik, 3, -3, { seed: 5, flowers: 'flower_cream' });
      trees.bush(ik, -3, -4, { seed: 6 });
      hprops.flowerPatch(ik, 1, -2, 'flower_cream', 5);
      anchors.lamp = [2.5, 0, 2.5];
    } else {
      // a rock arch, a small pool and a moored dinghy (placeholder box 3 x 2 x 2)
      ik.fill(-3, 0, -1, -2, 4, 0, 'stone');
      ik.fill(2, 0, -1, 3, 4, 0, 'stone');
      ik.fill(-3, 5, -1, 3, 5, 0, 'rock');
      ik.fill(-2, 6, -1, 2, 6, 0, 'stone');
      ik.clear(-3, 5, -1, -3, 5, 0);
      ik.clear(3, 5, -1, 3, 5, 0);
      ik.fill(-2, 4, -1, -2, 4, 0, 'rock');
      ik.fill(2, 4, -1, 2, 4, 0, 'rock');
      for (let z = 1; z <= 3; z++) for (let x = -2; x <= 1; x++) { ik.set(x, -1, z, 'water'); ik.set(x, -2, z, 'pier_stone'); }
      ik.fill(-1, 0, 2, 1, 1, 3, 'wet_plank'); // the dinghy, 3 x 2 x 2
      ik.fill(0, 1, 2, 0, 1, 3, 'plank_dark');
      ik.detail(1.4, 0, 1, 2.4, 3, 1.3, 'iron');
      ik.detail(-0.1, 1.8, 0.8, 1.5, 2.0, 1.2, 'rope');
      trees.bush(ik, -3, 3, { seed: 7 });
      anchors.dinghy = [0.5, 1, 3];
    }
    bakeLight(built.world);
    return { ...spec, world: built.world, kit: ik, mesh: null, fallBox: built.fallBox, anchors };
  });

  // ------------------------------------------------------------ the object the scene reads
  const island = {
    world, kit, mesh: null, stage, fall, fallBox: fall, ground: land.ground, isLand: land.isLand, site: SITE, land, canal, islets,
    partAnchors, boatSlots: { queue, idle, entrance: [10, 0, 3], exit: [10, 0, 19] },
    creatureSpots: {
      gullPosts: Array.from({ length: 7 }, (_, i) => kit.anchors[`gullPost${i}`]).filter(Boolean),
      crabSpots: Array.from({ length: 5 }, (_, i) => kit.anchors[`crabSpot${i}`]).filter(Boolean),
      sealSpots: seals.map(([x, z]) => [x, 0, z]),
      dockCat: kit.anchors.dockCatSpot,
    },
    clutter, buoyLamps: lamps, lampPosts: lampSpots, pines: treeAt, report,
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
