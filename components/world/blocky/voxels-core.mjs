// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/voxels.js). Changes: D0, D3 (the three-free array core; voxels.mjs holds toGeometry). To re-sync: copy the file again and re-apply the named changes.
// Turns a block world (blocky/grid.js) into meshes. Every block face is a plain-coloured quad; the mesher
// bakes corner shading and lantern light into each corner.

import { TABLE, BLOCK_NAMES, PALETTE, blockColor } from './grid.mjs';

// sRGB byte -> linear float.
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
const lin = (v) => LIN[Math.max(0, Math.min(255, Math.round(v)))];

export function paletteColor(name, shade = 0) {
  const p = PALETTE[name];
  if (!p) throw new Error(`unknown colour "${name}"`);
  const hex = p.c[Math.min(shade, p.c.length - 1)];
  return [LIN[(hex >> 16) & 255], LIN[(hex >> 8) & 255], LIN[hex & 255]];
}

// Vertex layout: position, normal, aColor (linear rgb), aData (shade, warm light, cool light, glow).
export class GeoBuilder {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.data = [];
    this.idx = [];
    this.count = 0;
  }
  // corners: 4 x [x, y, z], counter-clockwise seen from outside. rgb: linear colour.
  quad(corners, normal, rgb, ao, warm, cool, glow) {
    const base = this.count;
    for (let i = 0; i < 4; i++) {
      const c = corners[i];
      this.pos.push(c[0], c[1], c[2]);
      this.nor.push(normal[0], normal[1], normal[2]);
      this.col.push(rgb[0], rgb[1], rgb[2]);
      this.data.push(ao[i], warm[i], cool[i], glow);
    }
    // Split along the brighter diagonal so corner shading does not smear.
    if (ao[0] + ao[2] > ao[1] + ao[3]) this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    else this.idx.push(base + 1, base + 2, base + 3, base + 1, base + 3, base);
    this.count += 4;
  }
  // A free box. color: a palette name, or a linear [r, g, b]. opts: ao, warm, cool, emissive, skip ('+y-y').
  box(x0, y0, z0, x1, y1, z1, color, opts = {}) {
    const rgb = typeof color === 'string' ? paletteColor(color) : color;
    const ao = opts.ao ?? 1;
    const W = new Array(4).fill(opts.warm ?? 0);
    const C = new Array(4).fill(opts.cool ?? 0);
    const e = opts.emissive ?? 0;
    const skip = opts.skip || '';
    const a = (f) => [ao * f, ao * f, ao * f, ao * f];
    if (!skip.includes('+x')) this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], rgb, a(0.86), W, C, e);
    if (!skip.includes('-x')) this.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], rgb, a(0.86), W, C, e);
    if (!skip.includes('+y')) this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], rgb, a(1), W, C, e);
    if (!skip.includes('-y')) this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], rgb, a(0.7), W, C, e);
    if (!skip.includes('+z')) this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], rgb, a(0.94), W, C, e);
    if (!skip.includes('-z')) this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], rgb, a(0.94), W, C, e);
  }
  cbox(cx, cy, cz, sx, sy, sz, color, opts) {
    this.box(cx - sx / 2, cy - sy / 2, cz - sz / 2, cx + sx / 2, cy + sy / 2, cz + sz / 2, color, opts);
  }
  // A box rotated about the z axis by `angle` around (0, 0) in x-y, for sail arms and wheel segments.
  boxRotZ(x0, y0, z0, x1, y1, z1, color, angle, opts = {}) {
    const rgb = typeof color === 'string' ? paletteColor(color) : color;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const R = (x, y, z) => [x * c - y * s, x * s + y * c, z];
    const N = (x, y, z) => [x * c - y * s, x * s + y * c, z];
    const ao = opts.ao ?? 1;
    const Z = [0, 0, 0, 0];
    const a = (f) => [ao * f, ao * f, ao * f, ao * f];
    const e = opts.emissive ?? 0;
    const faces = [
      [[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], 0.86],
      [[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], 0.86],
      [[[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], 1],
      [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], 0.74],
      [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], 0.96],
      [[[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], 0.9],
    ];
    for (const [corners, n, f] of faces) this.quad(corners.map((p) => R(...p)), N(...n), rgb, a(f), Z, Z, e);
  }
  get empty() {
    return this.count === 0;
  }
  // D3: typed arrays out, no three. Transferable to the main thread from a Web Worker.
  toArrays() {
    return {
      positions: new Float32Array(this.pos),
      normals: new Float32Array(this.nor),
      colors: new Float32Array(this.col),
      data: new Float32Array(this.data),
      index: this.count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx),
    };
  }
  // D3: the original build(); the BufferGeometry factory is registered by voxels.mjs (the only module that imports three).
  build() {
    if (!geometryFactory) throw new Error('GeoBuilder.build needs voxels.mjs (three) to be loaded');
    return geometryFactory(this.toArrays());
  }
}

let geometryFactory = null;
export function registerGeometryFactory(fn) {
  geometryFactory = fn;
}

const FACES = [
  { n: [1, 0, 0], corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], shade: 0.86, top: false, bottom: false },
  { n: [-1, 0, 0], corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], shade: 0.86, top: false, bottom: false },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], shade: 1.0, top: true, bottom: false },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.7, top: false, bottom: true },
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], shade: 0.95, top: false, bottom: false },
  { n: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]], shade: 0.95, top: false, bottom: false },
];
const AO_CURVE = [0.45, 0.66, 0.84, 1.0];

// Returns { solid, water } builders, in block units.
export function meshWorld(world) {
  const solid = new GeoBuilder();
  const water = new GeoBuilder();
  const { ox, oy, oz, nx, ny, nz, cells } = world;
  const solidAt = (x, y, z) => {
    const i = x - ox;
    const j = y - oy;
    const k = z - oz;
    if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) return false;
    return TABLE[cells[i + nx * (k + nz * j)]].solid;
  };
  const ao = [0, 0, 0, 0];
  const warm = [0, 0, 0, 0];
  const cool = [0, 0, 0, 0];
  const corners = [null, null, null, null];
  const srgb = [0, 0, 0];
  const rgb = [0, 0, 0];
  const waterRgb = paletteColor('water');

  for (let y = oy; y < oy + ny; y++) {
    for (let z = oz; z < oz + nz; z++) {
      for (let x = ox; x < ox + nx; x++) {
        const id = cells[(x - ox) + nx * ((z - oz) + nz * (y - oy))];
        if (id === 0) continue;
        const t = TABLE[id];
        let colored = false;
        for (const f of FACES) {
          const ax = x + f.n[0];
          const ay = y + f.n[1];
          const az = z + f.n[2];
          const nid = world.get(ax, ay, az);
          const nt = TABLE[nid];
          if (t.liquid) {
            if (nid === id || nt.solid || f.bottom) continue;
          } else if (nt.opaque) {
            continue;
          }
          if (!colored && !t.liquid) {
            blockColor(BLOCK_NAMES[id], x, y, z, srgb);
            rgb[0] = lin(srgb[0]);
            rgb[1] = lin(srgb[1]);
            rgb[2] = lin(srgb[2]);
            colored = true;
          }
          const axis = f.n[0] !== 0 ? 0 : f.n[1] !== 0 ? 1 : 2;
          const t1 = axis === 0 ? 1 : 0;
          const t2 = axis === 2 ? 1 : 2;
          for (let c = 0; c < 4; c++) {
            const corner = f.corners[c];
            const a = [0, 0, 0];
            const b = [0, 0, 0];
            a[t1] = corner[t1] * 2 - 1;
            b[t2] = corner[t2] * 2 - 1;
            const o1 = solidAt(ax + a[0], ay + a[1], az + a[2]) ? 1 : 0;
            const o2 = solidAt(ax + b[0], ay + b[1], az + b[2]) ? 1 : 0;
            const oc = solidAt(ax + a[0] + b[0], ay + a[1] + b[1], az + a[2] + b[2]) ? 1 : 0;
            ao[c] = AO_CURVE[o1 && o2 ? 0 : 3 - (o1 + o2 + oc)] * f.shade;
            let w = 0;
            let cl = 0;
            let n = 0;
            for (let s = 0; s < 4; s++) {
              const sx = ax + (s & 1 ? a[0] : 0) + (s & 2 ? b[0] : 0);
              const sy = ay + (s & 1 ? a[1] : 0) + (s & 2 ? b[1] : 0);
              const sz = az + (s & 1 ? a[2] : 0) + (s & 2 ? b[2] : 0);
              if (!world.inside(sx, sy, sz)) continue;
              const i = world.index(sx, sy, sz);
              if (TABLE[cells[i]].opaque) continue;
              w += world.warm[i];
              cl += world.cool[i];
              n++;
            }
            warm[c] = n ? w / n / 15 : 0;
            cool[c] = n ? cl / n / 15 : 0;
            const lower = t.liquid && corner[1] === 1 ? 0.2 : 0;
            corners[c] = [x + corner[0], y + corner[1] - lower, z + corner[2]];
          }
          if (t.liquid) water.quad(corners, f.n, waterRgb, ao, warm, cool, 0);
          else solid.quad(corners, f.n, rgb, ao, warm, cool, t.emissive);
        }
      }
    }
  }
  return { solid, water };
}
