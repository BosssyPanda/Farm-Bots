// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/greens.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Archive Tower's trees (island 05): the gold ginkgo (a layered cone of flat fans, deep gold underneath, bright gold on every exposed
// top, a carpet of fallen leaves round the foot) and the dark cypress (a narrow tapering column). Every shape comes from the seed alone.
//   ginkgo(kit, x, z, { height (blocks, 11 or 18), seed })  returns { crown: [x, y, z], radius }
//   cypress(kit, x, z, { height, seed })

import { rngFor } from './lib.mjs';

const SHADE_BOX = (b) => ({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1 });

export function ginkgo(kit, x, z, opts = {}) {
  const H = opts.height ?? 11;
  const r = rngFor((opts.seed ?? 1) * 31 + 5);
  const big = H >= 15;
  const trunk = big ? 2 : 1;
  const crownBase = Math.round(H * 0.34);
  // trunk (two blocks thick on the big tree, one on the small), a flared foot
  for (let y = 0; y <= H - 2; y++) {
    if (big) kit.fill(x, y, z, x + 1, y, z + 1, 'log');
    else kit.set(x, y, z, 'log');
  }
  if (big) {
    kit.fill(x - 1, 0, z, x + 2, 0, z + 1, 'log');
    kit.fill(x, 0, z - 1, x + 1, 0, z + 2, 'log');
    kit.set(x + 3, 0, z, 'log');
    kit.set(x - 2, 0, z + 1, 'log');
  }
  const cx = x + (big ? 1 : 0.5);
  const cz = z + (big ? 1 : 0.5);
  const R = big ? 7 : 4.4;
  const box = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  const stretch = (px, py, pz, pr, pry) => {
    box.x0 = Math.min(box.x0, Math.floor(px - pr - 1)); box.x1 = Math.max(box.x1, Math.ceil(px + pr + 1));
    box.z0 = Math.min(box.z0, Math.floor(pz - pr - 1)); box.z1 = Math.max(box.z1, Math.ceil(pz + pr + 1));
    box.y0 = Math.min(box.y0, Math.floor(py - pry - 1)); box.y1 = Math.max(box.y1, Math.ceil(py + pry + 1));
  };
  // a layered cone: each layer is one wide flat fan and one or two smaller side fans, the layers shrink toward the tip
  const layers = Math.max(4, Math.round((H - crownBase) / 1.8));
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const y = crownBase + t * (H - crownBase - 1) + 1;
    const rad = R * (1 - t * 0.86) + 0.6;
    const ox = (r() - 0.5) * 1.6 * (1 - t);
    const oz = (r() - 0.5) * 1.6 * (1 - t);
    kit.blob(cx + ox, y, cz + oz, rad, 'ginkgo_deep', { ry: big ? 1.7 : 1.35, add: true });
    stretch(cx + ox, y, cz + oz, rad, 2);
    if (rad > 2.4) {
      const a = r() * 6.283;
      const sx = cx + Math.cos(a) * rad * 0.62;
      const sz = cz + Math.sin(a) * rad * 0.62;
      kit.blob(sx, y + 0.5, sz, rad * 0.52, 'ginkgo_deep', { ry: 1.2, add: true });
      stretch(sx, y + 0.5, sz, rad, 2);
    }
  }
  kit.blob(cx, H - 0.5, cz, 1.2, 'ginkgo_deep', { ry: 1.6, add: true });
  stretch(cx, H, cz, 2, 2);
  // every cell of deep gold with open air above turns bright gold: the crown reads lit from above
  const b = SHADE_BOX(box);
  for (let yy = b.y1; yy >= b.y0; yy--)
    for (let zz = b.z0; zz <= b.z1; zz++)
      for (let xx = b.x0; xx <= b.x1; xx++)
        if (kit.get(xx, yy, zz) === 'ginkgo_deep' && kit.get(xx, yy + 1, zz) === null) kit.set(xx, yy, zz, 'ginkgo_gold');
  // fallen leaves: flat gold chips scattered under and beyond the crown
  const n = big ? 34 : 16;
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283;
    const d = 1.2 + r() * (R + 1.5);
    const col = r() < 0.7 ? 'ginkgo_gold' : 'ginkgo_deep';
    kit.bit(cx + Math.cos(a) * d, 0.01, cz + Math.sin(a) * d, 0.5, 0.06, 0.4, col, 0);
  }
  kit.count('ginkgo trees');
  return { crown: [cx, H - 3, cz], radius: R, trunk };
}

export function cypress(kit, x, z, opts = {}) {
  const H = opts.height ?? 11;
  const r = rngFor((opts.seed ?? 1) * 17 + 3);
  kit.fill(x, 0, z, x, 1, z, 'log');
  const cx = x + 0.5;
  const cz = z + 0.5;
  for (let y = 1; y < H; y++) {
    const t = (y - 1) / (H - 1);
    // a flame shape: widest a third of the way up, a thin tip
    const rad = (1.0 + 1.8 * Math.sin(Math.min(1, t * 1.25 + 0.06) * Math.PI * 0.82)) * (1 - t * 0.35);
    kit.cyl(cx + (r() - 0.5) * 0.3, cz + (r() - 0.5) * 0.3, y, y, Math.max(0.7, rad * 0.78), 'cypress');
  }
  kit.set(x, H, z, 'cypress');
  kit.count('cypress trees');
  return { crown: [cx, H * 0.6, cz], radius: 3 };
}
