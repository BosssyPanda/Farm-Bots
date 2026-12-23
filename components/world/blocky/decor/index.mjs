// The farm decorations: the 18 for sale and the 5 gifts (universe brief 5.3, 5.9) as block models, a layer that draws any number
// of placed ones for Home Farm in two draw calls (one fixed mesh, one moving mesh; each also draws once in the shadow pass), and
// the places they may stand on. Loaded on demand (the Home Farm world and the shop's pictures import this file when needed).
import * as THREE from 'three';
import { GeoBuilder } from '../voxels.mjs';
import { decorModel } from './models.mjs';

export const SALE_IDS = ['fence-section', 'flower-pot-row', 'bunting-flags', 'hay-bale-stack', 'picnic-blanket', 'bird-bath', 'scarecrow', 'lantern-post', 'wind-chime', 'rope-swing', 'beehive-box', 'panda-gnome', 'weather-vane', 'stone-well', 'mini-windmill', 'duck-pond', 'telescope-stand', 'garden-fountain'];
export const GIFT_IDS = ['golden-scarecrow', 'brass-windsock', 'wardrobe-mirror', 'stone-path', 'archipelago-flag'];
export const DECOR_IDS = [...SALE_IDS, ...GIFT_IDS];

// Where decorations may stand on Home Farm (island seed 20261212, blocks as in blocky/island.mjs: x east, y south, h = ground height
// of the highest block under the site, lo = the lowest). Chosen by walking the built island: grass only, nothing standing on it, never
// on a path, the field and its fence and gate, the pond, nor in the strip in front of the field that the lesson camera looks over.
// Slots 0 to 11 are open from the start (6 x 4 blocks each, the meadow between the farmhouse, the windmill and the barn, behind the field: the part of the island both the opening and the lesson camera see), then 6 more for every island opened;
// sizes shrink with the slot number: 0-13 are 6 x 4 (anything fits), 14-35 are 4 x 4, 36-49 are 3 x 3 and 50-59 are 2 x 2.
// turn: quarter turns of the site (0 = the item's front faces south, to the opening camera).
// The first 12 are the places open from the start. They were chosen by ray tests against the real island: grass, flat enough, not on a path, the
// field, a building or in water, seen from the map's camera and from the shop's placing camera (tests/world/fixtures/placeSight.json), at least
// 0.5 m apart, 7 of them on the front lawn. No place touches the field, its fence or the machines' strips (x -8.5 to 9 m, z -1.5 to 10.5 m).
// Sizes then shrink towards the end (6x4 first). `hidden: true`: the placing camera cannot see the place (behind a building or a tree: a ray to its middle
// at 1 m or to the ground at its front edge is blocked), so it is never offered; the slot stays, so anything already standing there keeps its place.
export const PLACES = [
  { slot: 0, x: -29, y: 14, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 1, x: -23, y: 19, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 2, x: -14, y: 22, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 3, x: -8, y: 28, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 4, x: -2, y: 34, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 5, x: 19, y: 17, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 6, x: 28, y: 19, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 7, x: 34, y: 14, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 8, x: -4, y: -17, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 9, x: 22, y: 2, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 10, x: -6, y: -12, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 11, x: -13, y: -13, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 12, x: 19, y: -4, w: 6, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 13, x: 3, y: -19, w: 6, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 14, x: -14, y: -18, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 15, x: -8, y: -23, w: 6, d: 4, turn: 0, h: 2, lo: 1 },
  { slot: 16, x: -15, y: -23, w: 6, d: 4, turn: 0, h: 1, lo: 0 },
  { slot: 17, x: 21, y: 0, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 18, x: -18, y: -28, w: 6, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 19, x: -33, y: -10, w: 6, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 20, x: 10, y: -29, w: 6, d: 4, turn: 0, h: 1, lo: 0, hidden: true },
  { slot: 21, x: 17, y: -29, w: 6, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 22, x: 30, y: -14, w: 6, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 23, x: -36, y: -15, w: 6, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 24, x: 2, y: -24, w: 4, d: 4, turn: 0, h: 2, lo: 1, hidden: true },
  { slot: 25, x: 2, y: -29, w: 4, d: 4, turn: 0, h: 4, lo: 3 },
  { slot: 26, x: -9, y: -29, w: 4, d: 4, turn: 0, h: 4, lo: 3 },
  { slot: 27, x: 3, y: -34, w: 4, d: 4, turn: 0, h: 4, lo: 3 },
  { slot: 28, x: -9, y: -34, w: 4, d: 4, turn: 0, h: 4, lo: 3 },
  { slot: 29, x: -23, y: -30, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 30, x: -18, y: -33, w: 4, d: 4, turn: 0, h: 1, lo: 0 },
  { slot: 31, x: -38, y: -10, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 32, x: 35, y: -7, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 33, x: -35, y: -20, w: 4, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 34, x: -4, y: -37, w: 4, d: 4, turn: 0, h: 5, lo: 4, hidden: true },
  { slot: 35, x: 24, y: -29, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 36, x: -28, y: -30, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 37, x: 37, y: -12, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 38, x: -35, y: -25, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 39, x: -41, y: -15, w: 4, d: 4, turn: 0, h: 1, lo: 0, hidden: true },
  { slot: 40, x: 37, y: -17, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 41, x: -43, y: -10, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 42, x: -40, y: -20, w: 4, d: 4, turn: 0, h: 1, lo: 0 },
  { slot: 43, x: 39, y: 1, w: 4, d: 4, turn: 0, h: 1, lo: 0 },
  { slot: 44, x: -44, y: -1, w: 4, d: 4, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 45, x: 38, y: 8, w: 4, d: 4, turn: 0, h: 0, lo: 0 },
  { slot: 46, x: -18, y: -14, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
  { slot: 47, x: 23, y: -6, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
  { slot: 48, x: -2, y: -27, w: 3, d: 3, turn: 0, h: 4, lo: 3 },
  { slot: 49, x: -27, y: 11, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
  { slot: 50, x: 8, y: -33, w: 3, d: 3, turn: 0, h: 2, lo: 1, hidden: true },
  { slot: 51, x: -31, y: 11, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
  { slot: 52, x: 12, y: -33, w: 3, d: 3, turn: 0, h: 1, lo: 0, hidden: true },
  { slot: 53, x: 16, y: -33, w: 3, d: 3, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 54, x: -35, y: 11, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
  { slot: 55, x: -13, y: -37, w: 3, d: 3, turn: 0, h: 2, lo: 1, hidden: true },
  { slot: 56, x: -22, y: -34, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
  { slot: 57, x: 29, y: -28, w: 3, d: 3, turn: 0, h: 0, lo: 0, hidden: true },
  { slot: 58, x: -17, y: -37, w: 3, d: 3, turn: 0, h: 1, lo: 0 },
  { slot: 59, x: -39, y: 11, w: 3, d: 3, turn: 0, h: 0, lo: 0 },
];

const BLOCK = 0.5;
const LIN = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const hexCache = new Map();
const colour = (c) => {
  if (typeof c !== 'string' || c[0] !== '#') return c;
  if (!hexCache.has(c)) hexCache.set(c, [LIN(parseInt(c.slice(1, 3), 16) / 255), LIN(parseInt(c.slice(3, 5), 16) / 255), LIN(parseInt(c.slice(5, 7), 16) / 255)]);
  return hexCache.get(c);
};
const opts = (e) => (e ? { emissive: 1, warm: 1 } : {});

// A turn of the item about its own vertical axis, in quarter turns: three's rotation about y (x' = x cos + z sin, z' = -x sin + z cos).
const TURN = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const spin = (x, z, turn) => {
  const [c, s] = TURN[turn & 3];
  return [x * c + z * s, -x * s + z * c];
};

function geometryOf(builder, dynamic) {
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(builder.pos), 3);
  const nor = new THREE.BufferAttribute(new Float32Array(builder.nor), 3);
  if (dynamic) {
    pos.setUsage(THREE.DynamicDrawUsage);
    nor.setUsage(THREE.DynamicDrawUsage);
  }
  g.setAttribute('position', pos);
  g.setAttribute('normal', nor);
  g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(builder.col), 3));
  g.setAttribute('aData', new THREE.BufferAttribute(new Float32Array(builder.data), 4));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(builder.idx), 1));
  return g;
}

const _m = new THREE.Matrix4();
const _t = new THREE.Matrix4();
const _e = new THREE.Euler();
const _q = new THREE.Quaternion();

/**
 * One layer for all placed decorations. setItems([{ id, x, z, h, turn, pad }]) with x, z the centre of the footprint and h the ground
 * height, in metres; `pad` ({ lo }) lays a patch of grass under the footprint down to a lower ground height `lo` (metres).
 * update(dt, t) moves the living parts. Both meshes use the island's block material, so light, shadow and lamps are the island's.
 */
export function createDecorLayer({ materials }) {
  const root = new THREE.Group();
  root.name = 'decor';
  let fixed = null;
  let moving = null;
  let groups = [];
  const clear = () => {
    for (const m of [fixed, moving]) {
      if (!m) continue;
      root.remove(m);
      m.geometry.dispose();
    }
    fixed = null;
    moving = null;
    groups = [];
  };
  function setItems(items) {
    clear();
    const st = new GeoBuilder();
    const mv = new GeoBuilder();
    let vertex = 0;
    for (const item of items) {
      const model = decorModel(item.id);
      const turn = (item.turn ?? 0) & 3;
      const tx = item.x;
      const tz = item.z;
      const ty = item.h;
      const k = item.scale ?? 1;
      if (item.pad && item.pad.lo < item.h) {
        const hw = (model.w * BLOCK) / 2;
        const hd = (model.d * BLOCK) / 2;
        const [ax, az] = spin(hw, hd, turn);
        const [bx, bz] = spin(-hw, -hd, turn);
        st.box(tx + Math.min(ax, bx), item.pad.lo - 0.0, tz + Math.min(az, bz), tx + Math.max(ax, bx), ty + 0.002, tz + Math.max(az, bz), 'grass');
      }
      for (const [x0, y0, z0, x1, y1, z1, c, e] of model.st) {
        const [ax, az] = spin(x0 * k, z0 * k, turn);
        const [bx, bz] = spin(x1 * k, z1 * k, turn);
        st.box(tx + Math.min(ax, bx), ty + y0 * k, tz + Math.min(az, bz), tx + Math.max(ax, bx), ty + y1 * k, tz + Math.max(az, bz), colour(c), opts(e));
      }
      for (const grp of model.groups) {
        const b = new GeoBuilder();
        for (const [x0, y0, z0, x1, y1, z1, c, e] of grp.boxes) b.box(x0, y0, z0, x1, y1, z1, colour(c), opts(e));
        const count = b.pos.length / 3;
        const first = vertex;
        // the whole of this group's local data goes into the moving builder; indices are shifted by what is already there
        for (let i = 0; i < b.pos.length; i++) mv.pos.push(b.pos[i]);
        for (let i = 0; i < b.nor.length; i++) mv.nor.push(b.nor[i]);
        for (let i = 0; i < b.col.length; i++) mv.col.push(b.col[i]);
        for (let i = 0; i < b.data.length; i++) mv.data.push(b.data[i]);
        for (let i = 0; i < b.idx.length; i++) mv.idx.push(b.idx[i] + first);
        mv.count += count;
        vertex += count;
        groups.push({ grp, first, count, base: new Float32Array(b.pos), baseN: new Float32Array(b.nor), k, place: new THREE.Matrix4().compose(new THREE.Vector3(tx, ty, tz), _q.setFromEuler(_e.set(0, (turn * Math.PI) / 2, 0)), new THREE.Vector3(k, k, k)) });
      }
    }
    if (st.count) {
      fixed = new THREE.Mesh(geometryOf(st, false), materials.block);
      fixed.castShadow = true;
      fixed.receiveShadow = true;
      fixed.userData.noPick = true;
      fixed.name = 'decor-fixed';
      root.add(fixed);
    }
    if (mv.count) {
      moving = new THREE.Mesh(geometryOf(mv, true), materials.block);
      moving.castShadow = true;
      moving.receiveShadow = true;
      moving.frustumCulled = false;
      moving.userData.noPick = true;
      moving.name = 'decor-moving';
      root.add(moving);
      update(0, 0);
    }
  }
  function update(dt, t) {
    if (!moving) return;
    const pos = moving.geometry.attributes.position;
    const nor = moving.geometry.attributes.normal;
    const pa = pos.array;
    const na = nor.array;
    for (const g of groups) {
      const f = g.grp.fn(t);
      const [px, py, pz] = g.grp.pivot;
      _e.set(f.rx ?? 0, f.ry ?? 0, f.rz ?? 0, 'YXZ');
      _q.setFromEuler(_e);
      _t.compose(new THREE.Vector3(px + (f.ox ?? 0), py + (f.oy ?? 0), pz + (f.oz ?? 0)), _q, new THREE.Vector3(1, 1, 1));
      _m.multiplyMatrices(g.place, _t);
      const e = _m.elements;
      for (let i = 0; i < g.count; i++) {
        const o = (g.first + i) * 3;
        const x = g.base[i * 3];
        const y = g.base[i * 3 + 1];
        const z = g.base[i * 3 + 2];
        pa[o] = e[0] * x + e[4] * y + e[8] * z + e[12];
        pa[o + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        pa[o + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        const nx = g.baseN[i * 3];
        const ny = g.baseN[i * 3 + 1];
        const nz = g.baseN[i * 3 + 2];
        na[o] = (e[0] * nx + e[4] * ny + e[8] * nz) / g.k;
        na[o + 1] = (e[1] * nx + e[5] * ny + e[9] * nz) / g.k;
        na[o + 2] = (e[2] * nx + e[6] * ny + e[10] * nz) / g.k;
      }
    }
    pos.needsUpdate = true;
    nor.needsUpdate = true;
    void dt;
  }
  return {
    root,
    setItems,
    update,
    get drawCalls() {
      return (fixed ? 1 : 0) + (moving ? 1 : 0);
    },
    dispose() {
      clear();
      root.removeFromParent();
    },
  };
}

/** The items to draw for save.cosmetics.placed (the save's slot picks the place; its rotation adds quarter turns). */
export function itemsFromPlaced(placed) {
  const items = [];
  for (const entry of placed) {
    const place = PLACES[entry.slot];
    if (!place || !DECOR_IDS.includes(entry.item)) continue;
    items.push({
      id: entry.item,
      x: (place.x + place.w / 2) * BLOCK,
      z: (place.y + place.d / 2) * BLOCK,
      h: place.h * BLOCK,
      turn: (place.turn + (entry.rotation ?? 0)) & 3,
      pad: { lo: place.lo * BLOCK },
    });
  }
  return items;
}

/** One decoration on its own, centred on the origin on flat ground: for the shop's pictures. */
export function buildDecor(id, { materials, scene } = {}) {
  if (!DECOR_IDS.includes(id)) throw new Error(`unknown decoration "${id}"`);
  const layer = createDecorLayer({ materials });
  layer.setItems([{ id, x: 0, z: 0, h: 0, turn: 0 }]);
  scene?.add(layer.root);
  const model = decorModel(id);
  return { root: layer.root, update: layer.update, dispose: layer.dispose, footprint: { w: model.w, d: model.d } };
}

/** The size of a decoration's model in metres (width, height, depth), living parts included at rest. */
export function decorSize(id) {
  const model = decorModel(id);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  const take = (a, b, c, d, e, f) => {
    x0 = Math.min(x0, a); y0 = Math.min(y0, b); z0 = Math.min(z0, c); x1 = Math.max(x1, d); y1 = Math.max(y1, e); z1 = Math.max(z1, f);
  };
  for (const [a, b, c, d, e, f] of model.st) take(a, b, c, d, e, f);
  for (const g of model.groups) for (const [a, b, c, d, e, f] of g.boxes) take(a + g.pivot[0], b + g.pivot[1], c + g.pivot[2], d + g.pivot[0], e + g.pivot[1], f + g.pivot[2]);
  return { w: x1 - x0, h: y1 - y0, d: z1 - z0 };
}
