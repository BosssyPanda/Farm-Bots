// The player's own farm in 3D: crops, soil, machines and the moves of a run, standing in the running Home Farm world.
// The border is typed in farm.d.mts. Three draw calls carry the whole field (crops, soil, effects), one more the machines'
// fixed parts and one the machines' moving parts; everything is instanced boxes in the island's own materials, so the
// evening light, the wind and the shadows are the island's. Nothing here is loaded before the farm opens.
import * as THREE from 'three';
import { GeoBuilder } from '../voxels.mjs';
import { CROP_BOXES, MAX_CROP_BOXES, MACHINE_AT, MOVERS, digitBoxes, giantGourd, machineStatic } from './models.mjs';
import { GOLDEN_COINS } from './harvestFx.mjs';
import { create as createHarvestPool } from './harvestPool.mjs';
import { HARVEST_BOXES, HARVEST_STYLE, createHarvestShow } from './harvestShow.mjs';

export const FARM_CROPS = Object.freeze(['WHEAT', 'CORN', 'CARROT', 'PUMPKIN', 'SUNFLOWER', 'BERRY', 'PETAL', 'MELON', 'CLOVER', 'GOURD']);
export const FARM_MACHINES = Object.freeze(['seed-hopper', 'sprinkler', 'row-cart', 'packing-press', 'bin-silo', 'price-board', 'sorting-shelf', 'crate-stacker', 'tractor-bench']);
export const FARM_SIZES = Object.freeze([{ width: 6, height: 4 }, { width: 8, height: 6 }, { width: 10, height: 8 }, { width: 12, height: 8 }]);
// Grow ticks (full speed) for the picture's stages, the same numbers as the engine's Crop.java (tests/world/farm/growTicks.test.ts compares them):
// with a longer time here a ripe crop would never look ripe, because the save stops counting when the crop is ripe.
export const GROW_TICKS = Object.freeze({ WHEAT: 4, CORN: 6, PUMPKIN: 10, CARROT: 5, SUNFLOWER: 8, BERRY: 7, PETAL: 5, MELON: 12, CLOVER: 3, GOURD: 14 });
export function stageFor(crop, growth) {
  const f = growth / (2 * (GROW_TICKS[crop] ?? 8));
  return f >= 1 ? 3 : f >= 0.6 ? 2 : f >= 0.25 ? 1 : 0;
}
export function tileViewOf(tile) {
  if (tile.crop === null) return { crop: null, stage: 0, moisture: tile.moisture };
  const view = { crop: tile.crop, stage: stageFor(tile.crop, tile.growth), moisture: tile.moisture };
  if (tile.number !== undefined) view.number = tile.number;
  if (tile.group !== undefined) view.group = tile.group;
  return view;
}

const COLS = 12, ROWS = 8, MAXB = MAX_CROP_BOXES;
const X0 = -6, Z0 = 1;                    // the island's own 12 x 8 field: tile (0,0)'s north-west corner, metres
const SOIL_TOP = 0.07;
const SOIL = [0xb58f60, 0x92704a, 0x6d4d33, 0x4a3221];  // dry to wet, 4 steps
const GRASS = 0x6fa04a;
const tileX = (x) => X0 + x + 0.5, tileZ = (y) => Z0 + y + 0.5;
const soilStep = (m) => (m < 10 ? 0 : m < 40 ? 1 : m < 70 ? 2 : 3);
const outBack = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

function instanced(material, capacity, shadow) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  attr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aBit', attr);
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _c.set(1, 1, 1)); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.userData.noPick = true; mesh.userData.farm = true;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < capacity; i++) mesh.setMatrixAt(i, zero);
  return { mesh, attr };
}

export function mountFarm(mount) {
  const { scene } = mount; const camera = mount.camera ?? null;
  const land = mount.land ?? scene.getObjectByName('island');
  let blockMat = mount.blockMaterial ?? null, bitMat = null;
  land.traverse((o) => {
    if (o.isInstancedMesh && o.count === COLS * ROWS * 18) o.visible = false;   // the island's own sample field
    if (!bitMat && o.isInstancedMesh && o.material && o.material.defines && 'BIT' in o.material.defines) bitMat = o.material;
    if (!blockMat && o.isMesh && !o.isInstancedMesh && o.material && o.material.onBeforeCompile && !o.material.polygonOffset) blockMat = o.material;
  });
  if (!bitMat || !blockMat) throw new Error('farm: the island world has no block or bit material');
  let reduced = mount.reducedMotion, speed = 1, width = mount.width, height = mount.height;
  let fw = mount.field.width, fh = mount.field.height;
  let opened = { crops: [...mount.opened.crops], machines: [...mount.opened.machines] };
  const root = new THREE.Group(); root.name = 'farm'; scene.add(root);
  const crops = instanced(bitMat, COLS * ROWS * MAXB, false); root.add(crops.mesh);
  const soil = instanced(bitMat, COLS * ROWS, false); root.add(soil.mesh);
  const FX = 520; const fx = instanced(bitMat, FX, false); root.add(fx.mesh);
  const DYN = 1500; const dyn = instanced(bitMat, DYN, true); root.add(dyn.mesh);
  let staticMesh = null;
  const coinListeners = new Set(), landListeners = new Set(), toneListeners = new Set();
  // The harvest's show: crops burst out and land in the cart in front of the field (harvestShow.mjs). The Row Cart, once it stands, is that cart.
  const pool = createHarvestPool(bitMat, HARVEST_BOXES); root.add(pool.mesh);
  const cartLine = () => (opened.machines.includes('row-cart') ? MACHINE_AT['row-cart'].z : Z0 + fh + 0.7);
  const show = createHarvestShow({
    style: mount.harvestStyle ?? HARVEST_STYLE, cartZ: cartLine(), reduced, draw: (boxes) => pool.draw(boxes),
    onLand: (golden) => {
      if (golden) { const s = screenOf(show.cartX, 1.4, cartLine()); for (const cb of coinListeners) cb({ x: s.x, y: s.y, coins: GOLDEN_COINS }); }
      for (const cb of landListeners) cb();
    },
    onTone: (streak, golden) => { for (const cb of toneListeners) cb(streak, golden); },
  });
  const LEVEL = new THREE.Quaternion();
  const head = () => mount.head?.() ?? [tileX(0), 2.2, tileZ(0)];

  // ---------------------------------------------------------------- tiles
  const tiles = [];
  for (let i = 0; i < COLS * ROWS; i++) tiles.push({ i, x: i % COLS, y: Math.floor(i / COLS), crop: null, stage: 0, number: undefined, group: undefined, moisture: 0, scale: 1, squash: 1, lift: 0, flash: 0, gold: 0, soilK: 1, soilDelay: 0, hidden: false, dirty: true, sd: true });
  const inField = (t) => t.x < fw && t.y < fh;
  const writeBoxes = (list, base, ox, oy, oz, scale, squash, flash, gold, still) => {
    let k = 0;
    for (const [cx, y0, cz, sx, sy, sz, col, sway] of list) {
      if (k >= MAXB) break;
      const idx = base + k++;
      _p.set(ox + cx * scale, oy + (y0 + sy / 2) * scale * squash, oz + cz * scale);
      _s.set(sx * scale, sy * scale * squash, sz * scale);
      _m.compose(_p, _q.identity(), _s); crops.mesh.setMatrixAt(idx, _m);
      _c.setHex(col); if (flash > 0) _c.lerp(_c.clone().setRGB(1, 0.95, 0.7), flash * 0.6); if (gold > 0) _c.lerp(_c.clone().setHex(0xffc21f), gold);
      crops.mesh.setColorAt(idx, _c);
      const wgt = still || reduced ? 0 : sway;
      const y1 = oy + y0 * scale;
      crops.attr.setXYZW(idx, Math.min(1.6, y1 * 0.45 * wgt), Math.min(1.6, (y1 + sy * scale) * 0.45 * wgt), 0.25, 0);
    }
    for (; k < MAXB; k++) { _m.makeScale(0, 0, 0); crops.mesh.setMatrixAt(base + k, _m); }
  };
  const groupOf = new Map();
  const rebuildGroups = () => {
    groupOf.clear();
    for (const t of tiles) if (t.crop === 'GOURD' && t.stage === 3 && t.group !== undefined && inField(t)) { const g = groupOf.get(t.group) ?? []; g.push(t); groupOf.set(t.group, g); }
  };
  const writeTile = (t) => {
    t.dirty = false;
    const base = t.i * MAXB; const wx = tileX(t.x), wz = tileZ(t.y);
    let list = [];
    let owner = true;
    if (t.crop !== null && inField(t) && !t.hidden) {
      const grp = t.crop === 'GOURD' && t.stage === 3 && t.group !== undefined ? groupOf.get(t.group) : null;
      if (grp && grp.length > 1) {
        const minI = Math.min(...grp.map((g) => g.i));
        if (t.i !== minI) owner = false;
        else { const xs = grp.map((g) => g.x), ys = grp.map((g) => g.y); const gw = Math.max(...xs) - Math.min(...xs) + 1, gh = Math.max(...ys) - Math.min(...ys) + 1; list = giantGourd(gw, gh); const cx = (Math.min(...xs) + Math.max(...xs)) / 2 - t.x, cz = (Math.min(...ys) + Math.max(...ys)) / 2 - t.y; list = list.map((b) => [b[0] + cx, b[1], b[2] + cz, ...b.slice(3)]); }
      } else list = CROP_BOXES(t.crop, t.stage, t.number);
      if (t.crop === 'BERRY' && t.stage >= 2 && t.number !== undefined) list = list.concat(digitBoxes(t.number, 1.0));
    }
    writeBoxes(owner ? list : [], base, wx, SOIL_TOP + t.lift, wz, t.scale, t.squash, t.flash, t.gold, t.crop === 'GOURD' && false);
  };
  const writeSoil = (t) => {
    t.sd = false;
    const open = inField(t);
    const k = Math.max(0, Math.min(1, t.soilK));
    const h = open ? SOIL_TOP : SOIL_TOP + 0.01;
    _p.set(tileX(t.x), (h * k) / 2 - (1 - k) * 0.2, tileZ(t.y)); _s.set(0.98, Math.max(0.001, h * k), 0.98);
    _m.compose(_p, _q.identity(), _s); soil.mesh.setMatrixAt(t.i, _m);
    _c.setHex(open ? SOIL[soilStep(t.moisture)] : GRASS); soil.mesh.setColorAt(t.i, _c);
    soil.attr.setXYZW(t.i, 0, 0, 0.3, 0);
  };
  let dirtyAll = true;
  const flush = () => {
    if (dirtyAll) { rebuildGroups(); for (const t of tiles) { t.dirty = true; t.sd = true; } dirtyAll = false; }
    let c = false, s = false;
    for (const t of tiles) { if (t.dirty) { writeTile(t); c = true; } if (t.sd) { writeSoil(t); s = true; } }
    if (c) { crops.mesh.instanceMatrix.needsUpdate = true; crops.mesh.instanceColor.needsUpdate = true; crops.attr.needsUpdate = true; }
    if (s) { soil.mesh.instanceMatrix.needsUpdate = true; soil.mesh.instanceColor.needsUpdate = true; soil.attr.needsUpdate = true; }
  };
  const applyField = (field, instantSoil) => {
    fw = field.width; fh = field.height;
    for (const t of tiles) { const v = inField(t) ? field.tiles[t.y * field.width + t.x] : null; t.crop = v ? v.crop : null; t.stage = v ? v.stage : 0; t.moisture = v ? v.moisture : 0; t.number = v ? v.number : undefined; t.group = v ? v.group : undefined; t.scale = 1; t.squash = 1; t.lift = 0; t.flash = 0; t.gold = 0; t.hidden = false; if (instantSoil) t.soilK = 1; }
    dirtyAll = true;
  };
  applyField(mount.field, true);

  // ---------------------------------------------------------------- effects (one instanced mesh of small cubes)
  const parts = [];
  const spawn = (x, y, z, vx, vy, vz, size, hex, life, grav = 9, shrink = true) => {
    if (parts.length >= FX) parts.shift();
    parts.push({ x, y, z, vx, vy, vz, size, hex, life, age: 0, grav, shrink });
  };
  const dust = (x, z, n = 6, hex = 0xd8c39a) => { if (reduced) return; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random(); spawn(x, SOIL_TOP + 0.05, z, Math.cos(a) * 0.9, 1.1 + Math.random() * 0.6, Math.sin(a) * 0.9, 0.07, hex, 0.45); } };
  const drops = (x, z, radius, n) => { if (reduced) return; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; const r = radius * (0.5 + 0.5 * Math.random()); spawn(x, 1.4, z, Math.cos(a) * r * 1.1, 0.5 + Math.random() * 1.5, Math.sin(a) * r * 1.1, 0.07, i % 3 ? 0x8fd3f0 : 0xeaf7fb, 0.9, 9); } };
  const coinsAt = (x, y, z, n) => { if (reduced) return; for (let i = 0; i < Math.min(n, 8); i++) { spawn(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 1.4, 2.4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.4, 0.16, i % 2 ? 0xffc21f : 0xf2b92a, 0.9, 8, false); } };
  function flushFx() {
    let i = 0;
    for (const p of parts) {
      const k = p.age / p.life; const s = p.size * (p.shrink ? 1 - k * 0.7 : 1);
      _p.set(p.x, p.y, p.z); _s.set(s, s, s); _m.compose(_p, _q.identity(), _s); fx.mesh.setMatrixAt(i, _m); fx.mesh.setColorAt(i, _c.setHex(p.hex)); fx.attr.setXYZW(i, 0, 0, 0.5, 0); i++;
    }
    _m.makeScale(0, 0, 0); for (let j = i; j < Math.min(FX, i + 8); j++) fx.mesh.setMatrixAt(j, _m);
    fx.mesh.instanceMatrix.needsUpdate = true; fx.mesh.instanceColor.needsUpdate = true; fx.attr.needsUpdate = true;
  }

  // ---------------------------------------------------------------- machines
  const open = (m) => opened.machines.includes(m);
  const ent = {};         // dynamic entities: name -> { at: [x,y,z], boxes, rot, scale, show }
  const buildMachines = () => {
    if (staticMesh) { root.remove(staticMesh); staticMesh.geometry.dispose(); staticMesh = null; }
    const b = new GeoBuilder(); let any = false;
    for (const id of opened.machines) {
      const at = MACHINE_AT[id]; if (!at) continue; any = true;
      const cs = Math.cos(at.ry), sn = Math.sin(at.ry);
      for (const [x0, y0, z0, x1, y1, z1, col] of machineStatic(id, { width: fw, height: fh })) {
        // a rotation about y is only used for the hopper and the stacker (small angles / quarter-ish turns): rotate the box centre, keep it axis-aligned
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
        const rx = cx * cs + cz * sn, rz = -cx * sn + cz * cs; const swap = Math.abs(sn) > 0.7; const w = swap ? hd : hw, d = swap ? hw : hd;
        b.box(at.x + rx - w, y0, at.z + rz - d, at.x + rx + w, y1, at.z + rz + d, col);
      }
    }
    if (any) { staticMesh = new THREE.Mesh(b.build(), blockMat); staticMesh.castShadow = true; staticMesh.receiveShadow = true; staticMesh.frustumCulled = false; staticMesh.userData.noPick = true; staticMesh.userData.farm = true; root.add(staticMesh); }
    // moving parts
    for (const k of Object.keys(ent)) delete ent[k];
    const E = (name, at, boxes, extra = {}) => { ent[name] = { at: [...at], boxes, rot: 0, scale: [1, 1, 1], show: true, ...extra }; };
    const box = (x0, y0, z0, x1, y1, z1, c) => [x0, y0, z0, x1, y1, z1, c];
    if (open('row-cart')) {
      const at = MACHINE_AT['row-cart'];
      E('cart', [tileX(0), 0.07, at.z], [box(-0.5, 0.28, -0.32, 0.5, 0.34, 0.32, 0x8a5a2e), box(-0.5, 0.34, -0.32, 0.5, 0.62, -0.26, 0x6b4a2f), box(-0.5, 0.34, 0.26, 0.5, 0.62, 0.32, 0x6b4a2f), box(-0.5, 0.34, -0.32, -0.44, 0.62, 0.32, 0x6b4a2f), box(0.44, 0.34, -0.32, 0.5, 0.62, 0.32, 0x6b4a2f), box(-0.36, 0, -0.38, -0.12, 0.28, -0.32, 0x3a3d42), box(0.12, 0, -0.38, 0.36, 0.28, -0.32, 0x3a3d42), box(-0.36, 0, 0.32, -0.12, 0.28, 0.38, 0x3a3d42), box(0.12, 0, 0.32, 0.36, 0.28, 0.38, 0x3a3d42), box(-0.4, 0.34, -0.22, 0.05, 0.6, 0.22, 0xf0b73a)], { load: 0 });
    }
    if (open('packing-press')) { E('press', [-1.0, 0, 0.35], [box(-0.55, 1.15, -0.4, 0.2, 1.3, -0.12, 0x9aa1a8), box(-0.1, 0.75, -0.3, 0.1, 1.15, -0.2, 0x9aa1a8)]); E('packs', [MOVERS.packs[0], MOVERS.packs[1], MOVERS.packs[2]], [], { n: 3 }); }
    if (open('bin-silo')) for (let i = 0; i < 8; i++) E('bin' + i, [MOVERS.bins[i][0], MOVERS.bins[i][1], MOVERS.bins[i][2] + 0.235], [], { level: [0.3, 0.6, 0.2, 0.8, 0.1, 0.5, 0.4, 0.7][i], spill: 0 });
    if (open('price-board')) for (let i = 0; i < 8; i++) E('price' + i, [MOVERS.priceBars[i][0], MOVERS.priceBars[i][1], MOVERS.priceBars[i][2]], [box(-0.12, 0, 0, 0.12, 0.22 + i * 0.12, 0.05, 0xb98a55)], { lit: i === 3 ? 1 : 0 });
    if (open('sorting-shelf')) { const sizes = [4, 2, 7, 1, 5, 8, 3, 6]; for (let i = 0; i < 8; i++) { const w = 0.1 + 0.035 * sizes[i]; E('slot' + i, [MOVERS.melons[i][0], MOVERS.melons[i][1], MOVERS.melons[i][2]], [box(-w, 0, -w * 0.9, w, w * 1.6, w * 0.9, 0x2d7a36), box(-w * 0.3, 0.02, -w * 0.92, w * 0.3, w * 1.5, w * 0.92, 0x7fcf62), box(-w * 0.2, w * 1.6, -0.02, w * 0.2, w * 1.75, 0.02, 0x4f8a3c)], { size: sizes[i] }); } }
    if (open('crate-stacker')) for (let i = 0; i < 6; i++) E('crate' + i, [MOVERS.crates[0], MOVERS.crates[1] + i * 0.3, MOVERS.crates[2]], [box(-0.38, 0, -0.38, 0.38, 0.28, 0.38, i % 2 ? 0xb88a55 : 0xc4955e), box(-0.38, 0.12, -0.39, 0.38, 0.16, 0.39, 0x6b4a2f)], { show: i < 4 });
    if (open('tractor-bench')) for (let r = 0; r < 8; r++) E('tractor' + r, [MOVERS.tractors, 0.07, Z0 + r + 0.5], [box(-0.38, 0.2, -0.24, 0.34, 0.5, 0.24, 0xd4483a), box(-0.38, 0.5, -0.2, -0.02, 0.9, 0.2, 0xd4483a), box(-0.42, 0.9, -0.24, 0.02, 0.98, 0.24, 0xf0c040), box(0.12, 0.5, -0.08, 0.3, 0.7, 0.08, 0xd4483a), box(0.28, 0.5, -0.04, 0.34, 0.66, 0.04, 0x3a3d42), box(-0.44, 0, -0.32, -0.04, 0.46, -0.2, 0x24201c), box(-0.44, 0, 0.2, -0.04, 0.46, 0.32, 0x24201c), box(0.1, 0, -0.28, 0.34, 0.26, -0.2, 0x24201c), box(0.1, 0, 0.2, 0.34, 0.26, 0.28, 0x24201c), box(-0.3, 0.98, -0.02, -0.26, 1.06, 0.02, 0xfaf4e6)], { show: r < fh });
    if (open('sprinkler')) E('sprarm', [MOVERS.sprarm[0], MOVERS.sprarm[1], MOVERS.sprarm[2]], [box(-0.4, 0, -0.04, 0.4, 0.06, 0.04, 0xc8962e), box(-0.04, 0, -0.4, 0.04, 0.06, 0.4, 0xc8962e)], { spin: 0 });
    if (open('seed-hopper')) E('hopperLoad', [MOVERS.hopperLoad[0], MOVERS.hopperLoad[1], MOVERS.hopperLoad[2]], [], { fill: 0.6 });
  };
  const flushDyn = () => {
    let i = 0;
    const out = new THREE.Matrix4(), pos = new THREE.Vector3(), siz = new THREE.Vector3(), qq = new THREE.Quaternion(), ee = new THREE.Euler();
    const put = (hex) => { if (i < DYN) { dyn.mesh.setMatrixAt(i, out); dyn.mesh.setColorAt(i, _c.setHex(hex)); dyn.attr.setXYZW(i, 0, 0, 0.3, 0); i++; } };
    for (const [name, e] of Object.entries(ent)) {
      if (!e.show) continue;
      if (name.startsWith('bin')) {
        pos.set(e.at[0], 0.12 + 0.38, e.at[2] + 0.005); siz.set(0.2, 0.76, 0.03); out.compose(pos, qq.identity(), siz); put(0x3a2616); if (e.level > 0) { pos.set(e.at[0], 0.12 + e.level * 0.38, e.at[2] + 0.02); siz.set(0.2, e.level * 0.76, 0.03); out.compose(pos, qq.identity(), siz); put(0xffc21f); }
        if (e.spill > 0) { pos.set(e.at[0], 1.08, e.at[2] - 0.2); siz.set(0.4, 0.14, 0.4); out.compose(pos, qq.identity(), siz); put(0xffc21f); }
        continue;
      }
      if (name === 'packs') { for (let k = 0; k < e.n; k++) { pos.set(e.at[0] - 0.4 + (k % 3) * 0.4, e.at[1] + Math.floor(k / 3) * 0.2, e.at[2]); siz.set(0.3, 0.18, 0.3); out.compose(pos, qq.identity(), siz); put(0xe7d3a0); } continue; }
      if (name === 'hopperLoad') { pos.set(e.at[0], 1.5 + (0.05 + e.fill * 0.14) / 2, e.at[2]); siz.set(0.9, 0.05 + e.fill * 0.14, 0.72); out.compose(pos, qq.identity(), siz); put(0xe7bc62); continue; }
      qq.setFromEuler(ee.set(0, e.rot, 0));
      for (const [x0, y0, z0, x1, y1, z1, col] of e.boxes) {
        pos.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyQuaternion(qq).add(_p.set(e.at[0], e.at[1], e.at[2]));
        siz.set(x1 - x0, y1 - y0, z1 - z0); out.compose(pos, qq, siz);
        const lit = name.startsWith('price') && e.lit ? 0xffe27a : col;
        put(lit);
      }
    }
    out.makeScale(0, 0, 0); for (let j = i; j < Math.min(DYN, i + 12); j++) dyn.mesh.setMatrixAt(j, out);
    dyn.mesh.instanceMatrix.needsUpdate = true; dyn.mesh.instanceColor.needsUpdate = true; dyn.attr.needsUpdate = true;
  };
  buildMachines();

  // ---------------------------------------------------------------- moves
  const anims = [];
  const dur = (s) => (reduced ? 0 : s / speed);
  const play = (seconds, onUpdate, onDone) => {
    const d = dur(seconds);
    if (d <= 0.0001) { onUpdate(1); if (onDone) onDone(); return; }
    anims.push({ t: 0, d, onUpdate, onDone });
  };
  const tileAt = (x, y) => (x >= 0 && y >= 0 && x < fw && y < fh ? tiles[y * COLS + x] : null);
  const screenOf = (x, y, z) => { if (!camera) return { x: width / 2, y: height / 2 }; _p.set(x, y, z).project(camera); return { x: (_p.x * 0.5 + 0.5) * width, y: (-_p.y * 0.5 + 0.5) * height }; };
  const emitCoins = (t, coins) => { if (coinListeners.size === 0) return; const s = screenOf(tileX(t.x), 0.9, tileZ(t.y)); for (const cb of coinListeners) cb({ x: s.x, y: s.y, coins }); };
  const pop = (t, from = 0) => { t.dirty = true; play(0.3, (k) => { t.scale = from + (1 - from) * outBack(k); t.squash = 1 - 0.35 * (1 - outBack(k)) * 0.0 + (k < 1 ? 0 : 0); t.dirty = true; }); };
  const wave = (cells, key, delay, rise, fn) => { cells.forEach((t, i) => { const d0 = dur(delay * i); anims.push({ wait: d0, t: 0, d: Math.max(0.0001, dur(rise)), onUpdate: (k) => fn(t, Math.sin(Math.PI * k)), onDone: () => fn(t, 0) }); }); };
  const spinSprinkler = () => { const e = ent.sprarm; if (e) play(0.7, (k) => { e.rot = k * 12.5; }); };

  const api = {
    apply(step) {
      if (step.kind === 'move' || step.kind === 'rest') return;
      if (step.kind === 'plant') {
        const t = tileAt(step.x, step.y); if (!t) return;
        t.crop = step.crop; t.stage = 0; t.number = step.number; t.scale = 0; t.dirty = true; pop(t, 0); dust(tileX(t.x), tileZ(t.y));
        if (opened.machines.includes('seed-hopper') && ent.hopperLoad) ent.hopperLoad.fill = Math.max(0.05, ent.hopperLoad.fill - 0.06);
      } else if (step.kind === 'water') {
        const t = tileAt(step.x, step.y); if (!t) return;
        t.moisture = step.moisture; t.sd = true; drops(tileX(t.x), tileZ(t.y), 0.5, 7);
      } else if (step.kind === 'grow') {
        for (const g of step.tiles) { const t = tileAt(g.x, g.y); if (t && t.crop) { const before = t.stage; t.stage = g.stage; t.dirty = true; dirtyAll = dirtyAll || t.crop === 'GOURD'; if (g.stage > before) pop(t, 0.78); } }
      } else if (step.kind === 'harvest') {
        const t = tileAt(step.x, step.y); if (!t) return;
        const gold = step.bonus === 'checkerboard';
        const wx = tileX(t.x), wz = tileZ(t.y);
        emitCoins(t, step.coins);
        if (gold) coinsAt(wx, 0.9, wz, Math.ceil(step.coins / 3));
        const crop = t.crop;
        // The crop is the show's from here on: it jumps out of the soil and lands in the cart.
        t.crop = null; t.stage = 0; t.scale = 1; t.lift = 0; t.flash = 0; t.gold = 0; t.dirty = true;
        show.harvest({ x: wx, z: wz, crop: crop ?? step.crop, golden: step.golden === true });
        if (step.bonus === 'row') { const row = []; for (let x = 0; x < fw; x++) { const o = tileAt(x, t.y); if (o && o.crop === 'PUMPKIN' && o !== t) row.push(o); } wave(row, 'w', 0.05, 0.35, (o, v) => { o.lift = v * 0.35; o.dirty = true; }); }
        if (step.bonus === 'strip' && crop === 'SUNFLOWER') { const strip = []; for (let y = Math.max(0, t.y - 2); y <= Math.min(fh - 1, t.y + 2); y++) { const o = tileAt(t.x, y); if (o && o.crop === 'SUNFLOWER') strip.push(o); } wave(strip, 's', 0.06, 0.5, (o, v) => { o.flash = v; o.dirty = true; }); }
        if (step.bonus === 'clover') { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = tileAt(t.x + dx, t.y + dy); if (o && o.crop) spawn(tileX(o.x), 1.3, tileZ(o.y), 0, 0.8, 0, 0.18, 0x7ee08a, 0.8, 0, false); } }
      } else if (step.kind === 'sprinkler') {
        const cx = tileX(step.x), cz = tileZ(step.y);
        drops(cx, cz, 1.45, 26); spinSprinkler();
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const o = tileAt(step.x + dx, step.y + dy); if (o) { o.moisture = Math.min(100, o.moisture + 40); o.sd = true; } }
      } else if (step.kind === 'hopper') {
        if (ent.hopperLoad) play(0.3, (k) => { ent.hopperLoad.fill = step.loaded ? 0.1 + 0.9 * k : ent.hopperLoad.fill; });
      } else if (step.kind === 'cart') {
        const e = ent.cart; if (e) { const from = e.at[0], to = tileX(step.x); play(0.22, (k) => { e.at[0] = from + (to - from) * k; }); }
      } else if (step.kind === 'pack') {
        const e = ent.packs; if (e) e.n = Math.min(9, e.n + step.packs);
        const at = MACHINE_AT['packing-press']; const s = screenOf(at.x, 1.2, at.z); for (const cb of coinListeners) cb({ x: s.x, y: s.y, coins: step.coins }); coinsAt(at.x, 1.5, at.z + 0.5, 6);
        // the press head thumps down and up
        pressHead(step);
      } else if (step.kind === 'silo') {
        step.bins.forEach((n, i) => { const e = ent['bin' + i]; if (e) { const from = e.level; const to = Math.min(1, n / 10); play(0.25, (k) => { e.level = from + (to - from) * k; }); e.spill = n > 10 ? 1 : 0; } });
      } else if (step.kind === 'board') {
        const at = MACHINE_AT['price-board']; const i = Math.max(0, Math.min(7, step.look));
        for (let k = 0; k < 8; k++) { const e = ent['price' + k]; if (e) { e.lit = k === i ? 1 : 0; } }
        const e = ent['price' + i]; if (e) play(0.3, (k) => { e.at[1] = MOVERS.priceBars[i][1] + 0.08 * Math.sin(Math.PI * k); });
        if (step.sold) { const s = screenOf(at.x, 1.6, at.z); for (const cb of coinListeners) cb({ x: s.x, y: s.y, coins: step.coins }); coinsAt(at.x, 1.6, at.z, 5); }
      } else if (step.kind === 'shelf') {
        const [a, b] = step.swap; const ta = tileAt(a, 0), tb = tileAt(b, 0);
        const rowY = step.row ?? 0;
        const A = tileAt(a, rowY), Bt = tileAt(b, rowY);
        const sa0 = ent['slot' + a], sb0 = ent['slot' + b]; if (sa0 && sb0) { const za = sa0.at[2], zb = sb0.at[2]; play(0.4, (k) => { const hop = Math.sin(Math.PI * k) * 0.5; sa0.at[2] = za + (zb - za) * k; sb0.at[2] = zb + (za - zb) * k; sa0.at[1] = MOVERS.melons[0][1] + hop; sb0.at[1] = MOVERS.melons[0][1] + hop; }, () => { sa0.at[1] = sb0.at[1] = MOVERS.melons[0][1]; ent['slot' + a] = sb0; ent['slot' + b] = sa0; }); }
        if (A && Bt) { const sa = { crop: A.crop, stage: A.stage, number: A.number }, sb = { crop: Bt.crop, stage: Bt.stage, number: Bt.number };
          play(0.4, (k) => { const hop = Math.sin(Math.PI * k) * 0.7; A.lift = hop; Bt.lift = hop; A.dirty = Bt.dirty = true; if (k > 0.5 && A.number !== sb.number) { Object.assign(A, sb); Object.assign(Bt, sa); A.dirty = Bt.dirty = true; } }, () => { A.lift = Bt.lift = 0; A.dirty = Bt.dirty = true; }); }
        void ta; void tb;
      } else if (step.kind === 'stacker') {
        const crates = Object.keys(ent).filter((n) => n.startsWith('crate'));
        const shown = crates.filter((n) => ent[n].show).length;
        if (step.action === 'push' && shown < crates.length) { const e = ent['crate' + shown]; const y1 = MOVERS.crates[1] + shown * 0.3; e.show = true; play(0.3, (k) => { e.at[1] = y1 + 1.4 * (1 - outCubic(k)); }); }
        if (step.action === 'pop' && shown > 0) { const e = ent['crate' + (shown - 1)]; const y0 = e.at[1]; play(0.3, (k) => { e.at[1] = y0 + 1.4 * k; }, () => { e.show = false; e.at[1] = y0; }); }
      } else if (step.kind === 'tractors') {
        for (const r of step.rows) { const e = ent['tractor' + r.row]; if (e) { const to = tileX(r.x); const from = e.at[0]; e.show = true; play(0.25, (k) => { e.at[0] = from + (to - from) * k; }); } }
      }
      dirtyDyn = true;
    },
    settle(field) {
      anims.length = 0; parts.length = 0; show.settle(); applyField(field, true); for (const t of tiles) { t.soilK = 1; t.sd = true; }
      for (const e of Object.values(ent)) { if (e.level !== undefined) { e.level = 0; e.spill = 0; } }
      dirtyDyn = true;
    },
    setSpeed(s) { speed = s; },
    openField(w, h, view) {
      const old = { w: fw, h: fh };
      const field = { width: w, height: h, tiles: view };
      applyField(field, false);
      let n = 0;
      for (const t of tiles) if (t.x < w && t.y < h && (t.x >= old.w || t.y >= old.h)) { t.soilK = 0; const k0 = n++; anims.push({ wait: dur(0.04 * k0), t: 0, d: Math.max(0.0001, dur(0.3)), onUpdate: (k) => { t.soilK = outBack(k); t.sd = true; }, onDone: () => { t.soilK = 1; t.sd = true; } }); }
      if (reduced) for (const t of tiles) t.soilK = 1;
      buildMachines(); show.setCartZ(cartLine()); dirtyDyn = true;
    },
    open(o) { opened = { crops: [...o.crops], machines: [...o.machines] }; buildMachines(); show.setCartZ(cartLine()); dirtyDyn = true; },
    onCoins(cb) { coinListeners.add(cb); return () => coinListeners.delete(cb); },
    onLand(cb) { landListeners.add(cb); return () => landListeners.delete(cb); },
    onTone(cb) { toneListeners.add(cb); return () => toneListeners.delete(cb); },
    update(dt) {
      const d = Math.min(dt, 0.05) * (reduced ? 1 : speed);
      let busy = false;
      for (let i = anims.length - 1; i >= 0; i--) {
        const a = anims[i];
        if (a.wait > 0) { a.wait -= dt; busy = true; continue; }
        a.t += d; const k = Math.min(1, a.t / a.d); a.onUpdate(k); busy = true;
        if (k >= 1) { anims.splice(i, 1); if (a.onDone) a.onDone(); }
      }
      if (parts.length) {
        for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.age += d; if (p.age >= p.life) { parts.splice(i, 1); continue; } p.vy -= p.grav * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; if (p.y < SOIL_TOP && p.grav > 0) { p.y = SOIL_TOP; p.vy *= -0.3; } }
        flushFx(); busy = true; fxDirty = true;
      } else if (fxDirty) { flushFx(); fxDirty = false; }
      // The flights are for the eyes: at 4 times the speed they are twice as fast, so each crop can still be seen landing.
      if (show.update(Math.min(dt, 0.05) * (speed > 1 ? 2 : 1), head(), camera?.quaternion ?? LEVEL)) busy = true;
      if (ent.cart && ent.cart.show !== (show.cartX === null)) { ent.cart.show = show.cartX === null; dirtyDyn = true; }
      flush();
      if (anims.length || dirtyDyn) { flushDyn(); dirtyDyn = anims.length > 0; }
      return busy || parts.length > 0;
    },
    resize(w, h) { width = w; height = h; },
    setReducedMotion(r) { reduced = r; show.setReduced(r); dirtyAll = true; },
    dispose() {
      scene.remove(root); pool.dispose();
      for (const m of [crops.mesh, soil.mesh, fx.mesh, dyn.mesh]) m.geometry.dispose();
      if (staticMesh) staticMesh.geometry.dispose();
      land.traverse((o) => { if (o.isInstancedMesh && !o.userData.farm && o.count === COLS * ROWS * 18) o.visible = true; });
    },
    /** For pictures and tests: the numbers the pictures report. */
    stats() { return { crops: crops.mesh.count, parts: parts.length, anims: anims.length }; },
  };
  let dirtyDyn = true, fxDirty = false;
  function pressHead() {
    const pr = ent.press; if (!pr) return;
    const at = MACHINE_AT['packing-press'];
    play(0.4, (k) => { pr.at[1] = -Math.sin(Math.PI * k) * 0.38; });
    void at;
  }
  flush(); flushDyn();
  return api;
}
