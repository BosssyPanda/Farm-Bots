// Adapted from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/index.js, its page half). Changes: D0, DH3, DH4, DH6, DH7, DH8, DH9. To re-sync: copy the sample's index.js again and re-apply the named changes.
// DH3: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads); the
//      sample's createWorld built it on the page: here that runs in the worker (harbor.mjs). The cursor is the host's `input.pointer` (NDC),
//      not a window listener; the result lists its scene `roots` and has `dispose()`.
// DH4: the camera poses, the screen text and the document title are not here: they are the scene's data
//      (components/world/islands/harbor-warehouse/blockyScene.ts).
// DH6: the voxel world stays in the worker. What the page reads of it travels as data: the plant bits' light (createGrowth) and the lantern
//      light of every lit cell (`site.light`, packed by blockyBuild.ts), which moveParts.js reads for the movable parts' baked light. `island` below
//      is a facade with the fields the sample's modules read (world, kit, site, partAnchors, boatSlots, creatureSpots, buoyLamps, fallBox).
// DH7: the dev page's scripted Run loads on first use (`createDemo`, its own chunk); a real run's frames play on the dock through the stage module
//      (components/world/islands/harbor-warehouse/harborReplay.ts), and its win through finale.mjs on the host's `run:win`.
// DH8: the cast, the movable parts and the dock are drawn through the batcher (../../batch.mjs): meshes that share a geometry and a material
//      become one instanced draw, with the same look (the hero pose had 280 draws; the game's budget is 150).
// DH9: the world exposes `stand` (where Bossy stands for his victory loop) and `finale`.
//
// What the stage reads (the sample's header lists the rest):
//   world.parts   { crane, harbourmaster, warehouse, kiosk, buoys[6], boats[7], queue[4], idle[3], bunting }
//   world.stage   { group, rect, rulers[6], hooks[6], ropes[5], hangingCrates[6], holes[8], pegs[7], plates[6], crates[6], manifest, ... }
//   world.cast    { gulls[7], crabs[5], cat, seals[3] }     world.living (crane, boats, cast)    world.finale (the win scene)

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { toGeometry } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { Particles } from '../../shared/fx.mjs';
import * as craneB from './buildings/crane.mjs';
import { createHarborLife } from './harborLife.mjs';
import { createMoveParts } from './moveParts.mjs';
import { createLiving } from './living.mjs';
import { createHarborFinale, WIN_STAND } from './finale.mjs';
import { createBatcher } from '../../batch.mjs';

const BLOCK = 0.5;

// The plant cubes of bits.js are 12 triangles each; 3,444 of them. Nothing ever sees a plant cube's bottom face (it stands on the
// ground or on another cube), so Harbor uses the same unit cube without its -y face (10 triangles): 6.9k triangles back.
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

// The plan's detail boxes (8,056 of them) carry all six faces. Bottom faces ABOVE the island's underside (block y > 0) can only be seen
// from below the island, where the island itself is in the way: drop them from the index buffer (the vertices stay). About 14.9k
// triangles. Bottom faces at y <= 0 (the underside, the hanging buoy lamps, the 'under' camera's whole view) are kept.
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

/** DH6: the voxel world's lantern light for the cells the build sent (harbor.mjs packLight); every other cell is dark. */
function lightProbeOfCells(cells) {
  const { ox, oy, oz, nx, ny, nz, packed } = cells;
  return {
    lightAt(x, y, z) {
      const i = Math.floor(x) - ox;
      const j = Math.floor(y) - oy;
      const k = Math.floor(z) - oz;
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return [0, 0];
      const key = (i + nx * (k + nz * j)) * 256;
      let lo = 0;
      let hi = packed.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (packed[mid] < key) lo = mid + 1;
        else hi = mid;
      }
      if (lo === packed.length || packed[lo] >>> 8 !== key / 256) return [0, 0];
      const found = packed[lo] & 255;
      return [(found >> 4) / 15, (found & 15) / 15];
    },
  };
}

export function createHarborWorld(ctx, input) {
  const { scene, tweens, camera, bus } = ctx;
  const before = new Set(scene.children);
  const materials = createMaterials();
  const main = input.island;
  const site = input.site;
  const island = {
    world: lightProbeOfCells(site.light),
    kit: { anchors: main.anchors, glows: main.glows, bits: main.bits, inventory: main.inventory },
    site: site.plan,
    partAnchors: site.partAnchors,
    boatSlots: site.boatSlots,
    creatureSpots: site.creatureSpots,
    clutter: site.clutter,
    buoyLamps: site.buoyLamps,
    lampPosts: site.lampPosts,
    fallBox: site.fallBox,
  };
  ctx.field = { x0: -6, z0: 1, cols: 12, rows: 8 };

  const land = new THREE.Group();
  land.name = 'island';
  land.scale.setScalar(BLOCK);
  scene.add(land);
  const addMeshes = (part, parent, pruneBottoms = false) => {
    for (const [arrays, material, shadows] of [
      [part.solid, materials.block, true],
      [part.water, materials.water, false],
    ]) {
      if (!arrays) continue;
      const geometry = toGeometry(arrays);
      const m = new THREE.Mesh(pruneBottoms && shadows ? dropHiddenBottoms(geometry) : geometry, material);
      m.castShadow = shadows;
      m.receiveShadow = shadows;
      if (!shadows) {
        m.renderOrder = 3;
        m.userData.noPick = true;
      }
      parent.add(m);
    }
  };
  addMeshes(main, land, true);
  land.add(createGrowth(materials.bit, main.bits, main.light, bitShape()));

  const pools = {
    solid: new Particles(scene, 700),
    soft: new Particles(scene, 320, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const life = createHarborLife({ scene, materials, island, pools });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });
  // "No sun disc" (blue hour): the preset says discPower 0. sky.js adds the sun disc first and the moon second, both flat planes,
  // and shows the disc whenever the preset is not the moon; hide it here so the sky file stays as it is.
  const discMesh = sky.group.children.find((c) => c.isMesh && c.geometry && c.geometry.type === 'PlaneGeometry');

  // ---- Bossy hovers at the stage's north-west tile, facing the player ---------------------------------------------------------
  const bossyAt = main.anchors.bossy; // blocks
  const bossy = createBossy({ scene, materials, tweens, pools, start: [bossyAt[0] * BLOCK, 0, bossyAt[2] * BLOCK], reducedMotion: !!ctx.reducedMotion });

  // ---- every movable part at rest, the Loading Dock, the cast -------------------------------------------------------------------
  const moved = createMoveParts({ scene, materials, island, buoyCalls: site.buoyCalls });
  const { parts, stage, cast } = moved;

  // ---- lantern glows for the lights that are parts (they follow their parent) and the crane's cab window ---------------------------
  const v3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const emissiveCentre = (boxes) => {
    const c = new THREE.Vector3();
    let n = 0;
    for (const b of boxes) if (b[7]) { c.add(new THREE.Vector3((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2)); n++; }
    return n ? c.multiplyScalar(1 / n) : null;
  };
  const glows = {};
  {
    const model = craneB.craneModel();
    life.addGlow({ at: v3(main.anchors.crane_cabWindow).multiplyScalar(BLOCK), size: 1.6 });
    for (const key of ['jib', 'trolley']) {
      const at = emissiveCentre(model.parts[key].boxes);
      if (at) life.addGlow({ parent: parts.crane[key], at, size: key === 'jib' ? 1.8 : 1.2 });
    }
    const lampAt = emissiveCentre(model.parts.lamp.boxes);
    glows.craneLamp = life.addGlow({ parent: parts.crane.lamp, at: lampAt, size: 2.0, color: 0xff4a3a });
    for (const boat of parts.boats) life.addGlow({ parent: boat.parts.lantern, at: new THREE.Vector3(0, 0, 0), size: 1.2 });
  }

  // ---- the living world (crane, boats, flags, gulls, crabs, cat, seals) and its sounds -------------------------------------------------
  const living = createLiving({ parts, stage, cast, life, glows, bossy: bossy.state, pools, audio: ctx.audio, reduced: !!ctx.reducedMotion });

  // ---- two islets, each its own group so it can bob (DH3: built in the island worker, at the sample's places) --------------------------
  const islets = input.islets.map((built, i) => {
    const at = built.at;
    const g = new THREE.Group();
    g.name = `islet-${i}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(built, inner, true);
    if (built.bits.length) inner.add(createGrowth(materials.bit, built.bits, built.light, bitShape()));
    g.add(inner);
    for (const p of site.isletGlows[i]) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.0 });
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    bossy: bossy.position,
    crane: v3(island.partAnchors.crane.hookRest).multiplyScalar(BLOCK),
    stage: v3(island.partAnchors.stage.stageCentre).multiplyScalar(BLOCK),
  });

  // The cast, the movable parts and the dock are drawn through the batcher (DH8).
  const batcher = createBatcher([moved.root], scene);

  // ---- Bossy watches the cursor (as at Home Farm). DH3: the host writes `input.pointer`. -------------------------------------------------
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();
  // The stage module takes Bossy over while it plays: it sets this, and the cursor look rests.
  const control = { bossyBusy: false };

  // ---- frame -----------------------------------------------------------------------------------------------------------------------------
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
    // The shader adds near-white foam light in proportion to uGlow; at full strength it greys the navy basin (measured on screen),
    // so Harbor keeps 27 percent of it.
    w.uGlow.value = env.night * 0.27;
  }

  // DH9: the win's island half: the host emits run:win on a pass (blockyVictory.ts); a new run puts it all back.
  // The world object is built below; the finale reads it, so it is made right after.
  let finale = null;
  bus.on('run:win', () => finale?.start());
  bus.on('run:start', () => finale?.reset());

  function update(dt, t) {
    materials.shared.uTime.value = t;
    if (envRef) materials.shared.uEmissiveGain.value = envRef.emissive;
    if (input.pointer.seen && !ctx.demo?.running && !control.bossyBusy) {
      ray.setFromCamera(pointer.set(input.pointer.x, input.pointer.y), camera);
      if (ray.ray.intersectPlane(groundPlane, lookPoint)) bossy.lookAt(lookPoint);
    } else {
      bossy.lookAt(null);
    }
    bossy.update(dt, t);
    life.update(dt, t, ctx.env);
    living.update(dt, t, ctx.env);
    finale.update(dt, t);
    batcher.update();
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;
  }

  const A = main.anchors;
  const world = {
    name: 'Harbor Warehouse',
    bossy,
    field: null,
    life,
    living,
    island,
    materials,
    stage,
    cast,
    parts,
    pools,
    fx,
    control,
    stand: WIN_STAND,
    bossyRest: [bossyAt[0] * BLOCK, bossyAt[2] * BLOCK],
    islets,
    anchors: {
      blocks: A,
      partAnchors: island.partAnchors,
      boatSlots: island.boatSlots,
      creatureSpots: island.creatureSpots,
      clutter: island.clutter,
      lampPosts: island.lampPosts,
      buoyLamps: island.buoyLamps,
    },
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    // DH7: the dev page's scripted Run, loaded on first use.
    async createDemo(extras) {
      const { createHarborDemo } = await import('./demo.mjs');
      return createHarborDemo({ ...ctx, ...extras, world });
    },
    dispose() {
      batcher.dispose();
      for (const root of world.roots) root.removeFromParent();
    },
    inventory() {
      return {
        ...main.inventory,
        islets: islets.length,
        'clutter props': island.clutter.length,
        'movable part groups': countGroups(moved.root),
        'boats': parts.boats.length,
        'input crates': stage.crates.length,
        gulls: cast.gulls.length,
        crabs: cast.crabs.length,
        seals: cast.seals.length,
        'lantern glows': life.counts.glows(),
        fireflies: life.counts.fireflies,
        'rain streaks': life.counts.rain,
        clouds: sky.clouds,
        'cloud blocks': sky.cloudCount,
        bossy: 1,
        'block colours': BLOCK_NAMES.length - 1,
        'small plant cubes': main.bits.length,
      };
    },
  };
  finale = createHarborFinale({ ctx, world });
  world.finale = finale;
  world.roots = scene.children.filter((child) => !before.has(child));
  return world;
}

function countGroups(rootGroup) {
  let n = 0;
  rootGroup.traverse((o) => { if (o.isGroup && o !== rootGroup) n++; });
  return n;
}
