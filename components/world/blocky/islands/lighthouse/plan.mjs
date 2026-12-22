// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/plan.js). Changes: D0, D16, D25. To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse (island 06), the ground plan: a rocky headland, the cliff rim, the Signal Deck, the tower knoll, paths, buildings
// and props where the brief says. Units: blocks (0.5 m) unless a name says metres. +x east, +z south, y = 0 the first course above
// the grass. Brief: islands/signal-lighthouse-brief.md (positions in metres there, doubled here).
//
// buildIsland(parts, { option }) takes every building script as a parameter, as market/plan.js does, so this file imports none:
//   parts.lighthouse(kit, at, opts)   the landmark (lighthouseA.js / lighthouseB.js); at = the block edge its axis stands on
//   parts.deck(kit, at)  parts.truthBoard(kit, x, z)  parts.cottage  parts.boathouse  parts.mast  parts.foghorn  parts.workshop  parts.props
// A missing one is replaced by a plain box of the brief's size so the layout can be judged.
//
// Option A only (D16): the tall slim banded tower on a 3 m knoll, a stair of stone steps up to its door.

import { B, bakeLight } from '../../grid.mjs';
import { createIslandWorld, buildLandmass, paveRect, pavePath, paveBorder, carveCanal, buildIslet } from '../../land.mjs';
import { fbm2, hash2, clamp, mulberry32 } from '../../shared/util.mjs';
import * as trees from '../../buildings/trees.mjs';
import * as bprops from '../../buildings/props.mjs';

const M = (xm, zm) => ({ x: Math.floor(xm * 2), z: Math.floor(zm * 2) });
const sm = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export const SITE = {
  oval: { rx: 46, rz: 38, depth: 46 },
  deck: { at: { x: 0, z: 10 }, rect: { x0: -12, z0: 2, x1: 11, z1: 17 } }, // 12 x 8 m, brief (0, 5)
  lighthouse: { at: { x: 24, z: -20 } }, // brief (12, -10) m
  cottage: { m: [-16, 3], size: [12, 10, 11] },
  boathouse: { m: [16, 12], size: [10, 8, 8] },
  mast: { m: [3, -13], size: [4, 4, 18] },
  foghorn: { m: [-7, -13], size: [8, 8, 8] },
  workshop: { m: [19, 2], size: [10, 8, 9] },
  truth: { x: 12, z: 9 }, // 3 x 2 m board east of the deck, brief (7, 5) m
  pool: { x0: -41, z0: -22, x1: -31, z1: -15 }, // 6 x 4 m tide pool
  lampPosts: [[-8, 11], [8, 11], [-6, -6], [6, -6], [-14, 8], [14, 7]],
  islets: [
    { name: 'bell', x: -60, y: 6, z: -8, radius: 6, seed: 11 }, // brief (-30, -4) m at y 3 m
    { name: 'beacon', x: 56, y: -6, z: -28, radius: 4, seed: 12 }, // brief (28, -14) m at y -3 m
  ],
};

// A kit whose every call is lifted by `dy` blocks: the landmark is built on the knoll with the same script as on flat ground.
function liftedKit(kit, dy) {
  const Y = (fn, idx) => (...a) => { idx.forEach((i) => { a[i] += dy; }); return fn(...a); };
  return Object.assign(Object.create(kit), {
    set: Y(kit.set, [1]), add: Y(kit.add, [1]), get: Y(kit.get, [1]),
    clear: Y(kit.clear, [1, 4]), fill: Y(kit.fill, [1, 4]), walls: Y(kit.walls, [1, 4]),
    cyl: Y(kit.cyl, [2, 3]), blob: Y(kit.blob, [1]), line: Y(kit.line, [1, 4]),
    detail: Y(kit.detail, [1, 4]), bit: Y(kit.bit, [1]), light: Y(kit.light, [1]), lantern: Y(kit.lantern, [1]), anchor: Y(kit.anchor, [2]),
  });
}

export function buildIsland(parts = {}, opts = {}) {
  const option = 'A'; // D16: only option A (the tall slim banded tower on its knoll) is ported; the cliff-tower option B is not
  const { rx, rz, depth } = SITE.oval;
  const seed = 20261221;
  const { world, kit } = createIslandWorld({ rx, rz, depth, height: 70, seed });

  // ------------------------------------------------------------ the land: cliff rim north and west, the tower knoll, a flat shelf for the pool
  // A: a 3 m knoll under the slim tower. B: the tower brings its own 16 x 16 block crag with the stair cut in it (lighthouseB.js), so the ground only rises 1 m.
  const KN = { x: SITE.lighthouse.at.x, z: SITE.lighthouse.at.z, h: 6, r: 13, flat: 7.4 };
  const rim = (x, z) => {
    const e = (x / rx) ** 2 + (z / rz) ** 2;
    const wN = sm(-0.15, 0.55, -z / rz);
    const wW = sm(-0.15, 0.55, -x / rx);
    return 6 * sm(0.62, 0.97, e) * Math.max(wN, wW);
  };
  const poolBox = SITE.pool;
  const rise = (x, z) => {
    let h = rim(x, z);
    const dx = Math.abs(x - KN.x);
    const dz = Math.abs(z - KN.z);
    const d = Math.max(dx, dz) + 0.42 * Math.min(dx, dz);
    h = Math.max(h, KN.h * sm(KN.r, KN.flat, d));
    // the pool shelf and the gorge its stream cuts to the west rim stay level at 3 blocks
    const inShelf = x >= poolBox.x0 - 3 && x <= poolBox.x1 + 3 && z >= poolBox.z0 - 3 && z <= poolBox.z1 + 3;
    const inGorge = x <= poolBox.x0 - 2 && z >= -21 && z <= -16;
    if (inShelf || inGorge) h = 3;
    return Math.round(h);
  };
  const keep = [
    [-40, -2, -24, 14], // cottage and its yard
    [24, 18, 40, 30], // boathouse lot
    [30, -3, 44, 10], // workshop lot
    [-20, -32, 2, -20], // foghorn shed
    [0, -32, 12, -20], // mast
    [-12, -8, 14, 24], // the deck and its apron
  ];
  const land = buildLandmass(world, kit, { rx, rz, seed: 7, depth, lobes: 4, rimNoise: 0.26, keep, rise, crystals: 8, vines: 0.07 });

  // ------------------------------------------------------------ colours: grey rock and sea-grass with sand pockets, not farmland
  const { ox, oz, nx, nz, oy, ny } = world;
  for (let z = oz; z < oz + nz; z++) {
    for (let x = ox; x < ox + nx; x++) {
      if (!land.isLand(x, z)) continue;
      const e = (x / rx) ** 2 + (z / rz) ** 2;
      const lift = land.ground(x, z);
      const n1 = fbm2(x * 0.08 + 3.1, z * 0.08 + 7.7);
      const n2 = fbm2(x * 0.19 + 11.3, z * 0.19 + 5.1);
      const h = hash2(x * 3 + 1, z * 7 + 2);
      let name = 'grass';
      if (n1 < 0.5) name = 'moss';
      if (n2 > 0.68) name = 'sand';
      if (h > 0.93) name = 'stone';
      if (lift >= 3 || e > 0.84) name = n2 > 0.5 && lift < 7 ? 'moss' : h > 0.45 ? 'stone' : 'cobble';
      if (z > 18 && e > 0.66 && n2 > 0.32) name = 'sand'; // the beach on the south rim
      if (name === 'grass') name = 'lh_grass';
      land.setTop(x, z, name);
    }
  }
  // the dirt layer under the surface becomes grey stone: it shows on every cliff face
  for (let y = oy; y < oy + ny; y++)
    for (let z = oz; z < oz + nz; z++)
      for (let x = ox; x < ox + nx; x++) if (world.get(x, y, z) === B.dirt) world.set(x, y, z, hash2(x + y, z - y) > 0.3 ? B.stone : B.cobble);

  // ------------------------------------------------------------ tide pool and its stream, to the west rim
  {
    const p = poolBox;
    for (let z = p.z0; z <= p.z1; z++) {
      for (let x = p.x0; x <= p.x1; x++) {
        if (!land.isLand(x, z)) continue;
        const edge = x === p.x0 || x === p.x1 || z === p.z0 || z === p.z1;
        const top = land.tops.get(x * 4096 + z);
        if (edge) land.setTop(x, z, 'cobble');
        else {
          kit.set(x, top, z, 'water');
          kit.set(x, top - 1, z, 'stone');
        }
      }
    }
    for (const [sx, sz] of [[-37, -19], [-34, -17]]) {
      const top = land.tops.get(sx * 4096 + sz);
      kit.set(sx, top + 1, sz, 'stone');
      kit.set(sx + 1, top + 1, sz, 'stone');
    }
  }
  const canal = carveCanal(land, { axis: 'x', from: poolBox.x0 - 1, to: 'rim', dir: -1, lo: -19, hi: -18, edge: 'cobble', bed: 'stone' });
  const fall = canal.fall;

  // ------------------------------------------------------------ the stair to the tower door (carved in the rock for B)
  const stairTop = KN.h;
  {
    const x0 = KN.x - 2;
    const x1 = KN.x + 2;
    const zTop = KN.z + 6; // the door front is at at.z + 5.2 and the plateau starts here
    const run = Math.ceil(stairTop * 1.7);
    for (let k = 0; k < run; k++) {
      const z = zTop + run - k; // k = 0 is the foot (south)
      const h = Math.min(stairTop, Math.ceil(((k + 1) / run) * stairTop));
      for (let x = x0; x <= x1; x++) {
        if (!land.isLand(x, z)) continue;
        const top = land.tops.get(x * 4096 + z);
        const surface = top + 1; // first free y
        for (let y = surface; y < h; y++) kit.set(x, y, z, 'stone');
        for (let y = h; y <= surface + 2; y++) kit.set(x, y, z, 'air');
        kit.set(x, h - 1, z, k % 2 ? 'stone' : 'cobble');
        if (h < surface) for (let y = h; y < surface; y++) kit.set(x, y, z, 'air');
        land.tops.set(x * 4096 + z, h - 1);
      }
      // brass-capped posts every fourth step on both sides
      if (k % 4 === 2) for (const sx of [x0 - 1, x1 + 1]) {
        kit.detail(sx + 0.35, h, z + 0.35, sx + 0.65, h + 1.9, z + 0.65, 'brass');
        kit.detail(sx + 0.25, h + 1.9, z + 0.25, sx + 0.75, h + 2.15, z + 0.75, 'brass');
      }
    }
  }

  // ------------------------------------------------------------ paving: apron round the deck, the three lanes
  const s = SITE.deck.rect;
  paveBorder(land, s.x0, s.z0, s.x1, s.z1, 2, 'cobble', { only: ['moss', 'grass', 'sand', 'stone'] });
  const lane = (pts, w) => {
    pavePath(land, pts, w + 2, 'cobble', { only: ['moss', 'grass', 'sand', 'stone'] });
    pavePath(land, pts, w, ['sand', 'path'], { only: ['moss', 'grass', 'sand', 'stone', 'cobble'] });
  };
  lane([[-14, 12], [-26, 12], [-27, 9]], 4); // deck west gap to the cottage door
  lane([[13, 12], [16, 12], [20, 4], [24, -3], [24, 4]], 4); // deck east gap to the stair foot and the workshop
  lane([[13, 14], [22, 16], [28, 24]], 4); // deck to the boathouse and the jetty

  // ------------------------------------------------------------ helpers
  const placeholder = (name, at, w, d, h, colour) => {
    const x0 = at.x - Math.floor(w / 2);
    const z0 = at.z - Math.floor(d / 2);
    kit.fill(x0, 0, z0, x0 + w - 1, h - 1, z0 + d - 1, colour);
    kit.count(`placeholder ${name}`);
  };
  // D25: the parts a building hands over to the world instead of baking them (the mast's flags, the boathouse's skiff)
  const moving = { flags: [], skiff: null };
  const building = (name, colour, extra = {}) => {
    const { m, size } = SITE[name];
    const at = M(m[0], m[1]);
    kit.anchor(name, at.x, 0, at.z);
    if (typeof parts[name] === 'function') parts[name](kit, at, { option, moving, ...extra });
    else placeholder(name, at, ...size, colour);
    return at;
  };

  // ------------------------------------------------------------ the deck
  const deckAt = SITE.deck.at;
  kit.anchor('deck', deckAt.x, 0, deckAt.z);
  if (typeof parts.deck === 'function') parts.deck(kit, deckAt, { option });
  else placeholder('deck', deckAt, 24, 16, 2, 'cobble');
  if (typeof parts.truthBoard === 'function') parts.truthBoard(kit, SITE.truth.x, SITE.truth.z, { row: 5 });

  // ------------------------------------------------------------ the tower, on its knoll
  const lh = SITE.lighthouse.at;
  const lift = land.ground(lh.x, lh.z);
  kit.anchor('lighthouse', lh.x, lift, lh.z);
  let tower = null;
  if (typeof parts.lighthouse === 'function') {
    tower = { at: lh, dy: lift };
    parts.lighthouse(liftedKit(kit, lift), lh, { option, parts: false });
  } else {
    // stand-in: a tapered banded tower of the brief's size, 12 blocks at the foot, 7 at the top, 32 tall
    const lk = liftedKit(kit, lift);
    for (let y = 0; y < 26; y++) {
      const half = 6 - Math.floor((y / 26) * 2.5);
      lk.fill(lh.x - half, y, lh.z - half, lh.x + half - 1, y, lh.z + half - 1, Math.floor(y / 4) % 2 ? 'lh_navy' : 'cream');
    }
    lk.fill(lh.x - 3, 26, lh.z - 3, lh.x + 2, 31, lh.z + 2, 'beacon');
    lk.fill(lh.x - 4, 32, lh.z - 4, lh.x + 3, 33, lh.z + 3, 'roof_slate');
    lk.anchor('lampCentre', lh.x, 29, lh.z);
    tower = { at: lh, dy: lift, standIn: true };
  }

  // ------------------------------------------------------------ the other buildings
  const cottageAt = building('cottage', 'plaster');
  const boathouseAt = building('boathouse', 'plank_dark');
  building('mast', 'iron');
  building('foghorn', 'brick');
  building('workshop', 'lh_navy');

  // ------------------------------------------------------------ lamp posts, trees, props
  const lamps = [];
  const P = parts.props || {};
  SITE.lampPosts.forEach(([xm, zm], i) => {
    const at = M(xm, zm);
    if (P.lampPost) lamps.push(P.lampPost(kit, at.x, at.z));
    else {
      kit.fill(at.x, 0, at.z, at.x, 5, at.z, 'iron');
      kit.lantern(at.x + 0.5, 6.5, at.z + 0.5);
    }
    kit.anchor(`lampPost${i}`, at.x, 0, at.z);
  });
  const rnd = mulberry32(seed ^ 77);
  const seaPines = [];
  const pineSpots = [[-36, -28], [-44, -8], [-6, -34], [40, -22]];
  pineSpots.forEach(([x, z], i) => {
    if (!land.isLand(x, z)) return;
    const g = land.ground(x, z);
    const f = typeof P.seaPine === 'function' ? P.seaPine : null;
    if (f) seaPines.push(f(liftedKit(kit, g), x, z, { seed: 3 + i, lean: 1.1, height: 10 - (i % 2) }));
  });
  [[-26, -30, 4], [30, -30, 5]].forEach(([x, z, sd]) => {
    if (!land.isLand(x, z)) return;
    const g = land.ground(x, z);
    trees.bush(liftedKit(kit, g), x, z, { seed: sd, color: 'leaf' });
  });
  if (typeof P.scatter === 'function') P.scatter(kit, land, option, rnd);

  // ------------------------------------------------------------ light, then the islets
  const islets = SITE.islets.map((spec) => {
    const built = buildIslet({ radius: spec.radius, seed: spec.seed, tree: 'none', fall: spec.name === 'beacon', top: spec.name === 'bell' ? 'stone' : 'moss', depthScale: 1.9 });
    const ik = built.kit;
    const isletMoving = {};
    if (typeof P.isletProps === 'function') P.isletProps(ik, spec.name, option, isletMoving);
    bakeLight(built.world);
    return { ...spec, world: built.world, kit: ik, mesh: null, fallBox: built.fallBox, moving: isletMoving };
  });
  bakeLight(world);

  const island = {
    world, kit, mesh: null, fall, fallBox: fall, petals: [], ground: land.ground, isLand: land.isLand, site: SITE, land, canal, islets, tower, option,
    lampPosts: lamps, seaPines, knoll: KN, cottageAt, boathouseAt, moving,
    finish(meshWorld) {
      const add = (w, k, mesh) => {
        for (const [x0, y0, z0, x1, y1, z1, color, o] of k.details) {
          const [warm, cool] = w.lightAt((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
          mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: o.emissive || 0, warm: o.emissive ? 1 : warm, cool });
        }
      };
      island.mesh = meshWorld(world);
      add(world, kit, island.mesh);
      for (const it of islets) {
        it.mesh = meshWorld(it.world);
        add(it.world, it.kit, it.mesh);
      }
      return island;
    },
  };
  if (typeof parts.meshWorld === 'function') island.finish(parts.meshWorld);
  return island;
}
