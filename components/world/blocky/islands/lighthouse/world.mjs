// Adapted from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/index.js, option A). Changes: D0, D1, D12, D14, D15, D16, D24, D25, D26, D27.
// D1:  the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads); the cursor
//      is the host's `input.pointer` (NDC) instead of a window listener; the result lists its scene `roots` and has `dispose()`.
// D12: the camera poses, the screen text and the document title are the scene's data (components/world/islands/signal-lighthouse/blockyScene.ts).
// D14: the win moment's island half is winFx.mjs, started by the host's `run:win` and put back by `run:start`.
// D15: the world exposes `stand` (where Bossy stands for his victory loop).
// D16: option A only.
// D24: the deck's lamps, numerals, counter, hex readout, levers, wire, gates, Signal Lamp and truth column are not baked: deckView.mjs draws them.
// D25: the mast's flags, the skiff and the bell buoy's bell are not baked: they flutter, bob and swing here (brief section 6), stopped under reduced motion.
// D26: the mast's strobe, the foghorn's mist, the beam hold and the Signal Lamp's brighter beam (brief section 6) are new in the game.
// D27: the ships sail toward the island and the gulls lift for the win (skyLife.mjs).
//
// What the stage reads:
//   world.deck      deckView: set(state), setLamps(tones), state, reduced(bool)      world.control  { bossyBusy, beamHold (0|1), beamPulse (0..1) }
//   world.beam      { yaw }      world.ships.ships[3]      world.flock      world.winFx      world.stand      world.points (ctx.points: deck, gallery, lantern)

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { toGeometry, GeoBuilder } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { Particles } from '../../shared/fx.mjs';
import { clamp, mulberry32 } from '../../shared/util.mjs';
import { createMarketLife } from '../market/marketLife.mjs';
import { towerAModel, beamA } from './buildings/lighthouseA.mjs';
import { createBeam, createShips, createFlock, partsGroup } from './skyLife.mjs';
import { createDeckView } from './deckView.mjs';
import { createWinFx } from './winFx.mjs';

const BLOCK = 0.5;
const TAU = Math.PI * 2;
/** Where Bossy hovers on a start: the south-west corner of the deck, facing the player (the sample's). */
const BOSSY_START = [-7.2, 0, 8.2];
/** Where he stands for his victory loop: in front of the deck's lamp row. */
const WIN_STAND = [0.5, 9.2];
/** The beam's turn: one per 8 s, first facing -0.9 rad (the sample's). */
const BEAM_PERIOD = 8;
const BEAM_PHASE = -0.9;
const MIST_EVERY = 12;
const STROBE_EVERY = 1;

function haloTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2;
      data.set([255, 255, 255, Math.round(Math.pow(Math.max(0, 1 - r), 2.2) * 255)], (y * size + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** The angle from `a` to `b` the short way. */
const shortest = (a, b) => ((((b - a) % TAU) + TAU * 1.5) % TAU) - Math.PI;

export function createLighthouseWorld(ctx, input) {
  const { scene, tweens, camera, bus } = ctx;
  const before = new Set(scene.children);
  const materials = createMaterials();
  const island = input.island;
  const site = input.site;
  const reduced = !!ctx.reducedMotion;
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
    soft: new Particles(scene, 320, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const chimneys = [];
  for (const [k, v] of Object.entries(island.anchors)) if (/^chimney/.test(k)) chimneys.push([v[0] * BLOCK, v[1] * BLOCK, v[2] * BLOCK]);
  const life = createMarketLife({ scene, materials, island: { kit: { glows: island.glows }, fall: site.fall, petals: [] }, dress: { chimneys }, pools, seed: 6161 });
  const sky = createSky(scene, 61, { fallAt: life.fallPoint });
  const discMesh = sky.group.children.find((c) => c.isMesh && c.geometry && c.geometry.type === 'PlaneGeometry');

  const bossy = createBossy({ scene, materials, tweens, pools, start: BOSSY_START, reducedMotion: reduced });

  // ---- the tower's movable parts at rest, on the knoll; the beam on the lens
  const A = island.anchors;
  const lampBlocks = A.lampCentre;
  const lampAt = new THREE.Vector3(lampBlocks[0] * BLOCK, lampBlocks[1] * BLOCK, lampBlocks[2] * BLOCK);
  const towerOrigin = [site.tower.at.x * BLOCK, site.tower.dy * BLOCK, site.tower.at.z * BLOCK];
  const towerParts = partsGroup(towerAModel(), materials, null, towerOrigin);
  scene.add(towerParts.root);
  const beam = createBeam({ scene, model: beamA(), at: { x: lampAt.x, y: lampAt.y, z: lampAt.z }, tilt: -4, phase: BEAM_PHASE, period: BEAM_PERIOD });
  const ships = createShips({ scene, materials, beam, origin: lampAt });
  const flock = createFlock({ scene, count: 9, centre: { x: 2, z: 0 } });

  // ---- the parts the buildings did not bake (D25): boxes in absolute blocks, turned about their pivot
  const movingPart = (part, parent) => {
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of part.boxes) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
    const g = new THREE.Group();
    g.position.set(part.pivot[0], part.pivot[1], part.pivot[2]);
    const mesh = new THREE.Mesh(b.build(), materials.block);
    mesh.position.set(-part.pivot[0], -part.pivot[1], -part.pivot[2]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
    parent.add(g);
    return g;
  };
  const flags = site.moving.flags.map((part) => movingPart(part, land));
  const skiff = site.moving.skiff ? movingPart(site.moving.skiff, land) : null;

  // ---- halos: the tower's lamp, the mast's two strobes
  const halos = [];
  const glowTex = haloTexture();
  const addHalo = (pos, size, colour, strength, name) => {
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: colour, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.setScalar(size);
    s.renderOrder = 5;
    s.userData.noPick = true;
    scene.add(s);
    halos.push({ s, mat, strength, name });
    return s;
  };
  addHalo(lampAt, 9, 0xffe7a8, 0.8, 'lamp');
  for (const name of ['mastStrobe0', 'mastStrobe1']) {
    const a = A[name];
    if (a) addHalo(new THREE.Vector3(a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK), 2.2, 0xffffff, 0.9, 'strobe');
  }

  // ---- the Signal Deck's readout
  const deck = createDeckView({ scene, materials, tweens, site, anchors: A });
  deck.reduced(reduced);

  // ---- two islets, each its own group so it can bob; the bell buoy's bell swings
  const swing = [];
  const islets = input.islets.map((built, i) => {
    const at = built.at;
    const g = new THREE.Group();
    g.name = `islet-${site.isletNames[i]}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(built, inner);
    if (built.bits.length) inner.add(createGrowth(materials.bit, built.bits, built.light));
    const bell = site.isletBells[i];
    if (bell) swing.push(movingPart(bell, inner));
    g.add(inner);
    if (built.fallBox) {
      const b = built.fallBox;
      life.addFall(b.x0 * BLOCK, b.x1 * BLOCK, b.z0 * BLOCK, b.z1 * BLOCK, -0.15, 9, g, at[1]);
    }
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  const m3 = (a) => new THREE.Vector3(a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK);
  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    bossy: bossy.position,
    lantern: lampAt.clone(),
    stage: m3(A.deck || [0, 0, 10]),
    // the win's fireworks leave the gallery rail (the north rail's middle)
    gallery: m3(A.railNorth || A.gallery),
    barnRoof: m3(A.gallery),
  });

  // ---- Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();

  // The stage takes Bossy and the beam over while it plays: it sets these, and the cursor look and the turn rest.
  const control = { bossyBusy: false, beamHold: 0, beamPulse: 0, deckBusy: false };

  const winFx = createWinFx({ ctx, pools, materials, flock, ships, deck, anchors: A, control });
  bus.on('run:win', () => {
    winFx.start();
    bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6);
    tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 });
  });
  bus.on('run:start', () => winFx.reset());

  // ---- frame
  let envRef = null;
  const fx = { windBoost: 0 };
  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    if (discMesh && env.discPower < 0.01) discMesh.visible = false;
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind + fx.windBoost;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night * 0.5;
  }

  const mistRnd = mulberry32(0x6f6e4811);
  const bellMetres = A.foghornBell ? m3(A.foghornBell) : null;
  let nextMist = 6;
  let hold = 0;
  let signalGlow = 1;
  let turnYaw = BEAM_PHASE;
  let lastFlare = 0;
  const lens = towerParts.lens;
  const lamp = towerParts.lamp;
  const vane = towerParts.vane;

  function update(dt, t) {
    materials.shared.uTime.value = t;
    if (envRef) materials.shared.uEmissiveGain.value = envRef.emissive * winFx.flash;
    materials.shared.uBlockGain.value = (envRef ? envRef.lamps : 0) * Math.min(1.6, winFx.windows);
    if (input.pointer.seen && !ctx.demo?.running && !control.bossyBusy) {
      ray.setFromCamera(pointer.set(input.pointer.x, input.pointer.y), camera);
      if (ray.ray.intersectPlane(groundPlane, lookPoint)) bossy.lookAt(lookPoint);
    } else {
      bossy.lookAt(null);
    }
    bossy.update(dt, t);
    life.update(dt, t, ctx.env);
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    for (const it of islets) it.g.position.y = it.baseY + (reduced ? 0 : Math.sin(t * 0.45 + it.phase) * 0.28);

    // the beam turns once per 8 s, or holds south (yaw 0, +z) while a run plays; it is brighter while the Signal Lamp is lit (+20 percent)
    // and flashes for the win's three-flash pattern. Under reduced motion it stands where the sample's still shows it.
    hold += (control.beamHold - hold) * Math.min(1, dt * 2.2);
    turnYaw = reduced ? BEAM_PHASE : BEAM_PHASE + (t / BEAM_PERIOD) * TAU;
    beam.setYaw(turnYaw + shortest(turnYaw, 0) * hold);
    signalGlow += ((deck.state.signal === 'on' ? 1 : 0) - signalGlow) * Math.min(1, dt * 6);
    const env = ctx.env;
    const visible = 0.55 + 0.45 * Math.max(env.night, 1 - Math.min(1, env.sunPower / 3));
    // held south, the beam points at the player and would wash out the deck: it stays a faint shaft until the run is over (D26)
    const k = visible * (1 - 0.4 * env.rain) * (1 + 0.2 * signalGlow) * (1 + 0.8 * control.beamPulse) * (1 - 0.8 * hold);
    // On the world map only (the director sets beam.mapFade): the beam pointing at the camera (within 25 degrees) falls to 35 percent, so it never hides the tower.
    let facing = 1;
    if (beam.mapFade) {
      const toCam = Math.atan2(camera.position.x - lampAt.x, camera.position.z - lampAt.z);
      const off = Math.abs(shortest(beam.yaw, toCam));
      const u = Math.min(1, Math.max(0, (off - 10 * (Math.PI / 180)) / (15 * (Math.PI / 180))));
      facing = 0.35 + 0.65 * u * u * (3 - 2 * u);
    }
    beam.mat.opacity = 0.24 * k * facing;
    beam.coreMat.opacity = Math.min(1, 0.55 * k * facing);
    lens.rotation.y = beam.yaw;
    const turn = ((beam.yaw % TAU) + TAU) % TAU;
    lastFlare = reduced ? 0 : Math.max(0, 1 - Math.abs(turn - Math.PI) * 2.2);
    lamp.scale.setScalar(1 + 0.3 * lastFlare);
    vane.rotation.y = reduced ? 0.3 : Math.sin(t * 0.25) * 0.5 + 0.3;
    ships.update(reduced ? 0 : t, dt);
    flock.update(reduced ? 0 : t);

    // the mast's flags flutter, the skiff bobs under its hook, the bell swings, the strobe blinks once a second, the foghorn puffs
    flags.forEach((g, i) => {
      g.rotation.y = reduced ? 0 : Math.sin(t * 2.1 + i * 0.9) * 0.3 + Math.sin(t * 3.7 + i) * 0.08;
    });
    if (skiff) {
      skiff.position.y = (site.moving.skiff.pivot[1] ?? 0) + (reduced ? 0 : Math.sin(t * 0.9) * 0.4);
      skiff.rotation.z = reduced ? 0 : Math.sin(t * 0.7) * 0.025;
    }
    for (const g of swing) g.rotation.x = reduced ? 0 : Math.sin(t * 0.8) * (15 * Math.PI) / 180;
    if (!reduced && bellMetres && t >= nextMist) {
      nextMist = t + MIST_EVERY;
      for (let n = 0; n < 16; n++) {
        const a = (n / 16) * TAU;
        pools.soft.spawn({
          x: bellMetres.x, y: bellMetres.y, z: bellMetres.z, vx: Math.cos(a) * 1.6 + 1, vy: 0.2 + mistRnd() * 0.3, vz: Math.sin(a) * 1.6 + 1,
          life: 1.6, size: 0.4, endSize: 1.2, color: new THREE.Color(0.86, 0.9, 0.94), drag: 1.2,
        });
      }
    }
    const lampLight = clamp(env.lamps * 0.6 + env.night * 0.5, 0, 1);
    deck.light(lampLight);
    deck.update(dt, t);
    for (const h of halos) {
      const flick = 0.92 + 0.08 * Math.sin(t * 5.3 + h.s.position.x * 3.1);
      if (h.name === 'strobe') h.mat.opacity = reduced ? 0.45 * lampLight : lampLight * h.strength * (t % STROBE_EVERY < 0.12 ? 1 : 0);
      else h.mat.opacity = Math.min(1, lampLight * h.strength * flick * (1 + 0.5 * lastFlare));
    }
    winFx.update(dt, t);
  }

  const world = {
    name: 'Signal Lighthouse',
    bossy,
    life,
    island,
    materials,
    pools,
    fx,
    islets,
    deck,
    control,
    winFx,
    tower: { ...towerParts, lampAt, at: site.tower.at, dy: site.tower.dy },
    beam,
    ships,
    flock,
    stand: WIN_STAND,
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    dispose() {
      deck.dispose();
      for (const root of world.roots) root.removeFromParent();
      glowTex.dispose();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        ships: ships.ships.length,
        gulls: 9,
        'lantern glows': life.counts.glows + halos.length,
        fireflies: life.counts.fireflies,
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
