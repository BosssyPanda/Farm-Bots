// Adapted from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/index.js). Changes: D0, D1, D12, D13, D14, D15, D18. To re-sync: copy the sample's index.js again and re-apply the named changes.
// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the site data the
//     scene reads); the cursor is the host's `input.pointer` (NDC) instead of a window listener; the result lists its
//     scene `roots` and has `dispose()`. The sample's createWorld built the town on the page: here that runs in the worker.
// D12: the camera poses, the screen text and the document title are not here: they are the scene's data
//     (components/world/islands/market-town/blockyScene.ts).
// D13: the dev page's scripted sorting demo loads on first use (`createDemo`, its own chunk); a run's frames play on the Row
//     through the stage module (components/world/islands/market-town/marketReplay.ts), not through demo.js.
// D14: the win moment's island half (bell, pigeons, cheering shoppers, wind, streamers, Bossy to his stand) listens to the host's
//     `run:win`, as Home Farm's world does; the demo's startWin does the same for the dev page's scripted run.
// D15: the world exposes `stand` (where Bossy stands for his victory loop).
// D18: the cast, the Sorting Row and the moving parts are drawn through the batcher (../../batch.mjs): meshes that share a geometry
//      and a material become one instanced draw, with the same look.
//
// What the stage reads:
//   world.stage  { stacks[{ group, tray, crates, height, slot, setHeight }], slotPosition(i), plates[{ set(n) }], rails, ledger }
//   world.cast   { shoppers[], donkey, cat, pigeons[] }   world.living (cast and clock)   world.parts (bracket, gold trays, lids, pennants)

import * as THREE from 'three';
import { createMaterials } from '../../materials.mjs';
import { toGeometry } from '../../voxels.mjs';
import { createGrowth } from '../../bits.mjs';
import { createSky } from '../../sky.mjs';
import { createBossy } from '../../bossy.mjs';
import { BLOCK_NAMES } from '../../grid.mjs';
import { Particles, srgb } from '../../shared/fx.mjs';
import { STAGE } from './stageSpec.mjs';
import { createStage } from './stage.mjs';
import { createCast } from './cast.mjs';
import { createMarketLife } from './marketLife.mjs';
import { createMoveParts } from './moveParts.mjs';
import { createLiving } from './living.mjs';
import { createBatcher } from '../../batch.mjs';

const BLOCK = 0.5;
/** Where Bossy hovers at the west end of the Sorting Row, facing the player. */
const BOSSY_START = [-10.3, 0, 3.6];
/** Where he stands for his victory loop (demo.js WIN_STAND). */
const WIN_STAND = [0, STAGE.trayZ + 2.6];
const FLAGS = [srgb(0x2f8f8b), srgb(0xf0a93a), srgb(0x7a3b5e), srgb(0xf7f4ee)];

export function createMarketWorld(ctx, input) {
  const { scene, tweens, camera, bus } = ctx;
  const before = new Set(scene.children);
  const materials = createMaterials();
  const island = input.island;
  const site = input.site;
  const dress = site.dress;
  ctx.field = { x0: STAGE.rect.x0, z0: STAGE.rect.z0, cols: 18, rows: 5 };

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
  const lifeIsland = { kit: { glows: island.glows }, fall: site.fall, petals: site.petals };
  const life = createMarketLife({ scene, materials, island: lifeIsland, dress, pools });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });

  const bossy = createBossy({ scene, materials, tweens, pools, start: BOSSY_START, reducedMotion: !!ctx.reducedMotion });

  // The Sorting Row and the cast (not part of the island mesh).
  const stage = createStage({ scene, materials, dress });
  const cast = createCast({ scene, materials, dress });
  const parts = createMoveParts({ scene, materials, stage, dress });
  const living = createLiving({ cast, parts, bossy: bossy.position, reduced: !!ctx.reducedMotion });
  const batcher = createBatcher([cast.group, stage.group, parts.root], scene);
  // The win moment blows harder on the island's plants (the baked bunting cannot flap): the win raises this and lets it fall.
  const fx = { windBoost: 0 };

  // Two islets, each its own group so it can bob. D1: built in the island worker, at the sample's places.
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
    if (built.fallBox) {
      const b = built.fallBox;
      life.addFall(b.x0 * BLOCK, b.x1 * BLOCK, b.z0 * BLOCK, b.z1 * BLOCK, -0.15, 11, g, at[1]);
    }
    scene.add(g);
    return { g, baseY: at[1], phase: i * 2.1 };
  });

  const m3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    windmillHub: m3(dress.clockCentre),
    barnRoof: m3(dress.spire),
    bossy: bossy.position,
  });

  // Bossy watches the cursor (as at Home Farm). D1: the host writes `input.pointer`.
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();

  // The stage module (or the dev demo) takes Bossy over while it plays: it sets this, and the cursor look rests.
  const control = { bossyBusy: false };

  // D14: the win moment's island half. The host emits run:win on a pass (blockyVictory.ts), then loops Bossy 0.6 s later.
  let windUntil = -1;
  let streamUntil = -1;
  let clockNow = 0;
  const rnd = (() => {
    let s = 0x2f6e2b1;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  bus.on('run:win', () => {
    living.ringBell(3, 0.95);
    living.burst(clockNow);
    living.cheer(true);
    windUntil = clockNow + 3.2;
    streamUntil = clockNow + 2.6;
    bossy.moveTo(WIN_STAND[0], WIN_STAND[1], 0.6);
    tweens.to(bossy.state, { lift: 0.3 }, { duration: 0.5 });
  });
  bus.on('run:start', () => {
    living.cheer(false);
    windUntil = streamUntil = -1;
  });

  let envRef = null;
  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind + fx.windBoost;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night;
  }

  function winFx(dt) {
    const gust = windUntil > clockNow ? 1 : 0;
    fx.windBoost += ((gust ? (ctx.reducedMotion ? 0.25 : 0.85) : 0) - fx.windBoost) * Math.min(1, dt * 3);
    if (streamUntil > clockNow && !ctx.reducedMotion) {
      const lines = dress.lines;
      let want = dt * 36;
      while (want > 0) {
        if (want < 1 && rnd() > want) break;
        want -= 1;
        const L = lines[(rnd() * lines.length) | 0];
        const s = rnd();
        pools.solid.spawn({
          x: (L.a[0] + (L.b[0] - L.a[0]) * s) * 0.5, y: (L.a[1] + (L.b[1] - L.a[1]) * s) * 0.5 - 0.5, z: (L.a[2] + (L.b[2] - L.a[2]) * s) * 0.5,
          vx: 2.2 + rnd() * 2.6, vy: 0.3 + rnd() * 1.1, vz: (rnd() - 0.5) * 1.6,
          life: 1.8, size: 0.14, endSize: 0.1, color: FLAGS[(rnd() * 4) | 0], gravity: 0.25, drag: 0.35, spin: 5,
        });
      }
    }
  }

  function update(dt, t) {
    clockNow = t;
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
    stage.update(dt, t);
    living.update(dt, t);
    winFx(dt);
    batcher.update();
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;
  }

  // D13: the dev page's scripted sorting demo, loaded on first use.
  const world = {
    name: 'Market Town',
    bossy,
    life,
    island,
    materials,
    stage,
    cast,
    parts,
    living,
    pools,
    fx,
    control,
    stand: WIN_STAND,
    dress,
    roots: [],
    applyEnv,
    update,
    presetField() {}, // Home Farm's crop field does not exist here
    async createDemo(extras) {
      const { createMarketDemo } = await import('./demo.mjs');
      return createMarketDemo({ ...ctx, ...extras, world });
    },
    dispose() {
      batcher.dispose();
      for (const root of world.roots) root.removeFromParent();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        'clutter props': dress.clutter,
        'crate stacks': stage.stacks.length,
        shoppers: cast.shoppers.length,
        pigeons: cast.pigeons.length,
        'lantern glows': life.counts.glows,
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
