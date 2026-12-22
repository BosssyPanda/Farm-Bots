// Adapted from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/index.js), option B. Changes: D0, D1, D12, D13, D14, D18, D19, D22, D23, D24, D26.
// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads); the cursor is the
//     host's `input.pointer` (NDC) instead of a window listener; the result lists its scene `roots` and has `dispose()`. The sample's createWorld built the
//     island on the page: here that runs in the worker (build.mjs).
// D12: the camera poses, the screen text and the document title are not here: they are the scene's data (components/world/islands/archive-tower/blockyScene.ts).
// D13: a run's reply plays through the stage module (components/world/islands/archive-tower/archiveReplay.ts) on the Result Wall and the file tag
//      (stage.mjs), not through a scripted demo (the sample's createDemo was an inert placeholder).
// D14: the win's island half listens to the host's `run:win`: fireworks from the tower's spire, the golden wave, the presses stamping, the owl's wings, every
//      lantern flaring and the brief's flourish "The Great Filing" (the Index House's 20 drawers slide out in a wave, the loose pages swirl into the lantern
//      room, a wax seal thumps onto the Result Wall).
// D18: the owls, the clock's parts, the Index House's drawers and the press's platen are drawn through the batcher (../../batch.mjs).
// D19: option B only (the tower of stacked books, gold ink, dusk-free day opening); the sample's Option A code paths are not here.
// D22: the Press House's platen is a part that stamps every 4 s (build.mjs leaves it out of the blocks).
// D23: the tower's clock hands tick, its ribbon sways and its lamp's flame pulses (build.mjs leaves the parts out of the blocks); the Index House's
//      20 drawers are parts, one of which slides out 0.5 m every 3 to 5 s (build.mjs builds every drawer shut).
// D14b: the host sends no run:win under reduced motion (it pulls the camera back and Bossy cheers): the world reads Bossy's cheer rising then, and gilds the digits and shows the seal at once.
// D24: the island is still under reduced motion (the motion clock stops: owls, drawers, platen, smoke, bubbles, ravens, pages, ink, leaves, lamps).
// D28: the SQL floor (sqlFloor.mjs) and the island's ledger mesh. D26: the stage (stage.mjs) and the world's `wall`, `tag`, `seal`, `control` and `stand` for it; chimney smoke and the basin's bubbles.
//
// What the stage reads:
//   world.wall (Result Wall)   world.tag (file tag)   world.seal   world.control { bossyBusy }   world.stand  where Bossy hovers while a run plays (x, z in metres)

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { GeoBuilder, toGeometry } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { createBatcher } from '../../batch.mjs';
import { Particles, launchFirework, FIREWORK_PALETTES, srgb } from '../../shared/fx.mjs';
import { mulberry32, ease } from '../../shared/util.mjs';
import { buildCreature } from '../market/creatureKit.mjs';
import { OWL, OWLET } from './creatures.mjs';
import { TOWER_B_PARTS } from './buildings/towerBooks.mjs';
import { createArchiveLife } from './archiveLife.mjs';
import { createResultWall, createFileTag, createSeal } from './stage.mjs';
import { createSqlFloor } from './sqlFloor.mjs';

const BLOCK = 0.5;
const DRAWER_ROWS = 4;
const DRAWER_COLS = 5;
const DRAWER_OUT = 1.0; // blocks: 0.5 m, as the sample's open drawer
const PRESS_DROP = 0.4; // blocks the platen sinks to the bed
const STAMP_EVERY = 4;
const OWL_SCALE_TOWER = 1.4; // the sample's tower owl is drawn 1.4 times the adult's size (buildings/towerBooks.js)

// The plant cubes of bits.js lose their bottom face (nothing sees it): 10 triangles instead of 12 each.
function bitShape() {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const keep = [];
  const n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i += 3) if (n.getY(i) > -0.5) keep.push(i, i + 1, i + 2);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.getAttribute(name);
    const arr = new Float32Array(keep.length * a.itemSize);
    keep.forEach((src, dst) => { for (let c = 0; c < a.itemSize; c++) arr[dst * a.itemSize + c] = a.array[src * a.itemSize + c]; });
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  return out;
}

// Bottom faces ABOVE the island's underside (block y > 0) can only be seen from below, where the island is in the way: drop them.
function dropHiddenBottoms(geometry) {
  const idx = geometry.index;
  const n = geometry.getAttribute('normal');
  const p = geometry.getAttribute('position');
  const keep = [];
  for (let t = 0; t < idx.count; t += 3) {
    const a = idx.getX(t);
    if (n.getY(a) < -0.5 && p.getY(a) > 0.01) continue;
    keep.push(a, idx.getX(t + 1), idx.getX(t + 2));
  }
  geometry.setIndex(keep);
  return geometry;
}

const metresOf = (a) => new THREE.Vector3(a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK);

function boxesGeometry(boxes) {
  const b = new GeoBuilder();
  for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of boxes) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
  return b.build();
}

// One Index House drawer, in blocks around its front-face centre (the plan's anchor): the front, its pull and label card; and the tray that shows behind
// the front as it slides out (scaled in z by how far it is out).
const DRAWER_FRONT = [
  [-0.88, -0.72, 0, 0.88, 0.75, 0.22, 'plank'],
  [-0.55, 0.15, 0.22, 0.55, 0.3, 0.32, 'brass'],
  [-0.5, -0.52, 0.22, 0.5, -0.18, 0.29, 'parchment'],
  [-0.38, -0.46, 0.29, 0.38, -0.3, 0.33, 'ink_blue'],
];
const DRAWER_TRAY = [
  [-0.84, -0.7, 0, -0.68, 0.2, 1, 'plank'],
  [0.68, -0.7, 0, 0.84, 0.2, 1, 'plank'],
  [-0.84, -0.7, 0, 0.84, -0.56, 1, 'plank'],
  [-0.68, -0.56, 0, 0.68, 0.1, 1, 'parchment'],
  [-0.58, 0.1, 0.05, 0.58, 0.18, 0.9, 'oxblood'],
];
// The press's platen, in blocks around the anchor `pressHouse_platen` (build.mjs leaves it out; buildings/pressHouse.mjs D22).
const PLATEN = [
  [-0.75, -0.15, -0.55, 0.75, 0.15, 0.55, 'iron'],
  [-0.1, 0.15, -0.55, 0.1, 0.25, -0.35, 'iron'],
];

export function createArchiveWorld(ctx, input) {
  const { scene, tweens, timeline, camera, bus } = ctx;
  const before = new Set(scene.children);
  const materials = createMaterials();
  const island = input.island;
  const site = input.site;
  const A = island.anchors;
  const reduced = () => !!ctx.reducedMotion;
  ctx.field = { x0: -6, z0: 1, cols: 12, rows: 8 };

  const land = new THREE.Group();
  land.name = 'island';
  land.scale.setScalar(BLOCK);
  scene.add(land);
  const addMeshes = (part, parent) => {
    for (const [arrays, material, shadows] of [
      [part.solid, materials.block, true],
      [part.water, materials.water, false],
    ]) {
      if (!arrays) continue;
      const geometry = toGeometry(arrays);
      const mm = new THREE.Mesh(shadows ? dropHiddenBottoms(geometry) : geometry, material);
      mm.castShadow = shadows;
      mm.receiveShadow = shadows;
      if (!shadows) {
        mm.renderOrder = 3;
        mm.userData.noPick = true;
      }
      parent.add(mm);
    }
  };
  addMeshes(island, land);
  // D28: the Ledger Floor's file strips and table cells are their own mesh (plan.mjs D27), so a database task can hide them (sqlFloor.mjs).
  let ledgerMesh = null;
  if (site.ledger) {
    ledgerMesh = new THREE.Mesh(dropHiddenBottoms(toGeometry(site.ledger)), materials.block);
    ledgerMesh.castShadow = true;
    ledgerMesh.receiveShadow = true;
    land.add(ledgerMesh);
  }
  land.add(createGrowth(materials.bit, island.bits, island.light, bitShape()));

  const pools = {
    solid: new Particles(scene, 700),
    soft: new Particles(scene, 320, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const lifeIsland = { kit: { glows: island.glows, tealGlows: site.tealGlows, anchors: A }, hanging: site.hanging, crowns: site.crowns, fallBox: site.fall };
  const life = createArchiveLife({ scene, materials, island: lifeIsland, pools, option: 'B', still: reduced });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });
  const discMesh = sky.group.children.find((c) => c.isMesh && c.geometry && c.geometry.type === 'PlaneGeometry');

  // ---- Bossy hovers at the stage's north-west tile
  const bossyAt = A.bossy;
  const bossy = createBossy({ scene, materials, tweens, pools, start: [bossyAt[0] * BLOCK, 0, bossyAt[2] * BLOCK], reducedMotion: !!ctx.reducedMotion });

  // ---- the tower's movable parts (the clock's hands, the bookmark ribbon, the lamp's flame), drawn where build.mjs left them out
  const towerRoot = new THREE.Group();
  towerRoot.name = 'tower-parts';
  towerRoot.position.set(A.tower[0] * BLOCK, 0, A.tower[2] * BLOCK);
  scene.add(towerRoot);
  const tower = buildCreature({ parts: TOWER_B_PARTS() }, materials, { into: towerRoot, name: 'tower' });

  // ---- the owls: one adult on the tower ledge, two owlets on the Reading Hall ridge; heads turn to follow Bossy
  const castRoot = new THREE.Group();
  castRoot.name = 'archive-cast';
  scene.add(castRoot);
  const owls = { tower: null, owlets: [] };
  const turnClock = [];
  const placeOwl = (model, anchor, scale = 1) => {
    const a = A[anchor];
    if (!a) return null;
    const c = buildCreature(model, materials, { name: anchor, scale });
    c.group.position.set(a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK);
    castRoot.add(c.group);
    turnClock.push(1 + owls.owlets.length * 2.3 + (owls.tower ? 1.7 : 0));
    return { ...c, home: c.group.position.clone(), yaw: 0, look: 0, goal: 0, wings: 0, wingGoal: 0 };
  };
  owls.tower = placeOwl(OWL, 'owlPerch', OWL_SCALE_TOWER);
  for (const k of [0, 1]) {
    const o = placeOwl(OWLET, `readingHall_owlPerch${k}`);
    if (o) owls.owlets.push(o);
  }

  // ---- window glows for the Reading Hall and the tower (anchors from the building scripts)
  for (const [name, a] of Object.entries(A)) {
    if (name.startsWith('win_') || name === 'clockCentre') life.addGlow({ at: metresOf(a), size: name === 'clockCentre' ? 3.2 : 2.6 });
    if (name === 'spire') life.addGlow({ at: metresOf([a[0], a[1] - 1.2, a[2]]), size: 3.4, color: 0xffc860 });
  }

  // ---- the Index House's 20 drawers as parts: one slides out 0.5 m every 3 to 5 s; the win slides them all
  const drawerFront = boxesGeometry(DRAWER_FRONT);
  const drawerTray = boxesGeometry(DRAWER_TRAY);
  const drawersRoot = new THREE.Group();
  drawersRoot.name = 'index-drawers';
  scene.add(drawersRoot);
  const drawers = [];
  for (let r = 0; r < DRAWER_ROWS; r++) {
    for (let c = 0; c < DRAWER_COLS; c++) {
      const a = A[`indexHouse_drawer${r}_${c}`];
      if (!a) continue;
      const g = new THREE.Group();
      g.position.set(a[0] * BLOCK, a[1] * BLOCK, (a[2] + 0.3) * BLOCK); // the closed front's face: the plan's anchor is the frame plane, the front stands 0.3 block proud
      g.scale.setScalar(BLOCK);
      const slide = new THREE.Group();
      const front = new THREE.Mesh(drawerFront, materials.block);
      const tray = new THREE.Mesh(drawerTray, materials.block);
      for (const m of [front, tray]) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.noPick = true;
      }
      slide.add(front);
      g.add(slide, tray);
      drawersRoot.add(g);
      drawers.push({ g, slide, tray, r, c, out: 0 });
    }
  }
  const setDrawer = (d, out) => {
    d.out = out;
    d.g.visible = out > 0.002;
    d.slide.position.z = out * DRAWER_OUT;
    d.tray.scale.z = Math.max(0.001, out * DRAWER_OUT);
  };
  drawers.forEach((d) => setDrawer(d, 0));
  const restingDrawer = drawers.find((d) => d.r === 2 && d.c === 3) ?? drawers[0];
  if (restingDrawer) setDrawer(restingDrawer, 1); // as the sample: row 2, column 3 stands open

  // ---- the Press House's platen
  const platenAt = A.pressHouse_platen;
  const platen = new THREE.Mesh(boxesGeometry(PLATEN), materials.block);
  platen.castShadow = true;
  platen.userData.noPick = true;
  const platenG = new THREE.Group();
  platenG.scale.setScalar(BLOCK);
  const platenHome = platenAt ? metresOf(platenAt) : new THREE.Vector3();
  platenG.position.copy(platenHome);
  platenG.add(platen);
  scene.add(platenG);

  // ---- two islets, each its own group so it can bob
  const islets = input.islets.map((built, i) => {
    const at = built.at;
    const g = new THREE.Group();
    g.name = `islet-${i}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(built, inner);
    if (built.bits.length) inner.add(createGrowth(materials.bit, built.bits, built.light, bitShape()));
    g.add(inner);
    for (const p of site.isletGlows[i] ?? []) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.0 });
    for (const p of site.isletTealGlows[i] ?? []) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.2, color: 0x7fe3c8 });
    if (built.fallBox) {
      const fb = built.fallBox;
      life.addFall(fb.x0 * BLOCK, fb.x1 * BLOCK, fb.z0 * BLOCK, fb.z1 * BLOCK, -0.15, 14, g, at[1]);
    }
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  // ---- the lamp that sweeps the Ledger Floor once per 8 s (a soft glow on a moving anchor; it shows when the lamps are lit)
  const sweepG = new THREE.Group();
  sweepG.position.set(-6, 0.5, 5);
  scene.add(sweepG);
  life.addGlow({ parent: sweepG, at: new THREE.Vector3(0, 0, 0), size: 5.5, color: 0xffe2a0, power: 0.32 });

  // ---- the stage: the Result Wall, the file's tag and the wax seal
  const wall = createResultWall({ scene, materials });
  const tag = createFileTag({ scene, materials, anchors: A });
  const seal = createSeal({ scene, materials, anchors: A });
  // Bossy and the particle pools exist by now; the control object and the stand are made below, so the floor is made after them.
  const stageParts = [wall, tag, seal];

  const batcher = createBatcher([towerRoot, castRoot, drawersRoot, platenG], scene);

  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    bossy: bossy.position,
    stage: new THREE.Vector3(0, 0, 5),
    tower: metresOf(A.spire || [0, 32, -24]),
  });

  // Where Bossy hovers while a run plays: at the stage's south edge, in front of the gate.
  const stand = [0, 9.2];

  // ---- Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();
  // The stage module takes Bossy over while it plays: it sets this, and the cursor look rests.
  const control = { bossyBusy: false };

  // ---- D28: the SQL floor: the tables of a database task as block trays on the Ledger Floor (the stage module draws a view on it)
  const sqlFloor = createSqlFloor({ scene, materials, ledger: ledgerMesh, bossy, control, pools, bus, timeline });
  stageParts.push(sqlFloor);

  // ---- frame
  let envRef = null;
  let flash = 1;
  let mt = 0; // the motion clock: stops under reduced motion
  const wave = materials.shared.uWave.value;
  const fx = { windBoost: 0 };
  const rnd = mulberry32(0xa3c71);
  const smokeColor = srgb(0xe9e2d6);
  const bubbleColor = srgb(0xfff0b8);
  const chimneys = ['readingHall_chimney', 'scribeCottage_chimney', 'pressHouse_chimney'].filter((k) => A[k]).map((k) => metresOf(A[k]));
  const basin = A.basin ? metresOf(A.basin) : null;
  let smokeClock = 0;
  let bubbleClock = 0;
  let drawerClock = 3;
  let ambientDrawer = null;
  let stampAt = 2;
  let stamp = null; // { t0 } while the platen is on its way down and up
  let filing = false; // the win's drawer wave is under way: the ambient drawer rests
  let cheerBefore = 0; // Bossy's cheer, to see the win under reduced motion (the host sends no run:win then; it only pulls the camera back and cheers)

  // The platen: down in 0.1 s, held 0.08 s, up in 0.35 s.
  const platenDrop = (k) => (k < 0.1 ? k / 0.1 : k < 0.18 ? 1 : Math.max(0, 1 - (k - 0.18) / 0.35));
  const startStamp = () => {
    stamp = { t0: mt };
  };

  // A drawer slides to `to` (0 or 1) in `seconds`; the tween writes through setDrawer.
  const slideDrawer = (d, to, seconds, delay = 0) => {
    const o = { v: d.out };
    return tweens.to(o, { v: to }, { duration: seconds, delay, ease: ease.inOutSine, onUpdate: () => setDrawer(d, o.v) });
  };

  // D14: the win moment's island half. The host emits run:win on a pass (blockyVictory.ts), then loops Bossy 0.6 s later.
  const resetWin = () => {
    filing = false;
    life.swirl(false);
    seal.rest();
    for (const o of [owls.tower, ...owls.owlets]) if (o) o.wingGoal = 0;
    for (const d of drawers) if (d !== restingDrawer && d.out > 0) setDrawer(d, 0);
  };
  bus.on('run:win', () => {
    const calm = reduced();
    wall.gild();
    if (calm) {
      seal.thump(true);
      return;
    }
    // fireworks from the tower's spire: seven over four seconds
    const spire = metresOf(A.spire);
    for (let i = 0; i < 7; i++) {
      const apex = new THREE.Vector3(-20 + rnd() * 40, 18 + rnd() * 9, -20 + rnd() * 26);
      timeline.at(0.2 + i * 0.57, () => {
        launchFirework({
          glow: pools.glow,
          at: (d, fn) => timeline.at(d, fn),
          from: spire,
          apex,
          palette: FIREWORK_PALETTES[i % FIREWORK_PALETTES.length],
          rnd,
          onBurst: () => {
            ctx.rig.addTrauma(0.22);
            flash = Math.max(flash, 1.5);
          },
        });
      });
    }
    // the golden wave across the whole island from the tower's foot
    timeline.at(0.1, () => {
      const c = metresOf(A.tower);
      wave.set(c.x, c.z, 0, 1);
      tweens.to(wave, { z: 60 }, { duration: 2.8, ease: ease.outCubic });
      tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 2.1, ease: ease.linear });
    });
    // every lantern flares and every window flashes on
    const o = { v: 1 };
    tweens.to(o, { v: 2.6 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (flash = o.v) });
    tweens.to(o, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (flash = o.v) });
    life.flare(1);
    // the press stamps three times, the owl spreads its wings
    for (let i = 0; i < 3; i++) timeline.at(0.3 + i * 0.6, startStamp);
    timeline.at(0.5, () => { if (owls.tower) owls.tower.wingGoal = 1; });
    timeline.at(2.4, () => { if (owls.tower) owls.tower.wingGoal = 0; });
    // The Great Filing: the drawers slide out bottom to top in 2.4 s, the pages swirl into the lantern room, the seal thumps onto the wall
    filing = true;
    if (ambientDrawer) ambientDrawer = null;
    for (const d of drawers) if (d !== restingDrawer) slideDrawer(d, 1, 0.5, 0.4 + (d.r / (DRAWER_ROWS - 1)) * 1.9 + d.c * 0.02);
    timeline.at(0.8, () => life.swirl(true));
    timeline.at(3.0, () => seal.thump(false));
    timeline.at(4.4, () => {
      life.swirl(false);
      for (const d of drawers) if (d !== restingDrawer && d.out > 0) slideDrawer(d, 0, 0.8, (DRAWER_ROWS - 1 - d.r) * 0.1);
      timeline.at(1.6, () => { filing = false; });
    });
  });
  bus.on('run:start', () => {
    resetWin();
  });

  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    if (discMesh && env.discPower < 0.01) discMesh.visible = false;
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind + fx.windBoost;
  }

  const target = new THREE.Vector3();
  function turnOwls(dt, t) {
    const list = [owls.tower, ...owls.owlets].filter(Boolean);
    list.forEach((o, i) => {
      turnClock[i] -= dt;
      const to = target.copy(bossy.position).sub(o.group.position);
      const want = Math.atan2(to.x, to.z) - o.yaw;
      if (turnClock[i] <= 0) {
        // every 5 to 9 s the head swings to Bossy (or, now and then, away), then eases
        o.goal = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(want), Math.cos(want)))) * (Math.sin(t * 0.3 + i * 4) > 0.55 ? -0.6 : 1);
        turnClock[i] = 5 + ((i * 7 + Math.floor(t)) % 5) * 0.9;
      }
      o.look += (o.goal - o.look) * Math.min(1, dt * 4);
      if (o.parts.head) o.parts.head.rotation.y = o.look;
      o.wings += (o.wingGoal - o.wings) * Math.min(1, dt * 5);
      if (o.parts.wingL) o.parts.wingL.rotation.z = 1.3 * o.wings;
      if (o.parts.wingR) o.parts.wingR.rotation.z = -1.3 * o.wings;
    });
  }

  function ambient(dt, t) {
    // the clock ticks once a second; the ribbon sways; the lamp's flame breathes
    const hands = tower.parts;
    if (hands.minuteHand) hands.minuteHand.rotation.z = -(Math.floor(t) / 60) * Math.PI * 2;
    if (hands.hourHand) hands.hourHand.rotation.z = -(Math.floor(t) / 720) * Math.PI * 2;
    if (hands.ribbon) hands.ribbon.rotation.z = Math.sin(t * 0.9) * 0.07;
    if (hands.lampGlow) hands.lampGlow.scale.setScalar(1 + 0.14 * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 7.3));
    // one Index House drawer slides out every 3 to 5 s
    drawerClock -= dt;
    if (drawerClock <= 0 && !filing) {
      drawerClock = 3 + rnd() * 2;
      if (ambientDrawer) slideDrawer(ambientDrawer, 0, 0.5);
      const next = drawers[Math.floor(rnd() * drawers.length)];
      ambientDrawer = next === restingDrawer ? null : next;
      if (restingDrawer && next !== restingDrawer && restingDrawer.out > 0) slideDrawer(restingDrawer, 0, 0.5);
      if (ambientDrawer) slideDrawer(ambientDrawer, 1, 0.5);
    }
    // the press stamps every 4 s
    if (t >= stampAt) {
      stampAt = t + STAMP_EVERY;
      startStamp();
    }
    // chimney smoke and the basin's bubbles
    smokeClock += dt;
    if (smokeClock > 0.55) {
      smokeClock = 0;
      for (const c of chimneys) {
        pools.soft.spawn({
          x: c.x + (rnd() - 0.5) * 0.3, y: c.y, z: c.z + (rnd() - 0.5) * 0.3,
          vx: 0.25 + rnd() * 0.2, vy: 0.55 + rnd() * 0.25, vz: (rnd() - 0.5) * 0.2,
          life: 3.2, size: 0.3, endSize: 1.1, color: smokeColor, fadeIn: 0.4, drag: 0.5,
        });
      }
    }
    bubbleClock += dt;
    if (basin && bubbleClock > 0.45) {
      bubbleClock = 0;
      pools.soft.spawn({
        x: basin.x + (rnd() - 0.5) * 5.5, y: -0.1, z: basin.z + (rnd() - 0.5) * 3.2,
        vx: 0, vy: 0.5 + rnd() * 0.3, vz: 0,
        life: 1.1, size: 0.14, endSize: 0.05, color: bubbleColor, fadeIn: 0.1,
      });
    }
    sweepG.position.x = -6 + ((t % 8) / 8) * 12;
  }

  function update(dt, t) {
    materials.shared.uTime.value = t;
    if (flash > 1) flash = Math.max(1, flash - dt * 1.2);
    if (envRef) materials.shared.uEmissiveGain.value = (envRef.emissive + 0.6 * (flash - 1)) * flash;
    if (input.pointer.seen && !ctx.demo?.running && !control.bossyBusy) {
      ray.setFromCamera(pointer.set(input.pointer.x, input.pointer.y), camera);
      if (ray.ray.intersectPlane(groundPlane, lookPoint)) bossy.lookAt(lookPoint);
    } else {
      bossy.lookAt(null);
    }
    bossy.update(dt, t);
    const still = reduced();
    // D14: under reduced motion the win is Bossy's cheer rising: the cream digits turn gold and the seal is on the wall at once
    const cheer = bossy.state.cheer;
    if (still && cheerBefore < 0.5 && cheer >= 0.5) {
      wall.gild();
      seal.thump(true);
    }
    cheerBefore = cheer;
    if (!still) mt += dt;
    if (!still) {
      turnOwls(dt, mt);
      ambient(dt, mt);
    }
    // the platen's stroke
    if (stamp !== null) {
      const k = (mt - stamp.t0) / 0.8;
      if (k >= 1) {
        stamp = null;
        platenG.position.y = platenHome.y;
      } else platenG.position.y = platenHome.y - platenDrop(k) * PRESS_DROP * BLOCK;
    }
    for (const part of stageParts) part.update(dt);
    batcher.update();
    life.update(dt, t, ctx.env);
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    if (!still) for (const it of islets) it.g.position.y = it.baseY + Math.sin(mt * 0.45 + it.phase) * 0.28;
  }

  const world = {
    name: 'Archive Tower',
    bossy,
    life,
    island,
    materials,
    wall,
    tag,
    seal,
    owls,
    pools,
    fx,
    control,
    stand,
    sqlFloor,
    islets,
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    dispose() {
      sqlFloor.dispose();
      batcher.dispose();
      for (const root of world.roots) root.removeFromParent();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        'clutter props': site.clutter,
        'hanging lamps': site.hanging.length,
        'lantern glows': life.counts.glows(),
        'loose pages': life.counts.pages,
        ravens: life.counts.ravens,
        owls: (owls.tower ? 1 : 0) + owls.owlets.length,
        'index drawers': drawers.length,
        clouds: sky.clouds,
        'cloud blocks': sky.cloudCount,
        bossy: 1,
        'block colours': BLOCK_NAMES.length - 1,
        'small plant cubes': island.bits.length,
      };
    },
  };
  world.roots = scene.children.filter((child) => !before.has(child));
  return world;
}
