// Adapted from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/index.js, option A). Changes: D0, D1, D12, D14, D16, D17, D19. To re-sync: copy the sample's index.js again and re-apply the named changes.
// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads);
//     the cursor is the host's `input.pointer` (NDC) instead of a window listener; the result lists its scene `roots` and has `dispose()`.
//     The sample's createWorld built the island on the page: here that runs in the worker (components/world/islands/observatory/blockyBuild.ts).
// D12: the camera poses, the screen text and the document title are not here: they are the scene's data (blockyScene.ts).
// D14: the win moment's island half listens to the host's `run:win` (winFx.mjs): fireworks from the dome roof, the golden wave, the dome
//      slit turning to face the field, windows flashing, owls taking off, moths swarming, the telescope's 60 m beam and the wheat-ear
//      constellation; `run:start` puts all of it back. The sample's createDemo was inert and is not ported.
// D16: only option A (the Great Dome); the refractor tower and the dawn option's own light are not ported.
// D17: the dome, the telescope, the cups and the owls stop under reduced motion (the sample's k), and read `ctx.reducedMotion` live.
// D19: the Data Board's readout (stageBoard.mjs), the scan line's override (`control.scan`) and the win's wait (`control.winDelay`) are how a run plays on the stage.
//
// What the stage reads:
//   world.board    the readout on the Data Board (stageBoard.mjs)    world.control { bossyBusy, scan, winDelay }   world.stand  where Bossy stands to cheer
//   world.parts    { landmark { root, parts }, ring, cups }          world.owls   world.life   world.fx

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { toGeometry } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { Particles } from '../../shared/fx.mjs';
import { createObservatoryLife } from './life.mjs';
import { LANDMARK } from './landmarks.mjs';
import { createModel } from './modelKit.mjs';
import { STAR_RING_MODEL } from './buildings/planetarium.mjs';
import { CUPS_MODEL } from './buildings/props.mjs';
import { OWL } from './owls.mjs';
import { createBoardReadout } from './stageBoard.mjs';
import { createWinFx } from './winFx.mjs';

const BLOCK = 0.5;
const DEG = Math.PI / 180;
/** Where Bossy stands for his victory loop: the middle of the field's aisle. */
const WIN_STAND = [0, 4];

export function createObservatoryWorld(ctx, input) {
  const { scene, tweens, camera, bus } = ctx;
  const before = new Set(scene.children);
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
    soft: new Particles(scene, 320, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const lifeIsland = { fallBox: site.fallBox, kit: { anchors: island.anchors, glows: island.glows }, lensGlints: site.lensGlints };
  const life = createObservatoryLife({ scene, island: lifeIsland, pools, option: 'A' });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });
  // No single-layer slabs in the sky: a cloud near island height whose every box is one cube thick is taken out (the shared sky is not
  // changed; only this island's instances are squashed to nothing). As written in the sample.
  sky.group.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const aCloud = o.geometry.getAttribute('aCloud');
    const m4 = new THREE.Matrix4();
    const pos = new THREE.Vector3();
    const q4 = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const info = new Map();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m4);
      m4.decompose(pos, q4, sc);
      const key = aCloud.getX(i);
      const e = info.get(key) || { thick: 0, high: false, ids: [] };
      e.thick = Math.max(e.thick, sc.y / sc.z);
      if (pos.y > -45) e.high = true;
      e.ids.push(i);
      info.set(key, e);
    }
    let cut = 0;
    for (const e of info.values()) {
      if (!e.high || e.thick > 1.6) continue;
      for (const i of e.ids) {
        o.getMatrixAt(i, m4);
        m4.decompose(pos, q4, sc);
        m4.compose(pos, q4, sc.set(0, 0, 0));
        o.setMatrixAt(i, m4);
        cut++;
      }
    }
    o.instanceMatrix.needsUpdate = true;
    sky.slabsCut = cut;
  });

  // ---- Bossy at tile (0, 0) of the Forecast Field --------------------------------------------------------------------------
  const A = island.anchors;
  const bossyAt = A.bossy;
  const bossy = createBossy({ scene, materials, tweens, pools, start: [bossyAt[0] * BLOCK, 0, bossyAt[2] * BLOCK], reducedMotion: !!ctx.reducedMotion });

  // ---- movable parts, each at rest: the landmark's dome, yoke and scope; the planetarium's star ring; the mast's cups ---------------
  const mv = new THREE.Group();
  mv.name = 'observatory-move-parts';
  scene.add(mv);
  const parts = {};
  {
    const at = site.landmarkAt;
    parts.landmark = createModel({ model: LANDMARK.model, materials, light: site.modelLight.landmark, origin: [at.x * BLOCK, 0, at.z * BLOCK], rest: LANDMARK.rest, hidden: LANDMARK.hidden, parents: LANDMARK.parents });
    mv.add(parts.landmark.root);
    const p = A.planetarium_ring;
    parts.ring = createModel({ model: STAR_RING_MODEL, materials, origin: [p[0] * BLOCK, 0.5, p[2] * BLOCK] });
    mv.add(parts.ring.root);
    const c = site.mastCell;
    parts.cups = createModel({ model: CUPS_MODEL, materials, origin: [(c.x + 3) * BLOCK, 7.5, (c.z + 3) * BLOCK] });
    mv.add(parts.cups.root);
  }
  // three owls (about 1.4 m tall at 2.2 x so they read from the hero camera): on the landmark, the mast, the lodge ridge; each faces south
  const owls = [['perchDome', 0.0], ['perchMast', 1.7], ['perchLodge', 3.1]].map(([anchor, phase], i) => {
    const p = A[anchor];
    const perch = [p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK];
    const m = createModel({ model: OWL, materials, parents: { eyes: 'head' }, origin: perch });
    m.root.scale.setScalar(2.2);
    const yaw = [0.25, -0.3, 0.1][i];
    m.root.rotation.y = yaw;
    mv.add(m.root);
    return { m, phase, perch, yaw, flight: null };
  });
  // the Data Board's scan line: a pale bar of light that crosses the board every 8 s (1.8 s to cross)
  const scanMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8af0d8).multiplyScalar(2.2), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.0), scanMat);
  scan.position.set(-6, 2.5, -4.12);
  scan.renderOrder = 5;
  scan.userData.noPick = true;
  scene.add(scan);
  // D19: what a run draws on the Data Board (a screen over the board's baked sample points, and the points it shows)
  const board = createBoardReadout({ scene });

  // ---- lantern glows for the things that are not blocks: board nodes, the oracle orb, lit windows ----------------------------------
  const v3 = (a) => new THREE.Vector3(a[0] * BLOCK, a[1] * BLOCK, a[2] * BLOCK);
  for (const [x, y] of [[8, 7], [6, 4.5], [10, 4.5], [5, 2.2], [7, 2.2], [9, 2.2], [11, 2.2]]) life.addGlow({ at: v3([x, y, -8.1]), size: 1.5 });
  life.addGlow({ at: v3(A.oracleOrb), size: 3.2, color: 0x8af0d8 });
  const windows = [];
  for (const k of ['win0', 'win1', 'win2', 'win3', 'win4', 'win5']) if (A[k]) windows.push(life.addGlow({ at: v3(A[k]), size: 2.0 }));
  for (const k of ['finialTop']) if (A[k]) life.addGlow({ at: v3(A[k]), size: 2.4, color: 0xa8c8ff });
  life.addGlow({ at: v3([A.planetarium_ring[0], 2.4, A.planetarium_ring[2] + 5]), size: 4.2, color: 0x9a7bff });
  life.addGlow({ at: v3([A.planetarium_top[0], 8.4, A.planetarium_top[2]]), size: 3.0, color: 0xa8c8ff });
  {
    const L = A.lodge_door;
    for (const [dx, y] of [[-3.5, 2], [-3.5, 6], [3.0, 2], [3.0, 6], [0, 6]]) life.addGlow({ at: v3([L[0] + dx, y, L[2] - 2.6]), size: 2.0 });
  }
  if (A.lodge_coat) life.addGlow({ at: v3([A.lodge_coat[0], 3.2, A.lodge_coat[2] + 0.5]), size: 1.6, color: 0xa8c8ff, power: 0.7 });

  // ---- two islets, each its own group so it can bob ---------------------------------------------------------------------------------
  const islets = input.islets.map((built, i) => {
    const at = built.at;
    const g = new THREE.Group();
    g.name = `islet-${site.isletNames[i]}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(built, inner);
    if (built.bits.length) inner.add(createGrowth(materials.bit, built.bits, built.light));
    g.add(inner);
    for (const p of site.isletGlows[i]) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.4, color: p[3] || 0xffb04e });
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  const win = createWinFx({ ctx, pools, life, materials, parts, owls, windows, bossy, stand: WIN_STAND });
  const roofAt = v3(A.finialTop);
  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    bossy: bossy.position,
    landmark: v3([A.landmark[0], 12, A.landmark[2]]),
    stage: v3(A.stageCentre),
    roof: roofAt,
  });

  // Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();

  // The stage module takes Bossy and the scan line over while a run plays on the board.
  const control = { bossyBusy: false, scan: null, winDelay: 0 };

  // ---- frame ------------------------------------------------------------------------------------------------------------------------------
  let envRef = null;
  const fx = { windBoost: 0 };
  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind + fx.windBoost;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.5 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night * 0.3;
  }
  const slewSwing = (t) => {
    const u = (t % 24) / 24;
    const swing = u < 0.25 ? u / 0.25 : u < 0.5 ? 1 : u < 0.75 ? 1 - (u - 0.5) / 0.25 : 0;
    return swing * swing * (3 - 2 * swing);
  };
  function update(dt, t) {
    materials.shared.uTime.value = t;
    const reduced = !!ctx.reducedMotion;
    if (envRef) materials.shared.uEmissiveGain.value = (envRef.emissive + 0.6 * (win.flash - 1)) * win.flash;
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
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;
    const k = reduced ? 0 : 1;
    // the dome turns once a minute (its angle is kept, so the win can turn it to face the field and let it go on from there);
    // the telescope slews 20 degrees in 6 s, holds, slews back (a 24 s round)
    const P = parts.landmark.parts;
    win.update(dt, t);
    if (P.dome) P.dome.rotation.y = win.domeAngle(dt, k);
    const e = slewSwing(t);
    if (P.yoke) P.yoke.rotation.y = k * e * 20 * DEG;
    if (P.scope) P.scope.rotation.x = -(60 - k * e * 14) * DEG;
    for (const o of owls) {
      if (o.flight) continue;
      const Q = o.m.parts;
      // the head sways slowly; every ~5 s the eyes blink for 0.12 s
      Q.head.rotation.y = k * Math.sin(t * 0.35 + o.phase) * 0.45;
      const b = (t + o.phase * 1.3) % 5;
      Q.eyes.scale.y = b < 0.12 ? 0.1 : 1;
      Q.body.scale.y = 1 + 0.015 * Math.sin(t * 1.6 + o.phase) * k;
    }
    if (parts.ring) parts.ring.parts.ring.rotation.y = k * (t / 20) * Math.PI * 2;
    if (parts.cups) parts.cups.parts.cups.rotation.y = k * t * (1.6 + ctx.env.wind * 3.0);
    // the scan line: 8 s round, crosses in 1.8 s; a run on the board takes it over (control.scan: 0..1 across, or null)
    if (control.scan !== null) {
      scan.visible = true;
      scan.position.x = -6 + 8 * control.scan;
      scanMat.opacity = 0.7 * Math.sin(Math.min(1, Math.max(0, control.scan)) * Math.PI);
    } else {
      const phase = (t % 8) / 1.8;
      scan.visible = phase < 1 && ctx.env.night > 0.1 && !reduced;
      scan.position.x = -6 + 12 * Math.min(phase, 1);
      scanMat.opacity = 0.55 * Math.sin(Math.min(phase, 1) * Math.PI);
    }
    board.update(dt, t);
  }

  // The win's island half waits for the board's sequence (the stage sets control.winDelay), so the run's end is on the board first.
  bus.on('run:win', () => (control.winDelay > 0 && !ctx.reducedMotion ? ctx.timeline.at(control.winDelay, () => win.start()) : win.start()));
  bus.on('run:start', () => win.reset());

  const world = {
    name: 'Observatory',
    bossy,
    life,
    island,
    materials,
    stage: site.stageAnchors,
    board,
    parts,
    owls,
    pools,
    fx,
    control,
    stand: WIN_STAND,
    islets,
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    dispose() {
      board.dispose();
      win.dispose();
      for (const root of world.roots) root.removeFromParent();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        'lantern glows': life.counts.glows(),
        'star moths': life.counts.moths,
        swifts: life.counts.swifts,
        'rack lights': life.counts.rackLights,
        'aurora ribbons': life.counts.aurora,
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
