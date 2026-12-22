// Adapted from the founder-approved look sample (look-samples commit 9f34654, blocky/islands/windmill/index.js). Changes: D0, D1, D12, D14, D15, D18, D20, D21, D22.
// To re-sync: copy the sample's index.js again and re-apply the named changes.
// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads); the cursor
//     is the host's `input.pointer` (NDC) instead of a window listener; the result lists its scene `roots` and has `dispose()`. The sample's
//     createWorld built the island on the page: here that runs in the worker (build.mjs). Only the picked look (the brick tower mill, "A")
//     is here; the sample's twin-sail option is not ported.
// D12: the camera poses, the screen text and the document title are not here: they are the scene's data (components/world/islands/windmill-works/blockyScene.ts).
// D14: the win moment's island half (fireworks from the tower cap, a golden wave, the sails' three turns, the forge's roar, the wheel, the
//      geese, every window, Sail Lights) listens to the host's `run:win`; `celebrate(reduced)` is the same moment for reduced motion, as a still
//      version (no spin, no fireworks; the windows and the 24 sail lanterns light at once). The stage calls it, since the host emits no bus
//      event under reduced motion.
// D15: the world exposes `stand` (where Bossy stands for his victory loop).
// D18: the cast and the Mill Floor's parts are drawn through the batcher (../../batch.mjs): meshes that share a geometry and a material
//      become one instanced draw, with the same look.
// D20: the movable models (tower parts, wheel, cat, geese, mice) come lit from the worker (partsLight.mjs).
// D21: the Mill Floor's parts move (moveStage.mjs); the sails answer to `control.sailLoad` (the run's queue, up to one turn per 5 s).
// D22: the water wheel turns faster in the win; `ctx.field` is the Mill Floor's tile grid.
//
// What the stage reads:  world.stage (moveStage.mjs)   world.landmark { parts, root, hub }   world.critters   world.control { bossyBusy, sailLoad }

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { toGeometry } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { Particles, launchFirework } from '../../shared/fx.mjs';
import { mulberry32, noise2, ease } from '../../shared/util.mjs';
import { createBatcher } from '../../batch.mjs';
import { createWindmillLife } from './windmillLife.mjs';
import { createCreatureLife } from './creatureLife.mjs';
import { createModelParts, turnOf } from './parts.mjs';
import { createMoveStage } from './moveStage.mjs';
import { SAIL_REST, CLOCK_REST, HUB, SAIL_LAMPS } from './buildings/towermill.mjs';

const BLOCK = 0.5;
/** Where Bossy hovers at the Mill Floor's north-west tile (the sample's anchor `bossy`, in metres). */
const BOSSY_AT = (A) => [A.bossy[0] * BLOCK, 0, A.bossy[2] * BLOCK];
/** Where he stands for his victory loop: the middle of the Mill Floor. */
const WIN_STAND = [0, 5];
const SAIL_WIDTH = 1.9;
const FIREWORKS = [
  [0x8fa6ff, 0xe0e6ff],
  [0xffd27a, 0xfff2c4],
  [0xff9a5a, 0xffe2a0],
];

// the plant cube without its bottom face (nothing ever sees it)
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

export function createWindmillWorld(ctx, input) {
  const { scene, tweens, camera, bus, timeline } = ctx;
  const before = new Set(scene.children);
  const materials = createMaterials();
  const island = input.island;
  const site = input.site;
  const A = island.anchors;
  const reducedAtStart = !!ctx.reducedMotion;
  ctx.field = { x0: -7, z0: 1, cols: 14, rows: 8 };

  const land = new THREE.Group();
  land.name = 'island';
  land.scale.setScalar(BLOCK);
  scene.add(land);
  const shape = bitShape();
  // Bottom faces ABOVE the island's underside can only be seen from below, where the island is in the way: drop them (as Harbor does).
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
  const addMeshes = (part, parent) => {
    for (const [arrays, material, shadows] of [
      [part.solid, materials.block, true],
      [part.water, materials.water, false],
    ]) {
      if (!arrays) continue;
      const geometry = toGeometry(arrays);
      const m = new THREE.Mesh(shadows ? dropHiddenBottoms(geometry) : geometry, material);
      m.castShadow = shadows;
      m.receiveShadow = shadows;
      if (!shadows) {
        m.renderOrder = 3;
        m.userData.noPick = true;
      }
      parent.add(m);
    }
  };
  addMeshes(island, land);
  land.add(createGrowth(materials.bit, island.bits, island.light, shape));

  const pools = {
    solid: new Particles(scene, 700),
    soft: new Particles(scene, 420, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const lifeIsland = { kit: { anchors: A, glows: island.glows }, fallBox: site.fall, chimneys: site.chimneys, sparks: site.sparks };
  const life = createWindmillLife({ scene, materials, island: lifeIsland, pools });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });
  // "No sun disc": the preset says discPower 0 (dusk) and the picture keeps the dome's glow only
  const discMesh = sky.group.children.find((c) => c.isMesh && c.geometry && c.geometry.type === 'PlaneGeometry');

  const bossy = createBossy({ scene, materials, tweens, pools, start: BOSSY_AT(A), reducedMotion: reducedAtStart });

  // ---- the landmark's movable parts at rest, turning on the wind: hub, sail0..5 (one wheel), fantail, gears, clock hands
  const origin = site.towerOrigin;
  const rest = {};
  const wheelParts = [];
  for (const name of Object.keys(site.lit.landmark)) {
    const m = /^sail(\d+)$/.exec(name);
    if (m) { rest[name] = { axis: 'z', deg: SAIL_REST[+m[1]] }; wheelParts.push(name); }
    else if (name === 'hub') { rest[name] = { axis: 'z', deg: 0 }; wheelParts.push(name); }
  }
  rest.clockHour = { axis: 'z', deg: CLOCK_REST.hour };
  rest.clockMinute = { axis: 'z', deg: CLOCK_REST.minute };
  const built = createModelParts({ scene, materials, lit: site.lit.landmark, origin, rest });
  const landmark = { parts: built.parts, root: built.root, hub: new THREE.Vector3(origin[0] + HUB[0], origin[1] + HUB[1], origin[2] + HUB[2]) };
  const spin = { wheel: wheelParts.map((name) => ({ g: built.parts[name], deg: rest[name].deg })), fantail: built.parts.fantail, hand: { g: built.parts.clockMinute, deg: rest.clockMinute.deg }, gears: [] };
  if (built.parts.gearA) spin.gears.push({ g: built.parts.gearA, k: 1 });
  if (built.parts.gearB) spin.gears.push({ g: built.parts.gearB, k: -14 / 9 });

  // ---- the water wheel at the race (axle along z); the sample's own lit wheel
  const wheel = createModelParts({ scene, materials, lit: site.lit.wheel, origin: [A.wheel[0] * BLOCK, A.wheel[1] * BLOCK, A.wheel[2] * BLOCK] });
  const wheelGroup = wheel.parts.wheel;

  // ---- the mill cat, the geese and the mice
  const critters = createCreatureLife({ scene, materials, lit: site.lit, perch: A.catPerch });

  // ---- the Mill Floor's movable parts
  const stage = createMoveStage({ scene, materials, light: site.stageLight });

  const batcher = createBatcher([stage.root, critters.cat.sit.root, critters.cat.stretch.root, ...critters.geese.flatMap((g) => [g.root, g.flap.root]), ...critters.mice.map((m) => m.root)], scene);

  // ---- lantern glows for the lights that are parts, and the tower's windows
  const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  for (const key of Object.keys(A)) {
    if (/^(doorLamp\d|galleryLamp\d|gearLamp)$/.test(key)) life.addGlow({ at: v3(A[key]).multiplyScalar(BLOCK), size: 2.2 });
  }
  if (A.door) life.addGlow({ at: v3(A.door).multiplyScalar(BLOCK).add(new THREE.Vector3(0, 0.4, 1.0)), size: 3.2, power: 0.8 });

  // Sail Lights (the island's win flourish): 24 lanterns on the six sails, dark until the win; they ride on the sails' groups
  const sailLamps = [];
  for (let k = 0; k < 6; k += 1) {
    const g = built.parts[`sail${k}`];
    if (!g) continue;
    SAIL_LAMPS.forEach((y) => {
      sailLamps.push(life.addGlow({ parent: g, at: new THREE.Vector3(SAIL_WIDTH + 0.16, y, 0.05), size: 1.7, color: 0xffd27a, power: 0 }));
    });
  }

  // ---- two islets, each its own group so it can bob. D1: built in the island worker, at the sample's places.
  const islets = input.islets.map((builtIslet, i) => {
    const at = builtIslet.at;
    const g = new THREE.Group();
    g.name = `islet-${i}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(builtIslet, inner);
    if (builtIslet.bits.length) inner.add(createGrowth(materials.bit, builtIslet.bits, builtIslet.light, shape));
    g.add(inner);
    for (const p of site.isletGlows[i] || []) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.4, color: 0xff8a3a });
    scene.add(g);
    return { g, baseY: g.position.y, phase: i * 2.1 };
  });

  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    bossy: bossy.position,
    windmillHub: landmark.hub,
    barnRoof: new THREE.Vector3(origin[0], origin[1] + 15, origin[2]),
    stage: v3(A.stage).multiplyScalar(BLOCK),
  });

  // Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();

  // The stage module (or the dev demo) takes Bossy over while it plays: it sets this, and the cursor look rests.
  // sailLoad (0..1) is the run's queue: the sails speed up to one turn per 5 s with it and ease back when it falls to 0.
  const control = { bossyBusy: false, sailLoad: 0 };
  const fx = { windBoost: 0 };
  const wave = materials.shared.uWave.value;
  let flash = 1;
  let clockNow = 0;
  let winUntil = -1;
  let shownLoad = 0;
  let lightsStart = -1;
  let lightsStill = false;
  const rnd = mulberry32(20261222 ^ 0x4d2f);

  function lightsOff() {
    lightsStart = -1;
    lightsStill = false;
    for (const lamp of sailLamps) life.setGlowPower(lamp, 0);
  }

  /** The win's island half. `reduced`: the still version (windows and sail lanterns lit at once; nothing spins, flies or bursts). */
  function celebrate(reduced) {
    winUntil = clockNow + (reduced ? 4 : 6.5);
    if (reduced) {
      flash = 1.8;
      lightsStill = true;
      lightsStart = clockNow;
      for (const lamp of sailLamps) life.setGlowPower(lamp, 1);
      return;
    }
    // seven fireworks from the tower cap in indigo, brass and ember
    const from = ctx.points.barnRoof;
    for (let i = 0; i < 7; i++) {
      const apex = new THREE.Vector3(origin[0] - 18 + rnd() * 36, 17 + rnd() * 9, origin[2] - 9 + rnd() * 16);
      timeline.at(0.3 + i * 0.57, () => {
        ctx.audio.play('firework');
        launchFirework({
          glow: pools.glow,
          at: (d, fn) => timeline.at(d, fn),
          from,
          apex,
          palette: FIREWORKS[i % FIREWORKS.length],
          rnd,
          onBurst: () => {
            if (ctx.rig) ctx.rig.addTrauma(0.22);
            flash = Math.max(flash, 1.5);
          },
        });
      });
    }
    // a golden wave across the whole island, from the Mill Floor
    timeline.at(0.2, () => {
      wave.set(0, 5, 0, 1);
      tweens.to(wave, { z: 56 }, { duration: 2.6, ease: ease.outCubic });
      tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9, ease: ease.linear });
    });
    // every window flashes on
    const o = { v: 1 };
    tweens.to(o, { v: 2.6 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (flash = o.v) });
    tweens.to(o, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (flash = o.v) });
    // the forge roars, the geese flap, the 24 sail lanterns light in sequence over 4 s
    const roar = { v: 0 };
    tweens.to(roar, { v: 1 }, { duration: 0.6, ease: ease.outCubic, onUpdate: () => (life.fx.roar = roar.v) });
    tweens.to(roar, { v: 0 }, { duration: 1.5, delay: 4.2, ease: ease.inOutSine, onUpdate: () => (life.fx.roar = roar.v) });
    critters.flap(true);
    timeline.at(5.5, () => critters.flap(false));
    lightsStart = clockNow + 0.6;
    life.flourPuff();
    for (let i = 0; i < 4; i += 1) timeline.at(0.4 + i * 0.35, () => life.flourPuff());
  }

  bus.on('run:win', () => {
    celebrate(false);
    bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6);
    tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 });
  });
  bus.on('run:start', () => {
    winUntil = -1;
    critters.flap(false);
    lightsOff();
    life.fx.roar = 0;
  });

  let envRef = null;
  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    if (discMesh && env.discPower < 0.01) discMesh.visible = false;
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind + fx.windBoost;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night * 0.4;
  }

  const turn = { main: 0 };
  let handTurn = 0;
  const SAIL_LIGHT_SECONDS = 4;
  function update(dt, t) {
    clockNow = t;
    materials.shared.uTime.value = t;
    if (envRef) materials.shared.uEmissiveGain.value = (envRef.emissive + 0.6 * (flash - 1)) * flash;
    flash = Math.max(1, flash - dt * 1.2);
    if (input.pointer.seen && !ctx.demo?.running && !control.bossyBusy) {
      ray.setFromCamera(pointer.set(input.pointer.x, input.pointer.y), camera);
      if (ray.ray.intersectPlane(groundPlane, lookPoint)) bossy.lookAt(lookPoint);
    } else {
      bossy.lookAt(null);
    }
    bossy.update(dt, t);
    life.update(dt, t, ctx.env);
    critters.update(dt, t);
    stage.update?.(dt, t);
    batcher.update();
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;
    // the sails turn on the wind: 8 to 16 s a turn (brief section 6), 1 turn per 5 s with a full queue, 2 s a turn in the win's three turns
    shownLoad += (Math.min(Math.max(control.sailLoad, 0), 1) - shownLoad) * Math.min(1, dt * 2.2);
    const winning = t < winUntil && !lightsStill;
    if (!ctx.reducedMotion) {
      const gust = 0.5 + 0.5 * noise2(t * 0.09, 7.7);
      let spt = 16 - 8 * gust;
      spt = spt + (5 - spt) * shownLoad;
      if (winning) spt = Math.min(spt, 2.2);
      turn.main = (turn.main + (dt * 360) / spt) % 360;
      for (const s of spin.wheel) s.g.rotation.z = turnOf('z', s.deg + turn.main);
      if (spin.fantail) spin.fantail.rotation.x -= dt * 2.4 * (0.6 + gust);
      for (const gear of spin.gears) gear.g.rotation.z += dt * 0.5 * gear.k;
      handTurn += dt;
      if (spin.hand.g) spin.hand.g.rotation.z = turnOf('z', spin.hand.deg + handTurn * (360 / 600));
      if (wheelGroup) wheelGroup.rotation.z -= (dt * Math.PI * 2) / (winning ? 3 : 8); // 1 turn per 8 s (3 s in the win)
    }
    // Sail Lights: lamp n lights at n / 24 of 4 s and fades 1.2 s after the win's end
    if (lightsStart >= 0 && !lightsStill) {
      const k = (t - lightsStart) / SAIL_LIGHT_SECONDS;
      sailLamps.forEach((lamp, n) => {
        const on = k * sailLamps.length > n ? 1 : 0;
        const fade = t > winUntil ? Math.max(0, 1 - (t - winUntil) / 1.2) : 1;
        life.setGlowPower(lamp, on * fade);
      });
      if (t > winUntil + 1.2) lightsOff();
    } else if (lightsStill && t > winUntil) lightsOff();
    fx.windBoost += ((winning ? 0.7 : 0) - fx.windBoost) * Math.min(1, dt * 3);
  }

  const world = {
    name: 'Windmill Works',
    bossy,
    life,
    island,
    materials,
    stage,
    landmark,
    critters,
    pools,
    fx,
    control,
    stand: WIN_STAND,
    celebrate,
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    async createDemo() {
      throw new Error('Windmill Works has no scripted demo: its runs play the engine\'s real frames');
    },
    dispose() {
      batcher.dispose();
      for (const root of world.roots) root.removeFromParent();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        'landmark parts': Object.keys(landmark.parts).length,
        'lantern glows': life.counts.glows(),
        'rain streaks': life.counts.rain,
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
