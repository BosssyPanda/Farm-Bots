// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/index.js). Changes: D0, D1, D3. To re-sync: copy the file again and re-apply the named changes.
// Sample A, BLOCKY: assembles the block island, its sky and everything living on it, and reacts to the demo run.
// The island is built in half-metre blocks; the `land` group scales it to metres.

import * as THREE from 'three';
import { create as createHarvestPool } from './farm/harvestPool.mjs';
import { HARVEST_BOXES, HARVEST_STYLE, createHarvestShow } from './farm/harvestShow.mjs';
import { createMaterials } from './materials.mjs';
import { createGrowth, createField } from './bits.mjs';
import { toGeometry } from './voxels.mjs';
import { createSky } from './sky.mjs';
import { createLife } from './life.mjs';
import { createBossy } from './bossy.mjs';
import { sailArm } from './buildings/windmill.mjs';
import { wheelSegment } from './buildings/smalls.mjs';
import { BLOCK_NAMES } from './grid.mjs';
import { Particles, launchFirework, FIREWORK_PALETTES, srgb } from './shared/fx.mjs';
import { mulberry32, ease } from './shared/util.mjs';
import { getPlacedDecor, watchPlacedDecor } from './shared/equipped.mjs';
import { getPegs, onPut, sendPegScreens, watchGhost, watchPegs } from './shared/pegs.mjs';

const BLOCK = 0.5;

// D1: the island arrives built (`input`: the island worker's arrays, the light its plants read, and the field
// for the run's plot); the cursor is the host's `input.pointer` (NDC) instead of a window listener; the result
// lists its scene `roots` and has `dispose()`.
export function createWorld(ctx, input) {
  const { scene, bus, tweens, timeline, camera } = ctx;
  const before = new Set(scene.children);
  const rnd = mulberry32(20261212 ^ 0x5bd1);
  const materials = createMaterials();
  const island = input.island;
  let F = input.field.crop;
  ctx.field = { ...input.field.ctx };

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
  // D1: the run's plot, tilled as its own pad over the island's grass (D2); offset so it wins the depth test.
  const padMaterial = materials.block.clone();
  padMaterial.onBeforeCompile = materials.block.onBeforeCompile;
  padMaterial.customProgramCacheKey = materials.block.customProgramCacheKey;
  Object.assign(padMaterial, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const pad = new THREE.Mesh(toGeometry(input.field.pad), padMaterial);
  pad.receiveShadow = true;
  land.add(pad);

  const pools = {
    solid: new Particles(scene, 700),
    soft: new Particles(scene, 320, { opacity: 0.5 }),
    glow: new Particles(scene, 3000, { glow: true }),
  };
  let field = createField(materials.bit, F, tweens);
  land.add(field.mesh);
  // D3: a run on another plot re-tills the pad and re-lays the crop field in place; ctx.field keeps its identity.
  function setField(next) {
    pad.geometry.dispose();
    pad.geometry = toGeometry(next.pad);
    land.remove(field.mesh);
    field.mesh.geometry.dispose();
    field.mesh.dispose();
    F = next.crop;
    field = createField(materials.bit, F, tweens);
    land.add(field.mesh);
    for (const key of Object.keys(ctx.field)) delete ctx.field[key];
    Object.assign(ctx.field, next.ctx);
  }
  // D1: life reads the island's anchors, glows, fall, petals and coop yard, which the payload carries.
  const lifeIsland = { kit: { anchors: island.anchors, glows: island.glows }, fall: island.fall, petals: island.petals, coop: island.coop };
  const life = createLife({ scene, land, materials, island: lifeIsland, parts: { sailArm, wheelSegment }, pools, tweens, audio: ctx.audio });
  const sky = createSky(scene, 77, { fallAt: life.fallPoint });
  const A = island.anchors;
  const metres = (p) => new THREE.Vector3(p[0] * BLOCK, p[1] * BLOCK, p[2] * BLOCK);
  const bossy = createBossy({ scene, materials, tweens, pools, start: [A.bossy[0] * BLOCK, 0, A.bossy[2] * BLOCK] });

  // The decorations the player placed (save.cosmetics.placed): one fixed mesh and one moving mesh, loaded when the first one is placed.
  let decorLayer = null;
  let decorTicket = 0;
  let worldGone = false;
  land.userData.showDecor = (list) => {
    if (list.length === 0 && decorLayer === null) return;
    const ticket = ++decorTicket;
    import('./decor/index.mjs').then((decor) => {
      if (ticket !== decorTicket || worldGone) return;
      if (decorLayer === null) decorLayer = decor.createDecorLayer({ materials });
      if (!decorLayer.root.parent) scene.add(decorLayer.root);
      decorLayer.setItems(decor.itemsFromPlaced(list));
    });
  };
  watchPlacedDecor(land, (target, list) => target.userData.showDecor(list));

  // The shop's places (shared/pegs.mjs): free ones glow as wooden pegs on the ground, each with a lit outline of its site; every shown
  // place reports its spot on the screen so the shop can lay buttons over it. A thing put down throws a small burst of dust.
  const pegGroup = new THREE.Group();
  const pegGlow = [];
  const dust = [];
  const pegBlock = 0.5;
  const pegCentre = (site) => new THREE.Vector3((site.x + site.w / 2) * pegBlock, site.h * pegBlock, (site.y + site.d / 2) * pegBlock);
  const pegWood = new THREE.MeshStandardMaterial({ color: 0x8d5c36, roughness: 0.85 });
  const pegGeometry = new THREE.BoxGeometry(0.45, 1.6, 0.45);
  const outlineGeometry = new THREE.PlaneGeometry(1, 1);
  const dustGeometry = new THREE.BoxGeometry(0.09, 0.09, 0.09);
  const dustMaterial = new THREE.MeshBasicMaterial({ color: 0xe9d9b4, transparent: true });
  scene.add(pegGroup);
  function showPegs(list) {
    for (const child of [...pegGroup.children]) {
      pegGroup.remove(child);
      child.userData.ownMaterial?.dispose();
    }
    pegGlow.length = 0;
    for (const site of list) {
      if (site.kind !== 'free') continue;
      const centre = pegCentre(site);
      const post = new THREE.Mesh(pegGeometry, pegWood);
      post.position.set(centre.x, centre.y + 0.8, centre.z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.7), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
      cap.position.set(centre.x, centre.y + 1.7, centre.z);
      const glow = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.4, depthWrite: false });
      const outline = new THREE.Mesh(outlineGeometry, glow);
      outline.rotation.x = -Math.PI / 2;
      outline.scale.set(site.w * pegBlock, site.d * pegBlock, 1);
      outline.position.set(centre.x, centre.y + 0.03, centre.z);
      outline.userData.ownMaterial = glow;
      cap.userData.ownMaterial = cap.material;
      pegGroup.add(post, cap, outline);
      pegGlow.push(glow);
    }
  }
  watchPegs(land, (target, list) => showPegs(list));
  showPegs(getPegs());
  const stopPut = onPut((slot) => {
    const site = getPegs().find((entry) => entry.slot === slot) ?? null;
    const place = site ?? null;
    if (place === null) return;
    const centre = pegCentre(place);
    for (let i = 0; i < 12; i += 1) {
      const puff = new THREE.Mesh(dustGeometry, dustMaterial.clone());
      puff.position.set(centre.x + (Math.random() - 0.5) * place.w * pegBlock, centre.y + 0.05, centre.z + (Math.random() - 0.5) * place.d * pegBlock);
      scene.add(puff);
      dust.push({ mesh: puff, vx: (Math.random() - 0.5) * 0.8, vy: 0.6 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.8, life: 0.7 });
    }
  });
  // The thing being placed, half see-through on the place under the pointer or in focus (built from the decoration layer, loaded when first needed).
  let ghostRoot = null;
  let ghostTicket = 0;
  function showGhost(entry) {
    const ticket = ++ghostTicket;
    if (ghostRoot) {
      ghostRoot.layer.dispose();
      scene.remove(ghostRoot.layer.root);
      ghostRoot = null;
    }
    if (!entry) return;
    const site = getPegs().find((peg) => peg.slot === entry.slot);
    if (!site) return;
    import('./decor/index.mjs').then((decor) => {
      if (ticket !== ghostTicket || worldGone) return;
      const layer = decor.createDecorLayer({ materials });
      layer.setItems(decor.itemsFromPlaced([{ item: entry.item, slot: entry.slot, rotation: 0 }]));
      layer.root.traverse((object) => {
        if (!object.isMesh) return;
        const own = object.material.clone();
        own.transparent = true;
        own.opacity = 0.5;
        own.depthWrite = false;
        object.material = own;
      });
      scene.add(layer.root);
      ghostRoot = { layer };
    });
  }
  watchGhost(land, (target, entry) => showGhost(entry));
  const pegProbe = new THREE.Vector3();
  let pegClock = 0;
  // Places the camera cannot see (behind the barn, say) get no ring: one ray from the camera to the place against the island, one place per
  // frame, the answer kept for a while. The list keeps them for a screen reader.
  const hidden = new Map();
  const sight = new THREE.Raycaster();
  const sightDir = new THREE.Vector3();
  const sightTo = new THREE.Vector3();
  let sightAt = 0;
  function checkSight(sites) {
    if (sites.length === 0) return;
    sightAt = (sightAt + 1) % sites.length;
    const site = sites[sightAt];
    sightTo.copy(pegCentre(site));
    sightTo.y += 0.6;
    sightDir.copy(sightTo).sub(camera.position);
    const far = sightDir.length();
    sightDir.normalize();
    sight.set(camera.position, sightDir);
    sight.far = Math.max(0, far - 0.7);
    hidden.set(site.slot, sight.intersectObject(land, true).length > 0);
  }
  function updatePegs(dt, t) {
    for (const glow of pegGlow) glow.opacity = 0.3 + 0.25 * (0.5 + 0.5 * Math.sin(t * 3));
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const puff = dust[i];
      puff.life -= dt;
      puff.mesh.position.x += puff.vx * dt;
      puff.mesh.position.y += puff.vy * dt;
      puff.mesh.position.z += puff.vz * dt;
      puff.mesh.material.opacity = Math.max(0, puff.life / 0.7);
      if (puff.life <= 0) {
        scene.remove(puff.mesh);
        puff.mesh.material.dispose();
        dust.splice(i, 1);
      }
    }
    const sites = getPegs();
    pegClock += dt;
    if (sites.length === 0 || pegClock < 1 / 20) return;
    pegClock = 0;
    const out = [];
    for (const site of sites) {
      pegProbe.copy(pegCentre(site));
      pegProbe.y += 1.0;
      pegProbe.project(camera);
      if (pegProbe.z > 1) continue;
      const x = (pegProbe.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-pegProbe.y * 0.5 + 0.5) * window.innerHeight;
      if (x > -20 && x < window.innerWidth + 20 && y > -20 && y < window.innerHeight + 20) out.push({ slot: site.slot, kind: site.kind, x, y });
    }
    checkSight(sites);
    // Seen places only, at least 44 px apart (the first of two close rings stays); never fewer than 8 free ones.
    const seen = out.filter((spot) => hidden.get(spot.slot) !== true);
    const apart = [];
    for (const spot of seen) if (apart.every((kept) => Math.hypot(kept.x - spot.x, kept.y - spot.y) >= 44)) apart.push(spot);
    const freeKept = apart.filter((spot) => spot.kind === 'free').length;
    if (freeKept < 8) {
      for (const spot of out) {
        if (apart.includes(spot) || spot.kind !== 'free') continue;
        if (apart.every((kept) => Math.hypot(kept.x - spot.x, kept.y - spot.y) >= 44)) apart.push(spot);
        if (apart.filter((entry) => entry.kind === 'free').length >= 8) break;
      }
    }
    sendPegScreens(apart);
  }
  land.userData.showDecor(getPlacedDecor());

  // Two islets floating beside the island; they bob a little.
  // D1: built in the island worker, at the sample's places (look-samples commit 6362a5d, blocky/index.js).
  const islets = input.islets.map((built, i) => {
    const at = built.at;
    const g = new THREE.Group();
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

  Object.assign(ctx.points, {
    waterfall: life.fallPoint,
    windmillHub: metres(A.hub),
    barnRoof: metres(A.barnRoof),
    bossy: bossy.position,
  });

  // ------------------------------------------------------------ Bossy watches the cursor
  // D1: the host writes `input.pointer` ({ x, y } in NDC, `seen` once the cursor has moved over the scene).
  const pointer = new THREE.Vector2(0, 0);
  const ray = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6);
  const lookPoint = new THREE.Vector3();

  // ------------------------------------------------------------ the wheat counter, as a point in the world
  const counterTarget = new THREE.Vector3();
  const _v = new THREE.Vector3();
  // D1: null when the page shows no crops sign; harvest sparkles then rise and fade.
  let counterShown = false;
  function updateCounterTarget() {
    const p = ctx.ui.counterScreenPos();
    counterShown = p !== null;
    if (!counterShown) return;
    _v.set((p.x / window.innerWidth) * 2 - 1, -(p.y / window.innerHeight) * 2 + 1, 0.5).unproject(camera);
    _v.sub(camera.position).normalize();
    counterTarget.copy(camera.position).addScaledVector(_v, 14);
  }

  // ------------------------------------------------------------ reactions to the run
  const soil = srgb(0x6b4630);
  const soilLight = srgb(0x8b6142);
  const sparkle = srgb(0xffd27a, 3.6);
  const sparkleHot = srgb(0xfff2c4, 4.6);
  const sprout = srgb(0xb8f08a, 1.6);
  const wave = materials.shared.uWave.value;
  const f = ctx.field;
  let flash = 1;

  // The harvest's show, the same one as on the player's own farm: the crop bursts out of the soil and lands in the cart in front of
  // the field; several in a row count up over Bossy and sound higher each time.
  const harvestPool = createHarvestPool(materials.bit, HARVEST_BOXES);
  harvestPool.mesh.name = 'lesson-harvest';
  scene.add(harvestPool.mesh);
  const harvest = createHarvestShow({ style: HARVEST_STYLE, cartZ: 0, draw: (boxes) => harvestPool.draw(boxes), onTone: (streak) => ctx.audio.play('pluck', { step: streak - 1 }) });
  let harvesting = false;

  bus.on('run:start', () => {
    field.clear();
    harvest.clear();
  });
  bus.on('tile:plant', ({ c, r, x, z, crop }) => {
    field.plant(c, r, crop);
    for (let i = 0; i < 6; i++) {
      pools.solid.spawn({
        x: x + (rnd() - 0.5) * 0.4, y: 0.08, z: z + (rnd() - 0.5) * 0.4,
        vx: (rnd() - 0.5) * 2.4, vy: 1.6 + rnd() * 1.6, vz: (rnd() - 0.5) * 2.4,
        life: 0.5, size: 0.1, endSize: 0.04, gravity: 9.5, spin: 6, color: i % 2 ? soil : soilLight,
      });
    }
    pools.glow.spawn({ x, y: 0.3, z, vy: 0.6, life: 0.3, size: 0.34, endSize: 0.02, color: sprout });
  });
  bus.on('run:phase', ({ phase }) => {
    if (phase !== 'grow') return;
    // A golden wave crosses the field from the west; each tile ripens as it passes.
    wave.set(-60, f.z0 + f.rows / 2, 60 + f.x0 - 5, 1);
    tweens.to(wave, { z: 60 + f.x0 + f.cols + 5 }, { duration: 1.6, ease: ease.linear, onDone: () => (wave.w = 0) });
    for (let r = 0; r < f.rows; r++) {
      for (let c = 0; c < f.cols; c++) {
        if (field.tile(c, r).stage === 0) continue;
        const when = ((c + 5.5) / (f.cols + 10)) * 1.6;
        timeline.at(when, () => {
          field.grow(c, r, 2);
          pools.glow.spawn({ x: f.x0 + c + 0.5, y: 0.5, z: f.z0 + r + 0.5, vy: 1.2, life: 0.5, size: 0.2, endSize: 0.02, color: sparkle });
        });
        timeline.at(when + 0.24, () => field.grow(c, r, 3));
      }
    }
  });
  bus.on('tile:harvest', ({ c, r, x, z }) => {
    const { crop } = field.tile(c, r);
    if (!field.take(c, r)) return;
    harvest.setCartZ(f.z0 + f.rows + 0.7);
    harvest.harvest({ x, z, crop });
    for (let i = 0; i < 8; i++) {
      pools.glow.spawn({
        x: x + (rnd() - 0.5) * 0.5, y: 0.5 + rnd() * 0.5, z: z + (rnd() - 0.5) * 0.5,
        life: 0.55 + rnd() * 0.3, size: 0.17, endSize: 0.05, delay: i * 0.012,
        ...(counterShown ? { target: counterTarget, arc: 1.2 + rnd() * 1.6 } : { vy: 1.4 + rnd() * 0.8 }),
        color: i % 3 === 0 ? sparkleHot : sparkle,
      });
    }
  });
  bus.on('run:win', () => {
    // Fireworks from the barn roof: seven over four seconds.
    const from = ctx.points.barnRoof;
    for (let i = 0; i < 7; i++) {
      const apex = new THREE.Vector3(-20 + rnd() * 36, 13 + rnd() * 8, -10 + rnd() * 14);
      timeline.at(0.3 + i * 0.57, () => {
        ctx.audio.play('firework');
        launchFirework({
          glow: pools.glow,
          at: (d, fn) => timeline.at(d, fn),
          from,
          apex,
          palette: FIREWORK_PALETTES[i % FIREWORK_PALETTES.length],
          rnd,
          onBurst: () => {
            ctx.rig.addTrauma(0.22);
            life.startle();
            flash = Math.max(flash, 1.5);
          },
        });
      });
    }
    // The golden wave, this time across the whole island, from the middle of the field.
    timeline.at(0.2, () => {
      wave.set(f.x0 + f.cols / 2, f.z0 + f.rows / 2, 0, 1);
      tweens.to(wave, { z: 52 }, { duration: 2.6, ease: ease.outCubic });
      tweens.to(wave, { w: 0 }, { duration: 0.9, delay: 1.9, ease: ease.linear });
    });
    life.celebrate();
    // Every window flashes on.
    const o = { v: 1 };
    tweens.to(o, { v: 2.6 }, { duration: 0.25, ease: ease.outCubic, onUpdate: () => (flash = o.v) });
    tweens.to(o, { v: 1 }, { duration: 1.6, delay: 0.3, ease: ease.inOutSine, onUpdate: () => (flash = o.v) });
  });

  // ------------------------------------------------------------ frame
  let envRef = null;
  function applyEnv(env) {
    envRef = env;
    sky.apply(env);
    materials.shared.uBlockGain.value = env.lamps;
    materials.shared.uWet.value = env.rain;
    materials.shared.uWind.value = env.wind;
    const w = materials.water.uniforms;
    w.uLight.value.copy(env.water).multiplyScalar(0.55 + 0.45 * (1 - env.night));
    w.uGlow.value = env.night;
  }

  function update(dt, t) {
    materials.shared.uTime.value = t;
    if (envRef) {
      flash = Math.max(1, flash - dt * 1.2);
      materials.shared.uEmissiveGain.value = (envRef.emissive + 0.6 * (flash - 1)) * flash;
    }
    if (input.pointer.seen && !ctx.demo?.running) {
      ray.setFromCamera(pointer.set(input.pointer.x, input.pointer.y), camera);
      if (ray.ray.intersectPlane(groundPlane, lookPoint)) bossy.lookAt(lookPoint);
    } else {
      bossy.lookAt(null);
    }
    updateCounterTarget();
    field.update();
    bossy.update(dt, t);
    harvesting = harvest.update(dt, [bossy.state.x, bossy.state.baseY + 2.2, bossy.state.z], camera.quaternion);
    decorLayer?.update(dt, t);
    updatePegs(dt, t);
    life.update(dt, t, ctx.env, bossy.position, camera.position);
    for (const pool of Object.values(pools)) pool.update(dt);
    sky.update(t, ctx.renderer.getPixelRatio());
    for (const it of islets) it.g.position.y = it.baseY + Math.sin(t * 0.45 + it.phase) * 0.28;
  }

  // D1: everything the world added to the scene, for the host's one-time free.
  const roots = scene.children.filter((child) => !before.has(child));
  return {
    name: 'A · Blocky',
    bossy,
    get field() {
      return field;
    },
    life,
    island,
    materials,
    roots,
    applyEnv,
    update,
    // D1: takes the world out of the scene; the host's free disposes what the roots hold.
    dispose() {
      worldGone = true;
      decorLayer?.dispose();
      harvestPool.dispose();
      stopPut();
      ghostTicket += 1;
      ghostRoot?.layer.dispose();
      pegGeometry.dispose();
      outlineGeometry.dispose();
      dustGeometry.dispose();
      pegWood.dispose();
      dust.forEach((puff) => puff.mesh.material.dispose());
      for (const root of roots) root.removeFromParent();
    },
    setField,
    // D3: the host's replay sets tiles itself: a planted tile's next stage, or every stage at once without the pop.
    crops: {
      grow: (c, r, stage) => field.grow(c, r, stage),
      // A field laid anew (a run starts, the run is put away): the cart of the last run goes too.
      preset: (stageAt, cropAt) => {
        harvest.clear();
        field.preset(stageAt, cropAt);
      },
    },
    /** Crops are in the air or the count stands over Bossy: the frame loop goes on. */
    get harvesting() {
      return harvesting;
    },
    // For still pictures: fill the field without playing the run.
    presetField(kind) {
      if (kind === 'ripe') field.preset(() => 3);
      else if (kind === 'sprout') field.preset(() => 1);
      else if (kind === 'mixed') field.preset((c, r) => (r < 3 ? 3 : r < 5 ? 2 : r < 7 ? 1 : 0));
      else field.clear();
    },
    inventory() {
      return {
        ...island.inventory,
        islets: islets.length,
        birds: life.counts.birds,
        chickens: life.counts.hens,
        'lantern glows': life.counts.glows,
        fireflies: life.counts.fireflies,
        'rain streaks': life.counts.rain,
        clouds: sky.clouds,
        'cloud blocks': sky.cloudCount,
        stars: 1800,
        bossy: 1,
        'block colours': BLOCK_NAMES.length - 1,
        'small plant cubes': island.bits.length,
      };
    },
  };
}
