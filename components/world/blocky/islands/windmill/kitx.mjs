// Small helpers shared by the Windmill Works files (island 07): a kit wrapper that cuts long free boxes into 1-block pieces (the picture
// tool paints a long thin detail under its neighbours), gable roofs, and a few repeated shapes. Units are blocks (0.5 m); +z is south.

// Details longer than 1.2 blocks are cut into pieces of at most about 1 block.
export function splitKit(raw) {
  const kit = Object.create(raw);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const ex = Math.abs(x1 - x0);
    const ey = Math.abs(y1 - y0);
    const ez = Math.abs(z1 - z0);
    const m = Math.max(ex, ey, ez);
    if (m <= 1.2) return raw.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = m === ex ? 0 : m === ey ? 1 : 2;
    const n = Math.ceil(m - 1e-9);
    for (let i = 0; i < n; i++) {
      const a = lo.slice();
      const b = hi.slice();
      a[axis] = lo[axis] + (m * i) / n;
      b[axis] = lo[axis] + (m * (i + 1)) / n;
      raw.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
    }
    return undefined;
  };
  return kit;
}

// A gable roof in blocks. ridge: 'x' (the ridge runs east-west; the slopes face north and south) or 'z'.
// Cells x0..x1, z0..z1 are the WALLS; the roof overhangs them by `over` on every side. Rows rise one block each and shrink by 2 blocks
// on each side (a 1 : 2 slope), the last row (width 2) is the ridge cap. Returns the top y (exclusive) of the roof.
// gableFill: a colour for the triangular end walls under the roof (null for none).
export function gable(kit, { x0, x1, z0, z1, y, ridge = 'x', over = 1, mat = 'roof_slate', cap = 'roof_slate_cap', fill = 'plank', trim = null }) {
  const alongLo = ridge === 'x' ? x0 : z0;
  const alongHi = ridge === 'x' ? x1 : z1;
  const acrossLo0 = ridge === 'x' ? z0 : x0;
  const acrossHi0 = ridge === 'x' ? z1 : x1;
  let lo = acrossLo0 - over;
  let hi = acrossHi0 + over;
  let row = 0;
  for (;;) {
    const width = hi - lo + 1;
    const isCap = width <= 2;
    const yy = y + row;
    for (let a = alongLo - over; a <= alongHi + over; a++) {
      for (let c = lo; c <= hi; c++) {
        const x = ridge === 'x' ? a : c;
        const z = ridge === 'x' ? c : a;
        kit.set(x, yy, z, isCap ? cap : mat);
      }
    }
    // the eave edge reads as a darker course
    if (!isCap && trim) {
      for (let a = alongLo - over; a <= alongHi + over; a++) {
        for (const c of [lo, hi]) kit.set(ridge === 'x' ? a : c, yy, ridge === 'x' ? c : a, trim);
      }
    }
    // end walls: fill the triangle under this row (between the wall faces), only where the roof stands above the wall top
    if (fill && !isCap) {
      for (const a of [alongLo, alongHi]) {
        for (let c = Math.max(lo + over, acrossLo0); c <= Math.min(hi - over, acrossHi0); c++) {
          kit.set(ridge === 'x' ? a : c, yy, ridge === 'x' ? c : a, fill);
        }
      }
    }
    if (isCap) return yy + 1;
    lo += 2;
    hi -= 2;
    row++;
    if (hi - lo + 1 < 2) {
      // odd width: the row above is a single-block ridge; draw it as the cap too
      lo = Math.min(lo, hi);
      hi = lo + 1;
    }
  }
}

// A hollow-ish box of walls with a floor and no roof: walls from y0..y1, ring only.
export function wallBox(kit, x0, y0, z0, x1, y1, z1, mat) {
  kit.walls(x0, y0, z0, x1, y1, z1, mat);
}

// A window, one block wide and two tall, set into a wall plane: glass block, sill, lintel and two shutters (free boxes).
// face: 'n' | 's' | 'e' | 'w'. (x, z) is the wall cell, y the glass bottom. lit: use the emissive window colour.
export function windowAt(kit, x, y, z, face, { lit = true, shutter = 'shutter_blue', sill = 'timber', tall = 2 } = {}) {
  const col = lit ? 'window' : 'iron';
  for (let k = 0; k < tall; k++) kit.set(x, y + k, z, col);
  const f = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[face];
  // sill below, lintel above, standing proud of the wall by 0.25 block
  const px = (a) => (f[0] === 0 ? a : f[0] > 0 ? x + 1 + 0.25 * a : x - 0.25 * a);
  void px;
  if (f[1] !== 0) {
    const zf = f[1] > 0 ? z + 1 : z;
    const dz = f[1] > 0 ? 0.3 : -0.3;
    kit.detail(x - 0.1, y - 0.3, zf, x + 1.1, y, zf + dz, sill);
    kit.detail(x - 0.1, y + tall, zf, x + 1.1, y + tall + 0.3, zf + dz, sill);
    if (shutter) {
      kit.detail(x - 0.55, y, zf, x - 0.05, y + tall, zf + dz * 0.6, shutter);
      kit.detail(x + 1.05, y, zf, x + 1.55, y + tall, zf + dz * 0.6, shutter);
    }
  } else {
    const xf = f[0] > 0 ? x + 1 : x;
    const dx = f[0] > 0 ? 0.3 : -0.3;
    kit.detail(xf, y - 0.3, z - 0.1, xf + dx, y, z + 1.1, sill);
    kit.detail(xf, y + tall, z - 0.1, xf + dx, y + tall + 0.3, z + 1.1, sill);
    if (shutter) {
      kit.detail(xf, y, z - 0.55, xf + dx * 0.6, y + tall, z - 0.05, shutter);
      kit.detail(xf, y, z + 1.05, xf + dx * 0.6, y + tall, z + 1.55, shutter);
    }
  }
}

// A sack of flour or grain as free boxes: body, a tied neck and a darker fold. (x, z) = the cell's south-west corner; w, d in blocks.
export function sack(kit, x, y, z, colour = 'flour', { w = 1.5, d = 1.2, h = 1.5, tie = 'rope' } = {}) {
  kit.detail(x, y, z, x + w, y + h * 0.8, z + d, colour);
  kit.detail(x + w * 0.12, y + h * 0.8, z + d * 0.12, x + w * 0.88, y + h, z + d * 0.88, colour);
  kit.detail(x + w * 0.3, y + h, z + d * 0.3, x + w * 0.7, y + h + 0.3, z + d * 0.7, colour);
  kit.detail(x + w * 0.2, y + h * 0.78, z + d * 0.2, x + w * 0.8, y + h * 0.86, z + d * 0.8, tie);
}
