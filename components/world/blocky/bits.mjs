// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/bits.js). Changes: D0, D4 (crops by kind). To re-sync: copy the file again and re-apply the named changes.
// Tiny cubes that bend in the wind: flowers, grass blades and reeds placed by the builders, and the crops
// in the field (which sprout, ripen and get harvested). One InstancedMesh each. Units are blocks.

import * as THREE from 'three';
import { paletteColor } from './voxels.mjs';
import { PALETTE } from './grid.mjs';
import { ease, hash3 } from './shared/util.mjs';
import { CROP_BOXES } from './farm/models.mjs';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

function makeMesh(material, capacity, shape) {
  // The unit shape spans -0.5..0.5 on every axis (the sway shader relies on that in y).
  const geometry = shape ? shape.clone() : new THREE.BoxGeometry(1, 1, 1);
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  attr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aBit', attr);
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _c.set(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.noPick = true;
  return { mesh, attr };
}

function shade(name, x, y, z, out) {
  const p = PALETTE[name];
  const i = Math.floor(hash3(Math.round(x * 4), Math.round(y * 4), Math.round(z * 4)) * p.c.length) % p.c.length;
  const rgb = paletteColor(name, i);
  const f = 1 + (hash3(Math.round(x * 8) + 3, Math.round(y * 8), Math.round(z * 8) + 5) - 0.5) * 0.12;
  return out.setRGB(rgb[0] * f, rgb[1] * f, rgb[2] * f);
}

// Growth placed by the builders (kit.bit). A bit's x, z is its centre and y its bottom. Bits in the same
// spot are treated as one plant: the higher a cube sits above the plant's foot, the more it moves.
export function createGrowth(material, bits, world, shape) {
  const { mesh, attr } = makeMesh(material, bits.length, shape);
  const foot = new Map();
  const key = (b) => `${Math.round(b.x * 2)},${Math.round(b.z * 2)}`;
  for (const b of bits) {
    const k = key(b);
    if (!foot.has(k) || b.y < foot.get(k)) foot.set(k, b.y);
  }
  bits.forEach((b, i) => {
    _p.set(b.x, b.y + b.sy / 2, b.z);
    _s.set(b.sx, b.sy, b.sz);
    _m.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m);
    mesh.setColorAt(i, shade(b.color, b.x, b.y, b.z, _c));
    const f = foot.get(key(b));
    const k = 0.42 * (b.sway ?? 1);
    const [warm, cool] = world ? world.lightAt(b.x, b.y + 0.5, b.z) : [0, 0];
    attr.setXYZW(i, Math.min(1.6, (b.y - f) * k), Math.min(1.6, (b.y + b.sy - f) * k), warm, cool);
  });
  mesh.count = bits.length;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  attr.needsUpdate = true;
  return mesh;
}

// ---------------------------------------------------------------- the crop field
// A tile is 1 m: two blocks by two blocks. It holds up to nine plants; each plant is a stalk and a head.
const SPOTS = [];
for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) SPOTS.push([0.36 + i * 0.64, 0.36 + j * 0.64]);
// Which of the nine spots are used at each stage (spread out, so a sprouting tile does not look lopsided).
const ORDER = [4, 0, 8, 2, 6, 1, 7, 3, 5];
const STAGE = [
  null,
  { plants: 4, h: 0.42, w: 0.14, stalk: 'stem', head: 'leaf_light', hw: 0.34, hh: 0.12, top: false },
  { plants: 6, h: 0.95, w: 0.15, stalk: 'leaf_light', head: 'leaf_light', hw: 0.4, hh: 0.14, top: false },
  { plants: 9, h: 1.35, w: 0.15, stalk: 'wheat', head: 'wheat', hw: 0.3, hh: 0.5, top: true },
];
const WHEAT_SLOTS = 18;
// D4: every other crop has the shape it has on the player's own farm (farm/models.mjs: boxes in metres, stages 1 to 3), so a field that
// holds a pumpkin and a carrot shows a pumpkin and a carrot. Wheat keeps the sample's look.
const OTHER_CROPS = ['CORN', 'CARROT', 'PUMPKIN', 'SUNFLOWER', 'BERRY', 'PETAL', 'MELON', 'CLOVER', 'GOURD'];
const MODELS = new Map(OTHER_CROPS.map((crop) => [crop, [[], ...[1, 2, 3].map((stage) => CROP_BOXES(crop, stage))]]));
const SLOTS = Math.max(WHEAT_SLOTS, ...[...MODELS.values()].flatMap((stages) => stages.map((boxes) => boxes.length)));
const BLOCKS_PER_METRE = 2;

export function createField(material, field, tweens, shape) {
  const tiles = field.cols * field.rows;
  const { mesh, attr } = makeMesh(material, tiles * SLOTS, shape);
  mesh.userData.cropField = true; // the farm hides it while its own field stands there (farm/farm.mjs)
  const state = [];
  for (let r = 0; r < field.rows; r++) for (let c = 0; c < field.cols; c++) state.push({ c, r, crop: 'WHEAT', stage: 0, scale: 0, squash: 1, dirty: true });
  const tile = (c, r) => state[r * field.cols + c];
  const stalkColor = new THREE.Color();
  const headColor = new THREE.Color();

  function writeModel(t, boxes) {
    const base = (t.r * field.cols + t.c) * SLOTS;
    const x = field.bx0 + t.c * 2 + 1;
    const z = field.bz0 + t.r * 2 + 1;
    const wide = BLOCKS_PER_METRE * t.scale;
    const high = wide * t.squash;
    for (let k = 0; k < SLOTS; k++) {
      const box = t.scale > 0.001 ? boxes[k] : undefined;
      if (box === undefined) {
        mesh.setMatrixAt(base + k, _m.makeScale(0, 0, 0));
        continue;
      }
      const [cx, y0, cz, sx, sy, sz, color, sway] = box;
      _p.set(x + cx * wide, field.y + (y0 + sy / 2) * high, z + cz * wide);
      _s.set(sx * wide, sy * high, sz * wide);
      mesh.setMatrixAt(base + k, _m.compose(_p, _q, _s));
      mesh.setColorAt(base + k, _c.setHex(color));
      // The wind bends it as on the farm: the higher a box ends (metres), the more.
      attr.setXYZW(base + k, Math.min(1.6, y0 * t.scale * 0.45 * sway), Math.min(1.6, (y0 + sy) * t.scale * 0.45 * sway), 0.25, 0);
    }
    t.dirty = false;
  }

  function write(t) {
    const model = MODELS.get(t.crop);
    if (model !== undefined) {
      writeModel(t, model[t.stage]);
      return;
    }
    const base = (t.r * field.cols + t.c) * SLOTS;
    const st = STAGE[t.stage];
    const bx = field.bx0 + t.c * 2;
    const bz = field.bz0 + t.r * 2;
    for (let k = WHEAT_SLOTS; k < SLOTS; k++) mesh.setMatrixAt(base + k, _m.makeScale(0, 0, 0));
    for (let k = 0; k < 9; k++) {
      const spot = SPOTS[ORDER[k]];
      const jx = (hash3(t.c * 7 + k, t.r * 3, 11) - 0.5) * 0.22;
      const jz = (hash3(t.c * 5, t.r * 9 + k, 23) - 0.5) * 0.22;
      const x = bx + spot[0] + jx;
      const z = bz + spot[1] + jz;
      const on = st && k < st.plants && t.scale > 0.001;
      const vary = 0.82 + hash3(t.c * 13 + k * 3, t.r * 17 + k, 5) * 0.36;
      const h = on ? st.h * vary * t.scale * t.squash : 0;
      const w = on ? (st.w * t.scale) / Math.sqrt(t.squash) : 0;
      // Stalk.
      _p.set(x, field.y + h / 2, z);
      _s.set(w, h, w);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(base + k * 2, _m);
      attr.setXYZW(base + k * 2, 0, Math.min(1.5, h * 0.75), 0, 0);
      // Head: an ear on top when ripe, a leaf part-way up before that.
      const hw = on ? (st.hw * t.scale) / Math.sqrt(t.squash) : 0;
      const hh = on ? st.hh * t.scale * t.squash : 0;
      const hy = on ? (st.top ? h + hh / 2 - 0.02 : h * 0.62) : 0;
      _p.set(x, field.y + hy, z);
      _s.set(hw, hh, st && st.top ? hw : hw * 0.42);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(base + k * 2 + 1, _m);
      const lift = Math.min(1.6, (hy + hh / 2) * 0.75);
      attr.setXYZW(base + k * 2 + 1, Math.max(0, lift - 0.25), lift, 0, 0);
      if (st) {
        mesh.setColorAt(base + k * 2, shade(st.stalk, x, 2 + t.stage, z, stalkColor));
        mesh.setColorAt(base + k * 2 + 1, shade(st.head, x, 6 + t.stage, z, headColor));
      }
    }
    t.dirty = false;
  }
  for (const t of state) write(t);
  mesh.count = tiles * SLOTS;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  attr.needsUpdate = true;

  function pop(t, from) {
    t.scale = from;
    t.squash = 0.55;
    tweens.to(t, { scale: 1 }, { duration: 0.28, ease: ease.outBack, onUpdate: () => (t.dirty = true) });
    tweens.to(t, { squash: 1 }, { duration: 0.42, ease: ease.outElastic, onUpdate: () => (t.dirty = true) });
  }

  return {
    mesh,
    tile,
    plant(c, r, crop = 'WHEAT') {
      const t = tile(c, r);
      t.crop = crop;
      t.stage = 1;
      pop(t, 0);
    },
    grow(c, r, stage) {
      const t = tile(c, r);
      if (t.stage === 0) return;
      t.stage = stage;
      pop(t, 0.7);
    },
    harvest(c, r) {
      const t = tile(c, r);
      if (t.stage === 0) return false;
      t.squash = 1.35;
      tweens.to(t, { scale: 0 }, {
        duration: 0.16,
        ease: ease.inCubic,
        onUpdate: () => (t.dirty = true),
        onDone: () => {
          t.stage = 0;
          t.dirty = true;
        },
      });
      return true;
    },
    // The tile's crop is gone at once: the harvest's show draws it from here on (farm/harvestShow.mjs).
    take(c, r) {
      const t = tile(c, r);
      if (t.stage === 0) return false;
      t.stage = 0;
      t.scale = 0;
      t.squash = 1;
      t.dirty = true;
      return true;
    },
    clear() {
      for (const t of state) {
        t.stage = 0;
        t.scale = 0;
        t.dirty = true;
      }
    },
    preset(fn, cropOf = () => 'WHEAT') {
      for (const t of state) {
        t.stage = fn(t.c, t.r);
        t.crop = cropOf(t.c, t.r);
        t.scale = t.stage > 0 ? 1 : 0;
        t.squash = 1;
        t.dirty = true;
      }
    },
    update() {
      let any = false;
      for (const t of state) {
        if (t.dirty) {
          write(t);
          any = true;
        }
      }
      if (any) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        attr.needsUpdate = true;
      }
    },
    counts() {
      const n = [0, 0, 0, 0];
      for (const t of state) n[t.stage]++;
      return n;
    },
  };
}
