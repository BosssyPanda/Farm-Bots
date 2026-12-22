// Adapted from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/index.js), option B. Changes: D0, D1, D12, D13, D14, D19, D20.
// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the scene reads);
//     the cursor is the host's `input.pointer` (NDC) instead of a window listener; the result lists its scene `roots` and has `dispose()`.
//     The sample's createWorld built the island on the page: here that runs in the worker (build.mjs).
// D12: the camera poses, the screen text and the document title are not here: they are the scene's data
//     (components/world/islands/hedge-maze/blockyScene.ts).
// D13: a run's frames play through the stage module (components/world/islands/hedge-maze/hedgeReplay.ts) on the Call Rail (stage.mjs),
//     not through a scripted demo.
// D14: the win moment's island half (fireworks from the Topiary Tree, the golden wave, every window flashing, the tree's nodes lighting
//     in traversal order, the fountain jet to 6 m, the hedgehogs rolling up) listens to the host's `run:win`, as Home Farm's world does.
// D19: option B only; the Call Rail's one call cube (stage.mjs) is drawn from what the engine sent.
// D20: the cast, the tree's lamps and the call cube are drawn through the batcher (../../batch.mjs).
//
// What the stage reads:
//   world.rail   the Call Rail (stage.mjs)   world.control { bossyBusy }   world.tree { lightNode(i, on), lightAll(on), top (Vector3) }
//   world.cast   { hedgehogs[], owl, curl(on) }   world.stand  where Bossy hovers while a call plays (x, z in metres)

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { GeoBuilder, toGeometry } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { createBatcher } from '../../batch.mjs';
import { Particles, launchFirework, FIREWORK_PALETTES } from '../../shared/fx.mjs';
import { mulberry32, smoothstep, clamp, ease } from '../../shared/util.mjs';
import { buildCreature } from '../market/creatureKit.mjs';
import { createHedgeLife } from './hedgeLife.mjs';
import { createCast } from './hedgeCast.mjs';
import * as creaturesB from './creatures.mjs';
import * as treeB from './buildings/topiaryTree.mjs';
import { createCallRail } from './stage.mjs';

const BLOCK = 0.5;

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

// Bottom faces above the island's underside can only be seen from below the island, where the island is in the way: drop them.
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

export function createHedgeWorld(ctx, input) {
  const { scene, tweens, timeline, camera, bus } = ctx;
  const before = new Set(scene.children);
  const materials = createMaterials();
  const island = input.island;
  const site = input.site;
  const A = island.anchors;
  ctx.field = { x0: -15, z0: -4, cols: 30, rows: 30 };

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
  land.add(createGrowth(materials.bit, island.bits, island.light, bitShape()));

  const pools = {
    solid: new Particles(scene, 700),
    soft: new Particles(scene, 320, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  const lifeIsland = { kit: { glows: island.glows, anchors: A }, fallBox: site.fall, lampPosts: site.lampPosts };
  const life = createHedgeLife({ scene, materials, island: lifeIsland, pools });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });

  // ---- Bossy hovers at the entrance arch, facing the player -----------------------------------------------------------------------
  const bossyAt = A.bossy;
  const bossy = createBossy({ scene, materials, tweens, pools, start: [bossyAt[0] * BLOCK, 0, bossyAt[2] * BLOCK], reducedMotion: !!ctx.reducedMotion });

  // ---- the Topiary Tree's lamps (movable parts, drawn at rest) and the moon's glow on its big spheres ------------------------------------
  const treeRoot = new THREE.Group();
  treeRoot.name = 'tree-parts';
  const tc = A.landmark;
  treeRoot.position.set(tc[0] * BLOCK, 0, tc[2] * BLOCK);
  scene.add(treeRoot);
  const built = buildCreature(treeB.treeModel(), materials, { into: treeRoot, name: 'tree' });
  for (const k of ['node0', 'node1', 'node2']) if (A[k]) life.addGlow({ at: metresOf(A[k]), size: 7.5, color: 0xb8e8c8, power: 0.3 });
  // The lamps light in traversal order when the run is won: each node has its own glow (off at rest) and a lit lamp core to swap in.
  const onGeometry = (() => {
    const b = new GeoBuilder();
    for (const [x0, y0, z0, x1, y1, z1, colour, emissive] of treeB.NODE_LAMP_ON) b.box(x0, y0, z0, x1, y1, z1, colour, emissive ? { emissive: 1, warm: 1 } : {});
    return b.build();
  })();
  const nodes = treeB.NODES.map((node) => {
    const pivot = built.parts[`nodeLamp${node.id}`];
    const mesh = pivot.children[0];
    const offGeometry = mesh.geometry;
    const glow = life.addGlow({ at: metresOf(A[`lamp${node.id}`]), size: 3.2, color: 0xffd27a, power: 0 });
    return { mesh, offGeometry, glow, lit: false };
  });
  const tree = {
    top: metresOf(A.treeTop),
    lightNode(i, on) {
      const n = nodes[i];
      if (n === undefined || n.lit === on) return;
      n.lit = on;
      n.mesh.geometry = on ? onGeometry : n.offGeometry;
      life.setGlowPower(n.glow, on ? 1 : 0);
    },
    lightAll(on) {
      nodes.forEach((_, i) => tree.lightNode(i, on));
    },
  };

  // ---- the animals: 4 hedgehogs and the owl ---------------------------------------------------------------------------------------------------
  const cast = createCast({ scene, materials, island: { kit: { anchors: A } }, creatures: creaturesB, option: 'B', reduced: !!ctx.reducedMotion });

  // ---- nine swifts circling high (they bank into the turn) -----------------------------------------------------------------------
  const swiftRnd = mulberry32(909);
  const swiftGeo = (() => {
    const parts2 = [
      new THREE.BoxGeometry(0.16, 0.12, 0.62).translate(0, 0, 0),
      new THREE.BoxGeometry(0.62, 0.04, 0.2).translate(-0.4, 0.02, 0.06),
      new THREE.BoxGeometry(0.62, 0.04, 0.2).translate(0.4, 0.02, 0.06),
    ];
    const merged = new THREE.BufferGeometry();
    const pos = [];
    for (const g of parts2) pos.push(...g.toNonIndexed().getAttribute('position').array);
    merged.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    merged.computeVertexNormals();
    return merged;
  })();
  const swiftMat = new THREE.MeshBasicMaterial({ color: 0x15171f, fog: true });
  const swifts = Array.from({ length: 9 }, (_, i) => {
    const mesh = new THREE.Mesh(swiftGeo, swiftMat);
    mesh.userData.noPick = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, r: 30 + swiftRnd() * 14, y: 18 + swiftRnd() * 8, speed: (0.16 + swiftRnd() * 0.08) * (i % 2 ? 1 : -1), phase: swiftRnd() * 6.28, cx: (swiftRnd() - 0.5) * 8, cz: (swiftRnd() - 0.5) * 8 };
  });

  // ---- the Call Rail: the stage a run plays on ----------------------------------------------------------------------------------------
  const rail = createCallRail({ scene, materials, anchors: A });
  const batcher = createBatcher([treeRoot, ...scene.children.filter((c) => !before.has(c) && c.name === 'hedge-cast'), rail.group], scene);

  // ---- two islets, each its own group so it can bob ---------------------------------------------------------------------------------
  const islets = input.islets.map((built2, i) => {
    const at = built2.at;
    const g = new THREE.Group();
    g.name = `islet-${i}`;
    g.position.set(at[0], at[1], at[2]);
    const inner = new THREE.Group();
    inner.scale.setScalar(BLOCK);
    addMeshes(built2, inner);
    if (built2.bits.length) inner.add(createGrowth(materials.bit, built2.bits, built2.light, bitShape()));
    g.add(inner);
    for (const p of site.isletGlows[i] ?? []) life.addGlow({ parent: g, at: new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK), size: 2.0 });
    if (built2.fallBox) {
      const b = built2.fallBox;
      life.addFall(b.x0 * BLOCK, b.x1 * BLOCK, b.z0 * BLOCK, b.z1 * BLOCK, -0.15, 11, g, at[1]);
    }
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    bossy: bossy.position,
    landmark: metresOf(A.landmark),
    stage: metresOf(A.mazeCentre),
  });

  // Where Bossy hovers while a call plays: beside the first slot of the rail, so the cube and its tag stay in view.
  const stand = [rail.slot.x - 2.2, rail.slot.z + 1.4];

  // Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();
  // The stage module takes Bossy over while it plays: it sets this, and the cursor look rests.
  const control = { bossyBusy: false };

  // ---- frame --------------------------------------------------------------------------------------------------------------------------------------
  let envRef = null;
  let flash = 1;
  const wave = materials.shared.uWave.value;
  const fx = { windBoost: 0 };
  const rnd = mulberry32(0x1e3a7);

  // D14: the win moment's island half. The host emits run:win on a pass (blockyVictory.ts), then loops Bossy 0.6 s later.
  bus.on('run:win', () => {
    const reduced = !!ctx.reducedMotion;
    // the gold value rises from the rail to the Topiary Tree's top; the nodes light in traversal order as it lands (all at once when reduced)
    const lightTree = () => {
      if (reduced) tree.lightAll(true);
      else nodes.forEach((_, i) => timeline.at(i * 0.42, () => tree.lightNode(i, true)));
    };
    if (reduced) {
      rail.whenReturned(lightTree);
      cast.curl(true);
      return;
    }
    rail.whenReturned(() => rail.lift(tree.top, 1.5, lightTree));
    // fireworks from the tree's top: seven over four seconds (they wait for the value to arrive)
    for (let i = 0; i < 7; i++) {
      const apex = new THREE.Vector3(-18 + rnd() * 36, 14 + rnd() * 8, -12 + rnd() * 20);
      timeline.at(1.2 + i * 0.57, () => {
        launchFirework({
          glow: pools.glow,
          at: (d, fn) => timeline.at(d, fn),
          from: tree.top,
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
    // the golden wave, across the whole island from the maze's middle
    timeline.at(0.2, () => {
      const c = metresOf(A.mazeCentre);
      wave.set(c.x, c.z, 0, 1);
      tweens.to(wave, { z: 52 }, { duration: 2.6, ease: ease.outCubic });
      tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9, ease: ease.linear });
    });
    // every window flashes on, the fountain jet climbs to 6 m, the hedgehogs roll up
    const o = { v: 1 };
    tweens.to(o, { v: 2.6 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (flash = o.v) });
    tweens.to(o, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (flash = o.v) });
    life.jetBoost(true);
    timeline.at(4.2, () => life.jetBoost(false));
    cast.curl(true);
    timeline.at(4.6, () => cast.curl(false));
  });
  bus.on('run:start', () => {
    tree.lightAll(false);
    life.jetBoost(false);
    cast.curl(false);
  });

  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind + fx.windBoost;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night * 0.4;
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
    life.update(dt, t, ctx.env);
    cast.update(dt, t, bossy.position);
    rail.update(dt);
    batcher.update();
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;
    const calm = ctx.reducedMotion ? 0 : 1;
    for (const s of swifts) {
      const a = s.phase + t * s.speed * calm;
      const x = s.cx + Math.cos(a) * s.r;
      const z = s.cz + Math.sin(a) * s.r * 0.8;
      s.mesh.position.set(x, s.y + Math.sin(a * 3) * 0.8, z);
      const dx = -Math.sin(a) * Math.sign(s.speed);
      const dz = Math.cos(a) * 0.8 * Math.sign(s.speed);
      s.mesh.rotation.set(0, Math.atan2(dx, dz), -0.45 * Math.sign(s.speed));
    }
  }

  const world = {
    name: 'Hedge Maze',
    bossy,
    life,
    island,
    materials,
    rail,
    tree,
    cast,
    pools,
    fx,
    control,
    stand,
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
        'lantern glows': life.counts.glows(),
        fireflies: life.counts.fireflies,
        moths: life.counts.moths,
        swifts: swifts.length,
        hedgehogs: cast.hedgehogs.length,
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
  void smoothstep;
  void clamp;
  return world;
}
