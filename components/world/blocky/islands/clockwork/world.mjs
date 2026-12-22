// Adapted from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/index.js, option B only). Changes: D0, D1, D12, D14, D15, D18, CW2, CW3, CW4, CW5, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the sample's index.js again and re-apply the named changes.
// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads);
//     the cursor is the host's `input.pointer` (NDC) instead of a window listener; the result lists its scene `roots` and has `dispose()`.
//     The sample's createWorld built the island on the page: here that runs in the worker (components/world/islands/clockwork-workshop/blockyBuild.ts).
// D12: the camera poses, the screen text and the document title are not here: they are the scene's data (blockyScene.ts).
// D14: the win moment's island half listens to the host's `run:win` (seven fireworks from the chimney, the golden wave, the gears at four
//      times the speed for four seconds, the mice scatter, the lamps flash, forty small brass gears tumble from the mill's top).
// D15: the world exposes `stand` (where Bossy stands for his victory loop).
// D18: the movable parts are drawn through the batcher (../../batch.mjs): meshes that share a geometry and a material become one instanced draw.
// CW2: option A (the Gear Tower) is not ported: the mill is the only landmark, so the sample's option switch and its dynamic imports are gone.
// CW3: the sample's inert createDemo is dropped; a run plays through the stage module (components/world/islands/clockwork-workshop/clockworkReplay.ts).
// CW4: the brief's motion the sample leaves still: the foundry's belt carries its five parts at 0.5 m/s, the six wind-up mice run 3 s,
//      wind down 4 s and are rewound by Bossy within 2 m (or by the foreman after eight seconds' rest), the lit windows flicker 4 percent.
//      Reduced motion (`ctx.reducedMotion`, read when the world is made): every one of these stops, and no smoke, steam or spark spawns.
//
// What the stage reads:   world.stage { machines[12], goldPlates[12], counter }   world.control   world.parts

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { toGeometry, meshWorld, GeoBuilder } from '../../voxels.mjs';
import { VoxelWorld, createKit, BLOCK_NAMES } from '../../grid.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { createBatcher } from '../../batch.mjs';
import { Particles, launchFirework, srgb } from '../../shared/fx.mjs';
import { mulberry32, ease } from '../../shared/util.mjs';
import { createClockworkLife } from './clockworkLife.mjs';
import { gearXY } from './kitUtil.mjs';
import { millModel } from './buildings/gearMill.mjs';
import { buildCreature } from '../market/creatureKit.mjs';
import { mouseModel, MOUSE_POSES } from './creatures.mjs';
import { createClockworkStage, STRIP } from './stage.mjs';

const BLOCK = 0.5;
const DEG = Math.PI / 180;
/** Where Bossy waits at the strip's west end, and where he stands for his victory loop (the bed's middle). */
const BOSSY_START = [-6.9, 0, 1.5]; // CW5: west of the parking strip (its first plate stands at x -5.5), so Bossy never covers a machine
const WIN_STAND = [0, 5.2];
/** The foundry's belt parts: offset along the belt in blocks, and colour (foundry.js, before CW1). */
const BELT_PARTS = [[3, 'steel'], [7, 'copper_cw'], [11, 'brass'], [15, 'steel_blue'], [19, 'copper_cw']];
const BELT_LENGTH = 22; // blocks; one block a second is 0.5 m/s
const FIREWORKS = [
  [0xc9a04a, 0xffe2a0], // brass
  [0xff9a4a, 0xffd0a0], // forge orange
  [0x4fa08b, 0xb8f0dc], // verdigris
];

// A small block model (gear, cart) drawn through the same mesher as the island; returns a Group scaled to metres, origin = block (0,0,0).
function miniModel(materials, size, draw) {
  const world = new VoxelWorld([-size, -size, -size], [size, size, size]);
  const kit = createKit(world, 3);
  draw(kit);
  const mesh = meshWorld(world);
  for (const [x0, y0, z0, x1, y1, z1, color, o] of kit.details) mesh.solid.box(x0, y0, z0, x1, y1, z1, color, { emissive: o.emissive || 0, warm: o.emissive ? 1 : 0, cool: 0 });
  const g = new THREE.Group();
  g.scale.setScalar(BLOCK);
  if (!mesh.solid.empty) {
    const m = new THREE.Mesh(mesh.solid.build(), materials.block);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.noPick = true;
    g.add(m);
  }
  return g;
}

export function createClockworkWorld(ctx, input) {
  const { scene, tweens, camera: cam, bus, timeline } = ctx;
  const before = new Set(scene.children);
  const still = !!ctx.reducedMotion;
  const materials = createMaterials();
  const island = input.island;
  const site = input.site;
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
      const m = new THREE.Mesh(toGeometry(arrays), material);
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
  land.add(createGrowth(materials.bit, island.bits, island.light));

  const pools = {
    solid: new Particles(scene, 700),
    soft: new Particles(scene, 420, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const A = island.anchors;
  const lifeIsland = {
    kit: { anchors: A, glows: island.glows },
    fallBox: null,
    slag: site.slag,
    slagBox: site.slagBox,
    pipeEnd: site.pipeEnd,
    buoyLamps: [],
  };
  const life = createClockworkLife({ scene, materials, island: lifeIsland, pools, option: 'B' });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });
  const bossy = createBossy({ scene, materials, tweens, pools, start: BOSSY_START, reducedMotion: still });

  const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const mv = (a) => v3(a).multiplyScalar(BLOCK);

  const gearModel = (r, c1, c2, teeth, depth = 2) => {
    const spin = new THREE.Group();
    const inner = miniModel(materials, Math.ceil(r) + 4, (k) => gearXY(k, 0, 0, 0, r, c1, { teeth, hubName: c2, depth, spokes: 4, toothName: c1 }));
    inner.position.z = -depth * 0.5 * BLOCK;
    spin.add(inner);
    return spin;
  };
  const parts = { mill: null, cog2: null, mice: [], cart: null, hangingGears: [], isletGear: null, belt: [] };

  // ---- the mill's movable parts: the giant cog on the south wall and the waterwheel on the east end --------------------------------------
  const lm = A.landmark ? mv(A.landmark) : new THREE.Vector3(-2, 0, -13);
  {
    const t = buildCreature(millModel(), materials, { name: 'mill-parts' });
    t.group.position.set(lm.x, site.landmarkLift * BLOCK, lm.z);
    scene.add(t.group);
    parts.mill = t;
    if (A.cogCentre) life.addGlow({ at: mv(A.cogCentre).add(new THREE.Vector3(0, 0, 0.6)), size: 8.5, color: 0xff9a4a, power: 0.8 });
    if (A.forgeArch) life.addGlow({ at: mv(A.forgeArch).add(new THREE.Vector3(0, 0, 0.7)), size: 4.2, color: 0xff8a2a, power: 0.9 });
    // a second, meshed 2.5 m cog low on the west side of the big one: it turns the other way, 2.5 times as fast (8 teeth to 20)
    if (A.cogCentre) {
      const c2 = gearModel(2.5, 'brass', 'iron', 8);
      c2.position.copy(mv(A.cogCentre)).add(new THREE.Vector3(3.0, -2.9, 0));
      scene.add(c2);
      parts.cog2 = c2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.7), new THREE.MeshStandardMaterial({ color: 0x3a3f46, roughness: 0.8 }));
      arm.position.copy(c2.position).add(new THREE.Vector3(0, 0, -0.3));
      scene.add(arm);
    }
    if (A.furnace) life.addGlow({ at: mv(A.furnace).add(new THREE.Vector3(0, 0, 0.7)), size: 3.4, color: 0xff7a22, power: 0.8 });
    if (A.chimneyTop) life.addGlow({ at: mv(A.chimneyTop).add(new THREE.Vector3(0, -0.3, 0)), size: 3.2, color: 0xff8a2a, power: 0.9 });
  }

  // ---- hanging gears under the island, the islet gear, the rail cart: small block models -----------------------------------------------
  site.hangingGears.forEach((hg, i) => {
    const g = gearModel(hg.r, i ? 'copper_cw' : 'brass', 'iron', 10);
    g.position.set((hg.x + 0.5) * BLOCK, (hg.y + 0.5) * BLOCK, (hg.z + 0.5) * BLOCK);
    scene.add(g);
    parts.hangingGears.push({ g, dir: hg.dir });
  });
  {
    const cart = miniModel(materials, 6, (k) => {
      k.fill(-3, 1, -1, 2, 1, 0, 'steel_blue');
      k.fill(-3, 2, -1, -3, 3, 0, 'steel_blue');
      k.fill(2, 2, -1, 2, 3, 0, 'steel_blue');
      k.fill(-3, 2, -1, 2, 2, -1, 'steel_blue');
      k.fill(-3, 2, 0, 2, 2, 0, 'steel_blue');
      k.fill(-2, 2, -1, 1, 2, 0, 'iron');
      k.detail(-2.6, 3.0, -0.8, -0.4, 3.9, 0.8, 'copper_cw');
      k.detail(0.2, 3.0, -0.7, 1.9, 3.6, 0.7, 'brass');
      for (const x of [-2.5, 1.5]) for (const z of [-1.25, 0.75]) k.detail(x, 0, z, x + 1, 1, z + 0.5, 'ink');
      k.detail(-3.2, 0.9, -0.9, 2.3, 1.1, 0.9, 'iron');
    });
    const r = site.rail;
    cart.position.set(r.x0 * BLOCK, 0.2, (r.z + 1) * BLOCK);
    scene.add(cart);
    parts.cart = { g: cart, x0: (r.x0 + 4) * BLOCK, x1: (r.x1 - 3) * BLOCK, dir: 1 };
    cart.position.x = parts.cart.x0;
  }

  // ---- the foundry's belt: five parts riding it west to east at 0.5 m/s (CW1, CW4) ------------------------------------------------------
  if (A.belt0) {
    BELT_PARTS.forEach(([offset, colour]) => {
      const b = new GeoBuilder();
      b.box(0, 0, 0, 1.3 * BLOCK, 1 * BLOCK, 1.4 * BLOCK, colour);
      const m = new THREE.Mesh(b.build(), materials.block);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.noPick = true;
      scene.add(m);
      parts.belt.push({ m, offset, x0: A.belt0[0], y: A.belt0[1], z: A.belt0[2] - 0.7 });
    });
  }

  // ---- six wind-up mice in the yard, one look each, a little larger than life so they read from the hero camera ---------------------------
  const rnd = mulberry32(0x2f6e2b1);
  parts.mice = site.mice.map((c, i) => {
    const m = buildCreature(mouseModel(i), materials, { name: `mouse-${i}`, scale: 1.35 });
    const hx = (c.x + 0.5) * BLOCK;
    const hz = (c.z + 0.5) * BLOCK;
    m.group.position.set(hx, 0, hz);
    m.group.rotation.y = (i * 2.399) % (Math.PI * 2);
    scene.add(m.group);
    return { ...m, home: [hx, hz], yaw: m.group.rotation.y, mode: 'rest', until: 1.5 + i * 1.3, from: 0, heading: 0, speed: 0, hopAt: -1 };
  });

  // ---- two islets, each its own group so it can bob ------------------------------------------------------------------------------------------
  const islets = input.islets.map((built, i) => {
    const at = built.at;
    const g = new THREE.Group();
    g.name = `islet-${i}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(built, inner);
    if (built.bits.length) inner.add(createGrowth(materials.bit, built.bits, built.light));
    g.add(inner);
    const dress = site.isletDress[i];
    for (const p of dress.glows) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.0 });
    if (dress.gear) {
      const gg = gearModel(3.6, 'brass', 'iron', 10);
      gg.position.set(dress.gear[0] * BLOCK, dress.gear[1] * BLOCK, dress.gear[2] * BLOCK);
      g.add(gg);
      parts.isletGear = gg;
    }
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  // ---- glows: forge arches and the landmark's lit parts, the slag's own light -----------------------------------------------------------------
  for (let i = 0; i < 4; i++) if (A[`arch${i}`]) life.addGlow({ at: mv(A[`arch${i}`]), size: 5.2, color: 0xff8a2a, power: 0.9 });
  if (A.belt0 && A.door) life.addGlow({ at: mv(A.door), size: 3.4, color: 0xff8a2a, power: 0.6 });
  if (site.slagBox) {
    const fb = site.slagBox;
    const lip = mv([(fb.x0 + fb.x1) / 2, 0.5, fb.z0 + 0.5]);
    life.addGlow({ at: lip.clone().add(new THREE.Vector3(0, -1.2, 0.8)), size: 6, color: 0xff7a2a, power: 1.1 });
    life.addGlow({ at: lip.clone().add(new THREE.Vector3(0, -7, 0.6)), size: 4, color: 0xff7a2a, power: 0.8 });
  }

  // The Assembly Floor's movable pieces (the machines, the plates' gold, the counter's digits): not part of the island mesh.
  const stage = createClockworkStage({ scene, materials });
  const batcher = createBatcher([parts.mill.group, parts.cog2, ...parts.hangingGears.map((h) => h.g), parts.cart.g, ...parts.mice.map((m) => m.group), stage.group].filter(Boolean), scene);

  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    windmillHub: A.cogCentre ? mv(A.cogCentre) : lm.clone().setY(7),
    barnRoof: A.chimneyTop ? mv(A.chimneyTop) : lm.clone().setY(13),
    bossy: bossy.position,
  });

  // Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();
  // The stage module takes Bossy over while it plays: it sets this, and the cursor look rests.
  const control = { bossyBusy: false };

  // ---- the win moment's island half (D14) --------------------------------------------------------------------------------------------------------
  let clockNow = 0;
  let gearClock = 0;
  let gearBoostUntil = -1;
  let flash = 1;
  const wave = materials.shared.uWave.value;
  bus.on('run:win', () => {
    const from = ctx.points.barnRoof;
    for (let i = 0; i < 7; i++) {
      const apex = new THREE.Vector3(-18 + rnd() * 34, 15 + rnd() * 8, -12 + rnd() * 16);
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
            ctx.rig?.addTrauma(0.22);
            flash = Math.max(flash, 1.5);
          },
        });
      });
    }
    // The golden wave across the whole island, from the middle of the Assembly Floor.
    timeline.at(0.2, () => {
      wave.set(0, 5, 0, 1);
      tweens.to(wave, { z: 52 }, { duration: 2.6, ease: ease.outCubic });
      tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9, ease: ease.linear });
    });
    // The whole island joins: the gears at four times the speed for four seconds, the mice scatter, the lamps flash.
    gearBoostUntil = clockNow + 4;
    for (const m of parts.mice) startRun(m, clockNow, true);
    const o = { v: 1 };
    tweens.to(o, { v: 2.6 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (flash = o.v) });
    tweens.to(o, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (flash = o.v) });
    // Forty small brass gears tumble from the mill's top.
    const top = from;
    for (let i = 0; i < 40; i++) {
      timeline.at(0.5 + (i / 40) * 2.4, () => {
        pools.solid.spawn({
          x: top.x + (rnd() - 0.5) * 3, y: top.y, z: top.z + (rnd() - 0.2) * 3,
          vx: (rnd() - 0.5) * 3.4, vy: 1 + rnd() * 3, vz: 0.5 + rnd() * 3,
          life: 2.6, size: 0.3, endSize: 0.26, color: srgb(i % 3 === 0 ? 0xd6b058 : 0xc9a04a), gravity: 9, spin: 8,
        });
      });
    }
    bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6);
    tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 });
  });

  // ---- the wind-up mice (CW4) -----------------------------------------------------------------------------------------------------------------------
  function startRun(m, t, scatter) {
    m.mode = 'run';
    m.from = t;
    m.until = t + 3;
    const toHome = Math.atan2(m.home[0] - m.group.position.x, m.home[1] - m.group.position.z);
    const away = Math.hypot(m.home[0] - m.group.position.x, m.home[1] - m.group.position.z) > 1.5;
    m.heading = away ? toHome + (rnd() - 0.5) * 0.8 : rnd() * Math.PI * 2;
    m.speed = scatter ? 1.5 : 0.55;
  }
  function updateMouse(m, dt, t) {
    const p = m.group.position;
    const bossyNear = Math.hypot(bossy.position.x - p.x, bossy.position.z - p.z) < 2;
    if (m.mode === 'rest') {
      if (t >= m.until || (bossyNear && t - m.from > 1)) {
        m.mode = 'rewind';
        m.from = t;
        m.until = t + MOUSE_POSES.rewound.keySpinSeconds;
        m.hopAt = t;
      }
    } else if (m.mode === 'rewind') {
      m.parts.key.rotation.y = ((t - m.from) / MOUSE_POSES.rewound.keySpinSeconds) * Math.PI * 4;
      p.y = Math.max(0, MOUSE_POSES.rewound.hopMetres * Math.sin(((t - m.from) / MOUSE_POSES.rewound.keySpinSeconds) * Math.PI));
      if (t >= m.until) {
        p.y = 0;
        startRun(m, t, false);
      }
    } else if (m.mode === 'run') {
      const k = t - m.from;
      p.x += Math.sin(m.heading) * m.speed * dt;
      p.z += Math.cos(m.heading) * m.speed * dt;
      m.group.rotation.y += (m.heading - m.group.rotation.y) * Math.min(1, dt * 8);
      const swing = Math.sin(k * MOUSE_POSES.run.legHz * Math.PI * 2) * MOUSE_POSES.run.legSwingDeg * DEG;
      m.parts.legFL.rotation.x = swing;
      m.parts.legBR.rotation.x = swing;
      m.parts.legFR.rotation.x = -swing;
      m.parts.legBL.rotation.x = -swing;
      m.parts.key.rotation.y += dt * MOUSE_POSES.run.keyTurnsPerSecond * Math.PI * 2;
      m.parts.head.rotation.x = Math.sin(k * 8) * MOUSE_POSES.run.headBobDeg * DEG;
      if (t >= m.until) {
        m.mode = 'wind';
        m.from = t;
        m.until = t + MOUSE_POSES.winding_down.seconds;
      }
    } else if (m.mode === 'wind') {
      const u = Math.min(1, (t - m.from) / MOUSE_POSES.winding_down.seconds);
      const slow = 1 - u;
      p.x += Math.sin(m.heading) * m.speed * 0.4 * slow * dt;
      p.z += Math.cos(m.heading) * m.speed * 0.4 * slow * dt;
      const swing = Math.sin((t - m.from) * MOUSE_POSES.run.legHz * slow * Math.PI * 2) * MOUSE_POSES.run.legSwingDeg * slow * DEG;
      m.parts.legFL.rotation.x = swing;
      m.parts.legBR.rotation.x = swing;
      m.parts.legFR.rotation.x = -swing;
      m.parts.legBL.rotation.x = -swing;
      m.parts.key.rotation.y += dt * MOUSE_POSES.run.keyTurnsPerSecond * Math.PI * 2 * slow * slow;
      m.parts.head.rotation.x = MOUSE_POSES.winding_down.endHeadDownDeg * DEG * u;
      m.parts.earL.rotation.z = MOUSE_POSES.winding_down.endEarsOutDeg * DEG * u;
      m.parts.earR.rotation.z = -MOUSE_POSES.winding_down.endEarsOutDeg * DEG * u;
      if (t >= m.until) {
        m.mode = 'rest';
        m.from = t;
        m.until = t + 8;
      }
    }
    if (m.mode === 'rewind' || m.mode === 'run') {
      m.parts.earL.rotation.z = 0;
      m.parts.earR.rotation.z = 0;
    }
    m.parts.tail.rotation.y = Math.sin(t * 2 + m.from) * 0.35 * (m.mode === 'run' ? 1 : 0.3);
  }

  let envRef = null;
  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night * 0.3;
  }

  const stepped = (t, per) => Math.floor(t / per);
  function update(dt, t) {
    clockNow = t;
    const T = still ? 0 : t;
    const step = still ? 0 : dt;
    materials.shared.uTime.value = T;
    if (envRef) {
      flash = Math.max(1, flash - dt * 1.2);
      const flicker = still ? 1 : 1 + 0.04 * Math.sin(T * 3.7) * Math.sin(T * 1.3 + 2);
      materials.shared.uEmissiveGain.value = (envRef.emissive + 0.6 * (flash - 1)) * flash * flicker;
    }
    if (input.pointer.seen && !ctx.demo?.running && !control.bossyBusy) {
      ray.setFromCamera(pointer.set(input.pointer.x, input.pointer.y), cam);
      if (ray.ray.intersectPlane(groundPlane, lookPoint)) bossy.lookAt(lookPoint);
    } else {
      bossy.lookAt(null);
    }
    bossy.update(dt, t);
    life.update(step, T, ctx.env);
    stage.update(dt, t);
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(T, ctx.renderer.getPixelRatio());
    if (still) {
      batcher.update();
      return;
    }
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;

    // stepped motion: one tick a second, like the engine; the win runs the gears at four times the speed
    gearClock += dt * (gearBoostUntil > t ? 4 : 1);
    const g = gearClock;
    const mp = parts.mill && parts.mill.parts;
    if (mp) {
      if (mp.cog) mp.cog.rotation.z = -stepped(g, 1) * 18 * DEG; // 20 teeth: one tooth pitch per second
      if (parts.cog2) parts.cog2.rotation.z = stepped(g, 1) * 45 * DEG;
      if (mp.waterwheel) mp.waterwheel.rotation.x = (g / 10) * Math.PI * 2;
    }
    for (const h of parts.hangingGears) h.g.rotation.z = h.dir * (g / 20) * Math.PI * 2;
    if (parts.isletGear) parts.isletGear.rotation.z = -(g / 9) * Math.PI * 2;
    for (const m of parts.mice) updateMouse(m, dt, t);
    const c = parts.cart;
    c.g.position.x += c.dir * 1.5 * dt;
    if (c.g.position.x > c.x1) { c.g.position.x = c.x1; c.dir = -1; }
    if (c.g.position.x < c.x0) { c.g.position.x = c.x0; c.dir = 1; }
    for (const b of parts.belt) {
      const u = (b.offset + g) % BELT_LENGTH;
      b.m.position.set((b.x0 + u + 0.1) * BLOCK, b.y * BLOCK, b.z * BLOCK);
    }
    batcher.update();
  }
  // The belt's parts at their resting places before the first frame.
  for (const b of parts.belt) b.m.position.set((b.x0 + b.offset + 0.1) * BLOCK, b.y * BLOCK, b.z * BLOCK);

  const world = {
    name: 'Clockwork Workshop',
    bossy,
    life,
    island,
    materials,
    stage,
    parts,
    pools,
    control,
    stand: WIN_STAND,
    strip: STRIP,
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    dispose() {
      batcher.dispose();
      for (const root of world.roots) root.removeFromParent();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        'clutter props': site.clutter,
        'hanging gears': parts.hangingGears.length,
        'wind-up mice': parts.mice.length,
        'machines on the strip': stage.machines.length,
        'lantern glows': life.counts.glows(),
        embers: life.counts.fireflies,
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
  void srgb;
  return world;
}
