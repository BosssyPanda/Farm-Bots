// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/props.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Observatory yard props and small things (island 09). Every function is build-style: fn(kit, x, z, opts) where (x, z) are ABSOLUTE
// blocks and the thing stands ON the ground (y = 0 is the first course above the grass). Sizes in blocks (0.5 m), footprint in cells.
//   lampPost(kit, x, z)            1 x 1, 6 high (3 m): indigo iron post, a round starlight lantern; registers a cool-light + glow
//   telescopeStand(kit, x, z, rot) 3 x 3, 5 high: brass tripod, a short refractor tube aimed at the sky
//   easel(kit, x, z, rot)          3 x 2, 6 high: a star chart (paper with starlight dots) on an easel
//   bench(kit, x, z, rot)          4 x 2, 2.5 high, 'rot' 0 = long side along x
//   filmCrates(kit, x, z)          3 x 2, up to 3 high: stacked crates of film plates
//   globe(kit, x, z)               2 x 2, 4 high: a star globe on a stand
//   sundial(kit, x, z)             3 x 3, 1.5 high
//   flowerBed(kit, x, z, o)        12 x 4 (6 x 2 m), 1 high: a raised bed of pale flowers
//   pad(kit, x, z)                 4 x 4, 0.3 high: a decoration slot, a flat stone pad with a star pip
//   pine(kit, x, z, o)             7 x 7 crown, 12 to 16 high: a dark pine
//   weatherMast(kit, x, z)         6 x 6, 16 high: lattice mast with a platform; CUPS_MODEL turns on its top
//   poolKerb(kit, x0, z0, x1, z1)  kerb ring round a pool (cells inclusive)
// All of them use kit.detail for thin parts and blocks for masses.
import { hash2 } from '../../../shared/util.mjs';

const turn = (rot, dx, dz) => (rot % 2 ? [dz, dx] : [dx, dz]);

export function lampPost(kit, x, z) {
  const cx = x + 0.5;
  const cz = z + 0.5;
  kit.set(x, 0, z, 'stone');
  kit.detail(cx - 0.18, 1, cz - 0.18, cx + 0.18, 5, cz + 0.18, 'indigo');
  kit.detail(cx - 0.3, 1, cz - 0.3, cx + 0.3, 1.5, cz + 0.3, 'iron');
  kit.detail(cx - 0.32, 5, cz - 0.32, cx + 0.32, 5.25, cz + 0.32, 'iron');
  // round starlight lantern: a 0.9 block cube with the corners cut (three crossed boxes)
  kit.detail(cx - 0.45, 5.3, cz - 0.3, cx + 0.45, 6.1, cz + 0.3, 'starlight', { emissive: 1 });
  kit.detail(cx - 0.3, 5.3, cz - 0.45, cx + 0.3, 6.1, cz + 0.45, 'starlight', { emissive: 1 });
  kit.detail(cx - 0.3, 5.2, cz - 0.3, cx + 0.3, 6.2, cz + 0.3, 'starlight', { emissive: 1 });
  kit.detail(cx - 0.4, 6.1, cz - 0.4, cx + 0.4, 6.3, cz + 0.4, 'iron');
  kit.detail(cx - 0.12, 6.3, cz - 0.12, cx + 0.12, 6.55, cz + 0.12, 'iron');
  kit.world.addLight(cx, 5.7, cz, 12, 'cool');
  kit.glows.push([cx, 5.7, cz, 0xa8c8ff]);
  kit.count('lamp posts');
  return [cx, 5.7, cz];
}

export function telescopeStand(kit, x, z, rot = 0) {
  const cx = x + 1.5;
  const cz = z + 1.5;
  kit.detail(cx - 0.16, 1.2, cz - 0.16, cx + 0.16, 2.7, cz + 0.16, 'brass');
  for (const [dx, dz] of [[-1.1, -0.8], [1.1, -0.8], [0, 1.2]]) {
    const px = cx + dx;
    const pz = cz + dz;
    kit.detail(Math.min(cx, px) - 0.1, 0, Math.min(cz, pz) - 0.1, Math.max(cx, px) + 0.1, 0.25, Math.max(cz, pz) + 0.1, 'brass');
    kit.detail(px - 0.12, 0, pz - 0.12, px + 0.12, 1.6, pz + 0.12, 'brass');
    kit.detail(cx + dx * 0.45 - 0.08, 1.0, cz + dz * 0.45 - 0.08, cx + dx * 0.45 + 0.08, 1.9, cz + dz * 0.45 + 0.08, 'brass');
  }
  kit.detail(cx - 0.4, 2.7, cz - 0.4, cx + 0.4, 3.0, cz + 0.4, 'iron');
  // tube aimed up and to the north (the sky), a stepped barrel
  const [ux, uz] = rot % 2 ? [1, 0] : [0, -1];
  for (let i = 0; i < 4; i++) {
    const t = i * 0.55;
    const r = 0.26 - i * 0.025;
    kit.detail(cx + ux * t - r, 3.0 + i * 0.5, cz + uz * t - r, cx + ux * t + r + 0.2 * Math.abs(ux), 3.45 + i * 0.5, cz + uz * t + r + 0.2 * Math.abs(uz), i === 3 ? 'brass' : 'cream');
  }
  kit.detail(cx + ux * 2.3 - 0.3, 4.95, cz + uz * 2.3 - 0.3, cx + ux * 2.3 + 0.3, 5.15, cz + uz * 2.3 + 0.3, 'brass');
  kit.count('telescope stands');
}

export function easel(kit, x, z, rot = 0) {
  const [w, d] = turn(rot, 3, 2);
  const cx = x + w / 2;
  const cz = z + d / 2;
  const along = rot % 2 ? [0, 1] : [1, 0];
  const px = (a, b) => [cx + along[0] * a + along[1] * b, cz + along[1] * a + along[0] * b];
  for (const a of [-1.1, 1.1]) {
    const [lx, lz] = px(a, 0);
    kit.detail(lx - 0.1, 0, lz - 0.1, lx + 0.1, 5.6, lz + 0.1, 'plank_dark');
  }
  const [bx, bz] = px(0, 0.7);
  kit.detail(bx - 0.1, 0, bz - 0.1, bx + 0.1, 3, bz + 0.1, 'plank_dark');
  // the chart: paper board and star dots (facing south: dots on the +z side)
  const [x0, z0] = px(-1.3, 0);
  kit.detail(cx - 1.3, 2.2, cz - 0.16, cx + 1.3, 5.2, cz + 0.12, 'paper');
  kit.detail(cx - 1.4, 2.0, cz - 0.1, cx + 1.4, 2.2, cz + 0.4, 'plank_dark');
  for (let i = 0; i < 9; i++) {
    const sx = cx - 1.0 + hash2(i, 3) * 2.0;
    const sy = 2.6 + hash2(i, 9) * 2.2;
    kit.detail(sx - 0.07, sy - 0.07, cz + 0.1, sx + 0.07, sy + 0.07, cz + 0.2, i % 3 ? 'ink' : 'data_blue');
  }
  kit.detail(cx - 0.9, 3.0, cz + 0.1, cx + 0.5, 3.05, cz + 0.15, 'ink');
  void x0; void z0;
  kit.count('easels');
}

export function bench(kit, x, z, rot = 0) {
  const [w, d] = turn(rot, 4, 2);
  const x0 = x + 0.1;
  const z0 = z + 0.2;
  const X1 = x + w - 0.1;
  const Z1 = z + d - 0.2;
  const along = rot % 2 === 0;
  kit.detail(x0, 1.0, z0, X1, 1.25, Z1, 'plank');
  for (const t of [0.35, 0.65]) {
    if (along) kit.detail(x0 + 0.1 + t * (w - 0.6), 0, z0 + 0.1, x0 + 0.5 + t * (w - 0.6), 1.0, Z1 - 0.1, 'iron');
    else kit.detail(x0 + 0.1, 0, z0 + 0.1 + t * (d - 0.6), X1 - 0.1, 1.0, z0 + 0.5 + t * (d - 0.6), 'iron');
  }
  // back rest on the north side (long benches) so it reads as a bench from the front
  if (along) kit.detail(x0, 1.25, z0, X1, 2.2, z0 + 0.2, 'plank');
  else kit.detail(x0, 1.25, z0, x0 + 0.2, 2.2, Z1, 'plank');
  kit.count('benches');
}

export function filmCrates(kit, x, z) {
  const crate = (cx, cz, y, tint) => {
    kit.detail(cx - 0.9, y, cz - 0.7, cx + 0.9, y + 0.95, cz + 0.7, tint ? 'crate_dark' : 'crate');
    kit.detail(cx - 0.95, y + 0.4, cz - 0.05, cx + 0.95, y + 0.55, cz + 0.05, 'iron');
    kit.detail(cx - 0.5, y + 0.55, cz + 0.7, cx + 0.5, y + 0.85, cz + 0.78, 'paper');
  };
  crate(x + 0.9, z + 0.8, 0, false);
  crate(x + 2.3, z + 0.8, 0, true);
  crate(x + 1.5, z + 0.9, 0.95, false);
  kit.count('film crates');
}

export function globe(kit, x, z) {
  const cx = x + 1;
  const cz = z + 1;
  kit.detail(cx - 0.7, 0, cz - 0.7, cx + 0.7, 0.35, cz + 0.7, 'plank_dark');
  kit.detail(cx - 0.12, 0.35, cz - 0.12, cx + 0.12, 1.6, cz + 0.12, 'brass');
  kit.detail(cx - 0.75, 1.6, cz - 0.75, cx + 0.75, 3.3, cz + 0.75, 'data_blue');
  kit.detail(cx - 0.55, 1.45, cz - 0.55, cx + 0.55, 3.45, cz + 0.55, 'data_blue');
  kit.detail(cx - 0.85, 2.1, cz - 0.5, cx + 0.85, 2.3, cz + 0.5, 'brass'); // the equator ring
  kit.detail(cx - 0.4, 2.4, cz + 0.6, cx + 0.2, 3.0, cz + 0.8, 'leaf');
  kit.detail(cx - 0.6, 1.9, cz - 0.7, cx - 0.2, 2.4, cz - 0.55, 'leaf');
  for (const [a, b] of [[0.3, 2.9], [-0.5, 2.7], [0.55, 2.3]]) kit.detail(cx + a - 0.07, b - 0.07, cz + 0.72, cx + a + 0.07, b + 0.07, cz + 0.8, 'starlight', { emissive: 0.5 });
  kit.count('globes');
}

export function sundial(kit, x, z) {
  kit.fill(x, 0, z, x + 2, 0, z + 2, 'stone');
  kit.detail(x + 0.2, 0.9, z + 0.2, x + 2.8, 1.1, z + 2.8, 'dome_white');
  kit.detail(x + 0.4, 1.1, z + 0.4, x + 2.6, 1.2, z + 2.6, 'brass');
  kit.detail(x + 1.45, 1.2, z + 1.0, x + 1.55, 1.9, z + 2.0, 'brass');
  kit.detail(x + 1.45, 1.2, z + 1.9, x + 1.55, 1.9, z + 2.0, 'brass');
  kit.count('sundials');
}

export function flowerBed(kit, x, z, o = {}) {
  kit.fill(x, 0, z, x + 11, 0, z + 3, 'cobble');
  kit.fill(x + 1, 0, z + 1, x + 10, 0, z + 2, 'dirt');
  const cols = o.colours || ['flower_cream', 'blossom', 'flower_pink'];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) {
    const h = hash2(x + i, z + j);
    kit.bit(x + 1.5 + i, 1, z + 1.5 + j, 0.34, 0.3 + h * 0.3, 0.34, cols[Math.floor(h * 7) % cols.length], 0.9);
    kit.bit(x + 1.5 + i, 0.5, z + 1.5 + j, 0.14, 0.6, 0.14, 'stem', 0.5);
  }
  kit.count('flower beds');
}

export function pad(kit, x, z, o = {}) {
  kit.fill(x, 0, z, x + 3, 0, z + 3, 'flagstone');
  kit.fill(x + 1, 0, z + 1, x + 2, 0, z + 2, 'cobble');
  kit.detail(x + 1.7, 0.0, x * 0 + z + 1.7, x + 2.3, 0.15, z + 2.3, 'dome_white');
  kit.count('pads');
}

export function pine(kit, x, z, o = {}) {
  const H = o.height ?? 14;
  const seed = o.seed ?? 1;
  for (let y = 0; y < H - 2; y++) {
    kit.set(x, y, z, 'log');
    if (y < 2) { kit.set(x - 1, y, z, 'log'); kit.set(x, y, z - 1, 'log'); kit.set(x - 1, y, z - 1, 'log'); }
  }
  // stacked drooping skirts, widest at the bottom, 'leaf_dark' with a 'hedge' course between
  let y = Math.floor(H * 0.3);
  let r = 3.6;
  let i = 0;
  while (y < H + 1 && r > 0.7) {
    kit.cyl(x + 0.5, z + 0.5, y, y, r, i % 2 ? 'hedge' : 'leaf_dark');
    kit.cyl(x + 0.5, z + 0.5, y + 1, y + 1, r - 0.9, i % 2 ? 'leaf_dark' : 'hedge');
    y += 2;
    r -= 0.7 + hash2(seed, i) * 0.15;
    i++;
  }
  kit.set(x, H, z, 'leaf_dark');
  kit.count('pines');
}

export const CUPS_MODEL = (() => {
  const boxes = [];
  // three cups on three arms at 120 degrees, turning about y; metres, relative to the pivot (the top of the mast)
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const ex = Math.round(Math.cos(a) * 0.5 * 20) / 20;
    const ez = Math.round(Math.sin(a) * 0.5 * 20) / 20;
    boxes.push([Math.min(0, ex) - 0.05, -0.05, Math.min(0, ez) - 0.05, Math.max(0, ex) + 0.05, 0.05, Math.max(0, ez) + 0.05, 'metal', 0]);
    boxes.push([ex - 0.15, -0.15, ez - 0.15, ex + 0.15, 0.15, ez + 0.15, 'cream', 0]);
  }
  boxes.push([-0.1, -0.1, -0.1, 0.1, 0.2, 0.1, 'iron', 0]);
  return { height: 0.4, parts: { cups: { pivot: [0, 0, 0], boxes } } };
})();

export function weatherMast(kit, x, z, opts = {}) {
  // footprint 6 x 6 cells x..x+5, z..z+5; four corner posts lean inward, braces between, a platform at 12, a mast above to 16
  const cx = x + 3;
  const cz = z + 3;
  kit.fill(x + 1, 0, z + 1, x + 4, 0, z + 4, 'stone');
  const post = (sx, sz, y0, y1, inset0, inset1, w = 0.25) => {
    const ax = cx + sx * (2 - inset0);
    const bx = cx + sx * (2 - inset1);
    const az = cz + sz * (2 - inset0);
    const bz = cz + sz * (2 - inset1);
    for (let k = 0; k < 4; k++) {
      const t = k / 4;
      const px = ax + (bx - ax) * t;
      const pz = az + (bz - az) * t;
      kit.detail(px - w, y0 + (y1 - y0) * t, pz - w, px + w, y0 + (y1 - y0) * (t + 0.25), pz + w, 'metal');
    }
  };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(sx, sz, 0.5, 12, 0, 1.2);
  for (const y of [3, 6, 9]) {
    const inset = (y / 12) * 1.2;
    const s = 2 - inset;
    kit.detail(cx - s, y, cz - s, cx + s, y + 0.18, cz - s + 0.18, 'iron');
    kit.detail(cx - s, y, cz + s - 0.18, cx + s, y + 0.18, cz + s, 'iron');
    kit.detail(cx - s, y, cz - s, cx - s + 0.18, y + 0.18, cz + s, 'iron');
    kit.detail(cx + s - 0.18, y, cz - s, cx + s, y + 0.18, cz + s, 'iron');
  }
  // diagonal braces on the south face
  for (let k = 0; k < 3; k++) {
    const y0 = 3 * k + 0.5;
    const s0 = 2 - (y0 / 12) * 1.2;
    const s1 = 2 - ((y0 + 3) / 12) * 1.2;
    for (let j = 0; j < 4; j++) {
      const t = j / 4;
      const a = (k % 2 ? 1 : -1) * (s0 + (s1 - s0) * t) * (1 - 2 * t * 0.0);
      const px = cx + (k % 2 ? -1 : 1) * (s0 * (1 - 2 * t));
      kit.detail(px - 0.1, y0 + 3 * t, cz + s0 - 0.2, px + 0.1, y0 + 3 * t + 0.8, cz + s0 - 0.05, 'metal');
      void a;
    }
  }
  // platform, rail, rain gauge, sky camera
  kit.detail(cx - 1.3, 12, cz - 1.3, cx + 1.3, 12.3, cz + 1.3, 'plank_dark');
  for (const sx of [-1, 1]) kit.detail(cx + sx * 1.25 - 0.05, 12.3, cz - 1.25, cx + sx * 1.25 + 0.05, 13.0, cz + 1.25, 'iron');
  kit.detail(cx - 1.25, 12.8, cz + 1.2, cx + 1.25, 13.0, cz + 1.3, 'iron');
  kit.detail(cx - 0.12, 12.3, cz - 0.12, cx + 0.12, 15.6, cz + 0.12, 'metal');
  kit.detail(cx - 0.9, 12.3, cz - 1.0, cx - 0.3, 13.1, cz - 0.4, 'cream'); // rain gauge
  kit.detail(cx - 0.8, 13.1, cz - 0.9, cx - 0.4, 13.2, cz - 0.5, 'water');
  kit.detail(cx + 0.35, 12.3, cz + 0.3, cx + 1.0, 13.0, cz + 0.9, 'iron'); // sky camera box
  kit.detail(cx + 0.45, 12.5, cz + 0.85, cx + 0.9, 12.9, cz + 1.0, 'starlight', { emissive: 0.8 });
  kit.detail(cx - 0.15, 15.6, cz - 0.15, cx + 0.15, 15.9, cz + 0.15, 'ramp_red', { emissive: 1 });
  kit.anchor('mast_top', cx, 15.9, cz);
  kit.anchor('mast_cups', cx, 15.0, cz);
  kit.count('weather mast');
  if (opts.parts !== false) {
    for (const part of Object.values(CUPS_MODEL.parts)) for (const b of part.boxes) kit.detail(cx + b[0] * 2, 15 + b[1] * 2, cz + b[2] * 2, cx + b[3] * 2, 15 + b[4] * 2, cz + b[5] * 2, b[6]);
  }
}

export function poolKerb(kit, x0, z0, x1, z1) {
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const edge = x === x0 || x === x1 || z === z0 || z === z1;
    if (edge) kit.set(x, 0, z, 'dome_white');
  }
}
