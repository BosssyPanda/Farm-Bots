// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/kitUtil.js, option B only). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Small helpers every Clockwork Workshop file shares. Free details longer than 1.2 blocks are cut into 1-block pieces, because the
// picture tool and the game sort boxes by their near corner and would paint a long thin box under the block next to it.
// d(...) is kit.detail with that cut; ring/disc/gear help with round things made of blocks and details.

export function wrap(rawKit) {
  const kit = Object.create(rawKit);
  kit.detail = (x0, y0, z0, x1, y1, z1, color, opts = {}) => {
    const ex = Math.abs(x1 - x0);
    const ey = Math.abs(y1 - y0);
    const ez = Math.abs(z1 - z0);
    const m = Math.max(ex, ey, ez);
    if (m <= 1.2) return rawKit.detail(x0, y0, z0, x1, y1, z1, color, opts);
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)];
    const hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)];
    const axis = m === ex ? 0 : m === ey ? 1 : 2;
    const n = Math.ceil(m - 1e-9);
    for (let i = 0; i < n; i++) {
      const a = lo.slice();
      const b = hi.slice();
      a[axis] = lo[axis] + (m * i) / n;
      b[axis] = lo[axis] + (m * (i + 1)) / n;
      rawKit.detail(a[0], a[1], a[2], b[0], b[1], b[2], color, opts);
    }
  };
  return kit;
}

// A flat gear in the x-y plane (faces south) made of blocks: hub, ring, spokes and teeth. cx, cy are cell centres (may end in .5);
// r = outer radius of the ring in blocks (teeth add 0.8); z = the cell row it sits in; depth = cells thick (to the south).
export function gearXY(kit, cx, cy, z, r, name, { teeth = 8, hubName = name, depth = 1, spokes = 4, toothName = name, ringW = 1.3 } = {}) {
  const R = Math.ceil(r + 2);
  for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++) {
    for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const rr = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const toothR = r + (Math.cos(a * teeth) > 0.1 ? 0.8 : -0.15);
      let pick = null;
      if (rr <= Math.max(1.0, r * 0.2)) pick = hubName;
      else if (rr < toothR && rr >= r - ringW) pick = rr > r - 0.2 ? toothName : name;
      else if (rr < r - ringW && spokes > 0) {
        let m = 9;
        for (let i = 0; i < spokes; i++) m = Math.min(m, Math.abs(Math.sin(a - (i * Math.PI) / spokes)) * rr);
        if (m < 0.62) pick = name;
      }
      if (pick) for (let d = 0; d < depth; d++) kit.set(x, y, z + d, pick);
    }
  }
}

// A kit whose every y is raised by dy blocks (a building set on a plinth). Anchors shift too, so the caller adds nothing.
export function lift(raw, dy) {
  const k = Object.create(raw);
  k.set = (x, y, z, n) => raw.set(x, y + dy, z, n);
  k.add = (x, y, z, n) => raw.add(x, y + dy, z, n);
  k.get = (x, y, z) => raw.get(x, y + dy, z);
  k.clear = (x0, y0, z0, x1, y1, z1) => raw.clear(x0, y0 + dy, z0, x1, y1 + dy, z1);
  k.fill = (x0, y0, z0, x1, y1, z1, n) => raw.fill(x0, y0 + dy, z0, x1, y1 + dy, z1, n);
  k.walls = (x0, y0, z0, x1, y1, z1, n) => raw.walls(x0, y0 + dy, z0, x1, y1 + dy, z1, n);
  k.cyl = (cx, cz, y0, y1, r, n, o) => raw.cyl(cx, cz, y0 + dy, y1 + dy, r, n, o);
  k.blob = (cx, cy, cz, r, n, o) => raw.blob(cx, cy + dy, cz, r, n, o);
  k.line = (x0, y0, z0, x1, y1, z1, n) => raw.line(x0, y0 + dy, z0, x1, y1 + dy, z1, n);
  k.detail = (x0, y0, z0, x1, y1, z1, c, o) => raw.detail(x0, y0 + dy, z0, x1, y1 + dy, z1, c, o);
  k.bit = (x, y, z, sx, sy, sz, c, sw) => raw.bit(x, y + dy, z, sx, sy, sz, c, sw);
  k.light = (x, y, z, l) => raw.light(x, y + dy, z, l);
  k.lantern = (x, y, z) => raw.lantern(x, y + dy, z);
  k.anchor = (n, x, y, z) => raw.anchor(n, x, y + dy, z);
  return k;
}
