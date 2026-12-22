// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/guildhall.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Guildhall of Market Town: 18 blocks wide (x) by 12 deep (z), 15 blocks tall (y 0..14) to the ridge.
// Stone ground floor, plaster upper floor, slate roof with two dormers. The front faces SOUTH: a big double
// door under a brass-trimmed porch (whose roof is the guildmaster's balcony), a chalkboard price table to the
// left of it, three tall lit upper windows, a brass blade sign and one teal-and-saffron banner.
// One block is half a metre. y = 0 is the first course above the ground; +z is south, +x is east.
// Anchors: door (the doorstep, on the ground), board (centre of the chalkboard face), chimney (top, for smoke).

// The preview and the game sort boxes by their near corner, so a long thin box can be painted under a wall block
// that stands behind it. Long details are therefore cut into one-block pieces along their longest side.
function splitDetails(rawKit) {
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

export function build(rawKit, at) {
  const kit = splitDetails(rawKit);
  const x0 = at.x - 9; // west edge cell
  const x1 = at.x + 8; // east edge cell
  const z0 = at.z - 6; // north edge cell
  const z1 = at.z + 5; // south edge cell
  const cx = at.x; // facade centre line (a block edge)
  const zf = z1 + 1; // the south wall's outer face

  // ------------------------------------------------------------ wall-face helpers (same convention as the farmhouse)
  const cell = (side, u, y, k) => {
    if (side === 'S') return [u, y, z1 - k];
    if (side === 'N') return [u, y, z0 + k];
    if (side === 'E') return [x1 - k, y, u];
    return [x0 + k, y, u];
  };
  const put = (side, u, y, k, name) => {
    const [x, yy, z] = cell(side, u, y, k);
    kit.set(x, yy, z, name);
  };
  const box = (side, u0, y0, w0, u1, y1, w1, color) => {
    if (side === 'S') kit.detail(u0, y0, z1 + 1 + w0, u1, y1, z1 + 1 + w1, color);
    else if (side === 'N') kit.detail(u0, y0, z0 - w1, u1, y1, z0 - w0, color);
    else if (side === 'E') kit.detail(x1 + 1 + w0, y0, u0, x1 + 1 + w1, y1, u1, color);
    else kit.detail(x0 - w1, y0, u0, x0 - w0, y1, u1, color);
  };

  // A window w wide, h tall: lit glass (set back one block when `recess`), mullion, transom, frame, sill, shutters.
  const opening = (side, u, y, o = {}) => {
    const { w = 2, h = 3, recess = false, shutters = null, sill = 0.45, frame = 'timber', trim = 'timber', head = true } = o;
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        if (recess) {
          put(side, u + i, y + j, 0, 'air');
          put(side, u + i, y + j, 1, 'window');
        } else put(side, u + i, y + j, 0, 'window');
      }
    const wf = recess ? -1 : 0;
    if (w >= 2) box(side, u + w / 2 - 0.125, y, wf, u + w / 2 + 0.125, y + h, wf + 0.25, frame);
    if (h >= 3) box(side, u, y + h - 1.125, wf, u + w, y + h - 0.875, wf + 0.25, frame);
    else if (h === 2) box(side, u, y + 0.875, wf, u + w, y + 1.125, wf + 0.25, frame);
    box(side, u - 0.45, y - 0.3, 0, u + w + 0.45, y, sill, trim);
    if (head) box(side, u - 0.4, y + h, 0, u + w + 0.4, y + h + 0.3, 0.35, trim);
    if (recess) {
      box(side, u - 0.2, y, 0, u, y + h, 0.2, trim);
      box(side, u + w, y, 0, u + w + 0.2, y + h, 0.2, trim);
    }
    if (shutters) {
      const sw = Math.min(1, w / 2) * 0.9;
      box(side, u - sw, y, 0, u, y + h, 0.28, shutters);
      box(side, u + w, y, 0, u + w + sw, y + h, 0.28, shutters);
      for (let s = 1; s < h; s++) {
        box(side, u - sw, y + s - 0.05, 0.28, u, y + s + 0.05, 0.36, 'timber');
        box(side, u + w, y + s - 0.05, 0.28, u + w + sw, y + s + 0.05, 0.36, 'timber');
      }
    }
  };

  // ------------------------------------------------------------ body: plinth, stone ground floor, beam, plaster upper floor
  kit.walls(x0, 0, z0, x1, 0, z1, 'cobble');
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'plank_dark');
  kit.walls(x0, 1, z0, x1, 4, z1, 'stone');
  kit.walls(x0, 5, z0, x1, 5, z1, 'timber'); // string course between the floors
  kit.walls(x0, 6, z0, x1, 8, z1, 'plaster');
  // Corner quoins: alternate cobble blocks up the stone corners, and long-and-short beside them.
  for (let y = 1; y <= 4; y++) {
    if (y % 2 === 1) {
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) kit.set(x, y, z, 'cobble');
      kit.set(x0 + 1, y, z1, 'stone');
    } else {
      kit.set(x0 + 1, y, z1, 'cobble');
      kit.set(x1 - 1, y, z1, 'cobble');
      kit.set(x0, y, z1 - 1, 'cobble');
      kit.set(x1, y, z1 - 1, 'cobble');
    }
  }
  // Upper corner posts, and the beam standing proud on every side.
  for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) for (let y = 6; y <= 8; y++) kit.set(x, y, z, 'timber');
  for (const side of ['S', 'N']) box(side, x0 - 0.25, 5, 0, x1 + 1.25, 6, 0.25, 'timber');
  for (const side of ['E', 'W']) box(side, z0 - 0.25, 5, 0, z1 + 1.25, 6, 0.25, 'timber');
  // Stone plinth stands a little proud all round.
  box('S', x0 - 0.25, 0, 0, x1 + 1.25, 0.7, 0.3, 'cobble');
  box('N', x0 - 0.25, 0, 0, x1 + 1.25, 0.7, 0.3, 'cobble');
  box('E', z0 - 0.25, 0, 0, z1 + 1.25, 0.7, 0.3, 'cobble');
  box('W', z0 - 0.25, 0, 0, z1 + 1.25, 0.7, 0.3, 'cobble');
  // Timber studs on the plaster storey, so no flat wall runs on.
  for (const u of [cx - 4, cx - 2, cx + 2, cx + 4]) for (let y = 6; y <= 8; y++) box('S', u - 0.125, y, 0, u + 0.125, y + 1, 0.12, 'timber');

  // ------------------------------------------------------------ roof: slate, ridge east-west, 2 blocks wide at y 14
  const roofH = (z) => 9 + Math.min(z - z0, z1 - z, 5);
  for (let z = z0; z <= z1; z++) {
    const h = roofH(z);
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      // one band of darker slate, a third of the way up each slope
      const band = h === 11;
      kit.set(x, h, z, h === 14 || band ? 'roof_slate_cap' : 'roof_slate');
      kit.add(x, h - 1, z, 'roof_slate');
    }
  }
  // Gable ends: plaster triangle, timber barge edge, lit attic window.
  for (const side of ['E', 'W']) {
    for (let z = z0; z <= z1; z++) {
      const top = roofH(z) - 2;
      for (let y = 9; y <= top; y++) put(side, z, y, 0, y === top ? 'timber' : 'plaster');
    }
    opening(side, cx === at.x ? at.z - 1 : at.z - 1, 10, { w: 2, h: 2, shutters: 'awning_teal', sill: 0.35 });
  }
  // Eave: a timber frieze, a slate lip, and corbels under it. Left open where a dormer stands.
  const dormers = [
    { a: at.x - 7, b: at.x - 4 },
    { a: at.x + 3, b: at.x + 6 },
  ];
  const lipSpans = [
    [x0 - 1, dormers[0].a],
    [dormers[0].b + 1, dormers[1].a],
    [dormers[1].b + 1, x1 + 2],
  ];
  for (const [a, b] of lipSpans) {
    kit.detail(a, 9.0, zf, b, 9.5, zf + 0.95, 'roof_slate');
    kit.detail(a, 9.5, zf, b, 9.8, zf + 0.55, 'roof_slate_cap');
    kit.detail(a, 8.65, zf, b, 9.0, zf + 0.32, 'timber');
  }
  kit.detail(x0 - 1, 9.0, z0 - 0.95, x1 + 2, 9.5, z0, 'roof_slate');
  kit.detail(x0 - 1, 9.5, z0 - 0.55, x1 + 2, 9.8, z0, 'roof_slate_cap');
  kit.detail(x0 - 1, 8.65, z0 - 0.32, x1 + 2, 9.0, z0, 'timber');
  // Ridge crest finials: brass spikes at both gable ends.
  for (const x of [x0 - 0.5, x1 + 1.5]) {
    kit.detail(x - 0.1, 15, at.z - 0.1, x + 0.1, 16.3, at.z + 0.1, 'iron');
    kit.detail(x - 0.22, 16.3, at.z - 0.22, x + 0.22, 16.75, at.z + 0.22, 'brass');
  }

  // ------------------------------------------------------------ two dormers on the south slope
  for (const d of dormers) {
    const heights = [12, 13, 13, 12];
    for (let z = z1 - 3; z <= z1; z++)
      for (let i = 0; i < 4; i++) {
        const x = d.a + i;
        const h = heights[i];
        for (let y = 9; y < h - 1; y++) kit.set(x, y, z, i === 0 || i === 3 ? 'plaster' : 'plaster');
        if (z === z1) kit.set(x, h - 1, z, i === 0 || i === 3 ? 'roof_slate' : 'plaster');
        kit.set(x, h, z, h === 13 ? 'roof_slate_cap' : 'roof_slate');
        kit.add(x, h - 1, z, 'roof_slate');
      }
    // front: lit window 2x2 with shutters, timber posts at the corners, and a brass finial on the peak
    for (let y = 9; y <= 11; y++) {
      kit.set(d.a, y, z1, 'timber');
      kit.set(d.b, y, z1, 'timber');
    }
    opening('S', d.a + 1, 9, { w: 2, h: 2, shutters: null, sill: 0.45 });
    kit.detail(d.a - 0.2, 12.0, zf, d.b + 1.2, 12.3, zf + 0.5, 'roof_slate_cap');
    kit.detail((d.a + d.b + 1) / 2 - 0.1, 14.0, z1 + 0.4, (d.a + d.b + 1) / 2 + 0.1, 14.6, z1 + 0.6, 'iron');
    kit.detail((d.a + d.b + 1) / 2 - 0.2, 14.6, z1 + 0.3, (d.a + d.b + 1) / 2 + 0.2, 15.0, z1 + 0.7, 'brass');
    kit.count('dormer');
  }

  // Two skylights on the north slope: lit panes in a slate-capped timber frame.
  for (const sxl of [at.x - 5, at.x + 3]) {
    const sz = z0 + 3;
    for (let dx = 0; dx < 2; dx++) kit.set(sxl + dx, roofH(sz), sz, 'window');
    kit.detail(sxl - 0.12, roofH(sz) + 1, sz - 0.12, sxl + 2.12, roofH(sz) + 1.2, sz + 1.12, 'timber');
    kit.detail(sxl - 0.12, roofH(sz) + 1, sz - 0.12, sxl + 0.12, roofH(sz) + 1.3, sz + 1.12, 'timber');
    kit.detail(sxl + 1.88, roofH(sz) + 1, sz - 0.12, sxl + 2.12, roofH(sz) + 1.3, sz + 1.12, 'timber');
    kit.detail(sxl + 0.9, roofH(sz) + 1, sz - 0.1, sxl + 1.1, roofH(sz) + 1.15, sz + 1.1, 'timber');
    kit.count('skylights');
  }

  // ------------------------------------------------------------ chimney: brick 2x2 on the ridge, wide cap, pots
  const chx = at.x + 1; // west block of the stack
  const chz = at.z - 1;
  for (let y = 9; y <= 18; y++) for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) kit.set(chx + dx, y, chz + dz, 'brick');
  kit.detail(chx - 0.3, 17.2, chz - 0.3, chx + 2.3, 17.5, chz + 2.3, 'brick');
  kit.detail(chx - 0.35, 19.0, chz - 0.35, chx + 2.35, 19.5, chz + 2.35, 'brick');
  kit.detail(chx - 0.2, 19.5, chz - 0.2, chx + 2.2, 19.8, chz + 2.2, 'roof_slate_cap');
  kit.detail(chx + 0.3, 19.8, chz + 0.3, chx + 0.9, 20.5, chz + 0.9, 'roof_terra_cap');
  kit.detail(chx + 1.1, 19.8, chz + 1.1, chx + 1.7, 20.3, chz + 1.7, 'roof_terra_cap');
  kit.anchor('chimney', chx + 1, 20.7, chz + 1);
  kit.count('chimney');

  // ------------------------------------------------------------ the front (south)
  // Upper floor: three tall lit windows (2 x 3) with teal shutters; the middle one opens on the balcony.
  for (const wu of [cx - 8, cx - 1, cx + 6]) opening('S', wu, 6, { w: 2, h: 3, shutters: wu === cx - 1 ? null : 'awning_teal', sill: 0.5 });
  // Flower boxes under the two outer windows.
  const flowers = ['flower_red', 'flower_yellow', 'flower_cream', 'flower_pink', 'flower_yellow'];
  for (const wu of [cx - 8, cx + 6]) {
    box('S', wu - 0.2, 5.05, 0, wu + 2.2, 5.75, 0.6, 'plank_dark');
    kit.count('flower boxes');
    for (let i = 0; i < 5; i++) {
      const fx = wu + 0.15 + i * 0.42;
      kit.bit(fx, 5.75, zf + 0.5, 0.3, 0.3, 0.3, 'leaf', 0.6);
      kit.bit(fx, 6.0, zf + 0.5, 0.14, 0.35, 0.14, 'stem', 0.8);
      kit.bit(fx, 6.3, zf + 0.5, 0.3, 0.26, 0.3, flowers[(i + wu) & 3], 1.2);
    }
  }
  // Ground floor, right of the door: two recessed stone-framed windows 2 x 3 with iron-barred look and flower boxes.
  for (const wu of [cx + 3, cx + 6]) {
    opening('S', wu, 2, { w: 2, h: 3, recess: true, trim: 'cobble', sill: 0.5 });
    box('S', wu - 0.2, 1.1, 0, wu + 2.2, 1.75, 0.6, 'plank_dark');
    kit.count('flower boxes');
    for (let i = 0; i < 5; i++) {
      const fx = wu + 0.15 + i * 0.42;
      kit.bit(fx, 1.75, zf + 0.5, 0.3, 0.3, 0.3, 'leaf', 0.6);
      kit.bit(fx, 2.0, zf + 0.5, 0.14, 0.35, 0.14, 'stem', 0.8);
      kit.bit(fx, 2.3, zf + 0.5, 0.3, 0.26, 0.3, flowers[(i + wu + 1) & 3], 1.2);
    }
  }

  // The double door: 4 wide, set back one block, arched by a lit fanlight and stone shoulders.
  for (let u = cx - 2; u <= cx + 1; u++)
    for (let y = 1; y <= 4; y++) {
      put('S', u, y, 0, 'air');
      put('S', u, y, 1, y === 4 ? ((u === cx - 1 || u === cx) ? 'window' : 'cobble') : 'door');
    }
  box('S', cx - 0.07, 1, -1, cx + 0.07, 4, -0.7, 'iron'); // the seam between the leaves
  for (const dx of [-0.45, 0.3]) kit.detail(cx + dx, 2.3, zf - 0.75, cx + dx + 0.15, 2.9, zf - 0.55, 'brass'); // handles
  for (const dx of [-1.6, -0.9, 0.7, 1.4]) for (const dy of [1.6, 3.3]) kit.detail(cx + dx - 0.1, dy - 0.1, zf - 0.72, cx + dx + 0.1, dy + 0.1, zf - 0.62, 'brass'); // studs
  // Door frame in brass trim, stone jambs.
  box('S', cx - 2.4, 1, 0, cx - 2, 5, 0.3, 'cobble');
  box('S', cx + 2, 1, 0, cx + 2.4, 5, 0.3, 'cobble');
  box('S', cx - 2.4, 4.6, 0, cx + 2.4, 5.0, 0.4, 'cobble');
  box('S', cx - 2.12, 1, 0.3, cx - 2.0, 4.6, 0.4, 'brass');
  box('S', cx + 2.0, 1, 0.3, cx + 2.12, 4.6, 0.4, 'brass');
  box('S', cx - 2.0, 3.85, -0.9, cx - 1.0, 4.0, 0, 'brass'); // arch spring
  box('S', cx + 1.0, 3.85, -0.9, cx + 2.0, 4.0, 0, 'brass');
  box('S', cx - 1.1, 4.5, 0.05, cx + 1.1, 4.68, 0.3, 'brass'); // keystone band

  // The porch: flagstone floor, two timber posts with brass collars and capitals, a plank roof that is also the balcony.
  const px0 = cx - 3;
  const px1 = cx + 2;
  kit.fill(px0, 0, zf, px1, 0, zf + 1, 'flagstone');
  kit.fill(cx - 2, 0, zf + 2, cx + 1, 0, zf + 2, 'stone'); // doorstep
  kit.detail(cx - 1.6, 0, zf + 3, cx + 1.6, 0.5, zf + 3.6, 'stone');
  kit.fill(px0, 5, zf, px1, 5, zf + 1, 'plank_dark');
  for (const px of [px0 + 0.5, px1 + 0.5]) {
    const pz = zf + 1.5;
    kit.detail(px - 0.35, 1, pz - 0.35, px + 0.35, 5, pz + 0.35, 'timber');
    kit.detail(px - 0.5, 1, pz - 0.5, px + 0.5, 1.4, pz + 0.5, 'brass');
    kit.detail(px - 0.5, 4.5, pz - 0.5, px + 0.5, 4.95, pz + 0.5, 'brass');
    kit.detail(px - 0.45, 1.4, pz - 0.45, px + 0.45, 1.55, pz + 0.45, 'plank_dark');
  }
  // Brass edge trim round the front and sides of the balcony floor.
  kit.detail(px0, 5.55, zf + 2, px1 + 1, 5.95, zf + 2.12, 'brass');
  kit.detail(px0 - 0.12, 5.55, zf, px0, 5.95, zf + 2.12, 'brass');
  kit.detail(px1 + 1, 5.55, zf, px1 + 1.12, 5.95, zf + 2.12, 'brass');
  // Balcony railing: brass rail and finials, slim iron balusters.
  const rz = zf + 1.88;
  kit.detail(px0, 6.8, rz, px1 + 1, 7.05, rz + 0.12, 'brass');
  kit.detail(px0, 6.0, rz, px1 + 1, 6.22, rz + 0.12, 'brass');
  kit.detail(px0, 6.8, zf, px0 + 0.12, 7.05, zf + 2, 'brass');
  kit.detail(px1 + 0.88, 6.8, zf, px1 + 1, 7.05, zf + 2, 'brass');
  for (let i = 0; i <= 12; i++) {
    const bx = px0 + 0.2 + i * ((px1 + 1 - px0 - 0.4) / 12);
    kit.detail(bx - 0.05, 6.22, rz + 0.01, bx + 0.05, 6.8, rz + 0.11, 'iron');
  }
  for (let i = 1; i <= 3; i++) {
    const bz = zf + i * 0.5;
    kit.detail(px0 + 0.01, 6.22, bz - 0.05, px0 + 0.11, 6.8, bz + 0.05, 'iron');
    kit.detail(px1 + 0.89, 6.22, bz - 0.05, px1 + 0.99, 6.8, bz + 0.05, 'iron');
  }
  for (const [fx, fz] of [[px0, zf + 2], [px1 + 1, zf + 2]]) {
    kit.detail(fx - 0.18, 6.0, fz - 0.18, fx + 0.18, 7.35, fz + 0.18, 'brass');
    kit.detail(fx - 0.26, 7.35, fz - 0.26, fx + 0.26, 7.65, fz + 0.26, 'brass');
  }
  // Two lanterns hang from the porch ceiling by short chains.
  for (const lx of [cx - 2.4, cx + 2.4]) {
    kit.detail(lx - 0.04, 4.65, zf + 1.1, lx + 0.04, 5.0, zf + 1.18, 'iron');
    kit.lantern(lx, 4.0, zf + 1.14);
  }
  kit.count('porch');

  // ------------------------------------------------------------ the chalkboard: 6 x 4 blocks, left of the door
  const bx0 = cx - 9;
  const bx1 = cx - 3;
  const by0 = 1;
  const by1 = 5;
  kit.detail(bx0, by0, zf, bx1, by1, zf + 0.3, 'timber'); // frame
  kit.detail(bx0 + 0.35, by0 + 0.35, zf + 0.3, bx1 - 0.35, by1 - 0.35, zf + 0.38, 'chalk_green'); // slate face
  kit.detail(bx0, by1 - 0.12, zf + 0.3, bx1, by1, zf + 0.42, 'plank_dark'); // top moulding
  kit.detail(bx0, by0, zf + 0.3, bx1, by0 + 0.12, zf + 0.42, 'plank_dark');
  // Chalk ledge underneath, with chalk and a rag.
  kit.detail(bx0 + 0.5, 0.7, zf, bx1 - 0.5, 0.92, zf + 0.8, 'plank');
  kit.detail(bx0 + 1.0, 0.92, zf + 0.25, bx0 + 1.5, 1.0, zf + 0.35, 'white');
  kit.detail(bx0 + 1.65, 0.92, zf + 0.3, bx0 + 1.95, 1.0, zf + 0.4, 'cream');
  kit.detail(bx1 - 1.6, 0.92, zf + 0.2, bx1 - 1.0, 1.05, zf + 0.6, 'cloth_blue');
  // The price table: a heading, a rule, and four rows of item-marks, dotted leaders and prices.
  const fz0 = zf + 0.38;
  const fz1 = zf + 0.46;
  const mark = (ax, ay, w, h, col) => kit.detail(ax, ay, fz0, ax + w, ay + h, fz1, col);
  const ix0 = bx0 + 0.65;
  const ix1 = bx1 - 0.65;
  // heading
  const title = [0.28, 0.14, 0.28, 0.28, 0.14, 0.28, 0.28, 0.14, 0.28, 0.14, 0.28];
  let tx = (ix0 + ix1) / 2 - 1.2;
  title.forEach((w, i) => {
    if (i % 2 === 0) mark(tx, 4.0, 0.2, 0.34, 'white');
    tx += 0.22;
  });
  mark(ix0, 3.78, ix1 - ix0, 0.06, 'cream');
  // rows
  const rowY = [3.2, 2.6, 2.0, 1.4];
  const words = [[0.6, 0.3, 0.45], [0.45, 0.5, 0.3, 0.2], [0.7, 0.35], [0.4, 0.4, 0.55]];
  rowY.forEach((ry, r) => {
    let wx = ix0;
    words[r].forEach((w, i) => {
      mark(wx, ry, w, 0.2, i % 2 === 0 ? 'white' : 'cream');
      mark(wx + 0.02, ry + 0.2, w * 0.5, 0.06, 'cream');
      wx += w + 0.14;
    });
    for (let d = wx + 0.1; d < ix1 - 0.95; d += 0.26) mark(d, ry + 0.06, 0.08, 0.08, 'cream');
    // price: two numerals and a coin
    mark(ix1 - 0.85, ry - 0.02, 0.22, 0.32, 'white');
    mark(ix1 - 0.55, ry - 0.02, 0.22, 0.32, r % 2 ? 'cream' : 'white');
    mark(ix1 - 0.2, ry + 0.03, 0.2, 0.2, 'brass');
  });

  // ------------------------------------------------------------ banner (teal and saffron) and the brass blade sign
  const bnx = cx - 5.3; // banner west edge
  const bnz = zf + 0.14;
  kit.detail(bnx - 0.3, 8.65, zf, bnx + 2.3, 8.85, zf + 0.5, 'iron'); // pole
  for (const bx of [bnx - 0.3, bnx + 2.3]) kit.detail(bx - 0.15, 8.55, zf + 0.15, bx + 0.15, 8.95, zf + 0.45, 'brass');
  kit.detail(bnx, 6.5, bnz, bnx + 2.0, 8.65, bnz + 0.14, 'awning_teal');
  kit.detail(bnx, 5.9, bnz, bnx + 2.0, 6.5, bnz + 0.14, 'awning_saffron');
  kit.detail(bnx, 5.45, bnz, bnx + 0.85, 5.9, bnz + 0.14, 'awning_saffron'); // swallow tails
  kit.detail(bnx + 1.15, 5.45, bnz, bnx + 2.0, 5.9, bnz + 0.14, 'awning_saffron');
  kit.detail(bnx + 0.75, 7.2, bnz + 0.14, bnx + 1.25, 7.9, bnz + 0.2, 'awning_saffron'); // emblem on the teal
  kit.detail(bnx + 0.85, 7.4, bnz + 0.2, bnx + 1.15, 7.7, bnz + 0.26, 'brass');
  kit.detail(bnx - 0.02, 8.5, bnz, bnx + 2.02, 8.65, bnz + 0.2, 'brass'); // header band

  // Blade sign: an iron arm from the wall, two chains, a brass plate with a pair of iron scales on both faces.
  const sx = cx + 4.5;
  kit.detail(sx - 0.1, 8.4, zf, sx + 0.1, 8.6, zf + 2.8, 'iron');
  kit.detail(sx - 0.1, 7.5, zf + 0.15, sx + 0.1, 8.4, zf + 0.35, 'iron'); // brace
  kit.detail(sx - 0.05, 8.1, zf + 0.8, sx + 0.05, 8.4, zf + 0.95, 'iron'); // chains
  kit.detail(sx - 0.05, 8.1, zf + 2.3, sx + 0.05, 8.4, zf + 2.45, 'iron');
  kit.detail(sx - 0.15, 5.7, zf + 0.7, sx + 0.15, 8.1, zf + 2.6, 'brass');
  kit.detail(sx - 0.22, 5.65, zf + 0.62, sx + 0.22, 5.8, zf + 2.68, 'iron');
  kit.detail(sx - 0.22, 7.95, zf + 0.62, sx + 0.22, 8.1, zf + 2.68, 'iron');
  const zc = zf + 1.65;
  for (const face of [-1, 1]) {
    const fx0 = face < 0 ? sx - 0.22 : sx + 0.15;
    const fx1 = face < 0 ? sx - 0.15 : sx + 0.22;
    kit.detail(fx0, 6.0, zc - 0.5, fx1, 6.15, zc + 0.5, 'iron'); // scale foot
    kit.detail(fx0, 6.15, zc - 0.07, fx1, 7.4, zc + 0.07, 'iron'); // column
    kit.detail(fx0, 7.4, zc - 0.85, fx1, 7.55, zc + 0.85, 'iron'); // beam
    for (const dz of [-0.75, 0.75]) {
      kit.detail(fx0, 6.7, zc + dz - 0.32, fx1, 6.82, zc + dz + 0.32, 'iron'); // pans
      kit.detail(fx0, 6.82, zc + dz - 0.03, fx1, 7.4, zc + dz + 0.03, 'iron');
    }
  }

  // Wall lantern beside the east ground window, on a bracket.
  kit.detail(cx + 5.43, 4.0, zf, cx + 5.57, 4.1, zf + 0.8, 'iron');
  kit.lantern(cx + 5.5, 3.45, zf + 0.7);

  // ------------------------------------------------------------ side and rear walls
  for (const side of ['E', 'W']) {
    const mirror = side === 'E' ? 1 : 1;
    for (const u of [at.z - 4, at.z + 1]) {
      opening(side, u, 2, { w: 2, h: 3, recess: true, trim: 'cobble', sill: 0.5 });
      opening(side, u, 6, { w: 2, h: 3, shutters: 'awning_teal', sill: 0.5 });
    }
    void mirror;
  }
  for (const wu of [cx - 8, cx - 1, cx + 6]) opening('N', wu, 6, { w: 2, h: 3, shutters: 'awning_teal', sill: 0.5 });
  for (const wu of [cx - 7, cx + 5]) opening('N', wu, 2, { w: 2, h: 3, recess: true, trim: 'cobble', sill: 0.5 });
  // A back door for deliveries, 2 wide, under a little stone hood.
  for (let u = cx - 1; u <= cx; u++)
    for (let y = 1; y <= 3; y++) {
      put('N', u, y, 0, 'air');
      put('N', u, y, 1, 'door');
    }
  box('N', cx - 1.4, 3.8, 0, cx + 1.4, 4.1, 0.9, 'cobble');
  box('N', cx - 1.3, 0, 0, cx + 1.3, 0.0, 1.0, 'stone');
  // Stone pilasters between the side windows, so the long walls have relief.
  for (const [side, face] of [['E', 'E'], ['W', 'W']]) {
    for (const u of [at.z - 1.5, at.z + 3.5]) {
      void face;
      box(side, u, 0.7, 0, u + 1, 5, 0.4, 'cobble');
      box(side, u - 0.12, 4.6, 0, u + 1.12, 5, 0.55, 'stone');
    }
  }
  // Downspout on the south-east corner, and a rain barrel.
  kit.detail(x1 + 1.05, 0.6, zf - 0.1, x1 + 1.3, 9.0, zf + 0.15, 'iron');
  kit.detail(x1 + 1.5, 0, zf - 0.35, x1 + 2.5, 0.9, zf + 0.65, 'plank_dark');
  kit.detail(x1 + 1.5, 0.4, zf - 0.38, x1 + 2.5, 0.52, zf + 0.68, 'iron');
  kit.detail(x1 + 1.6, 0.9, zf - 0.25, x1 + 2.4, 0.95, zf + 0.55, 'water');

  // ------------------------------------------------------------ small life: a bench under the board, pots at the door, crates
  kit.detail(bx0 + 1.2, 0, zf + 1.1, bx0 + 4.2, 0.5, zf + 1.6, 'plank');
  for (const bxx of [bx0 + 1.5, bx0 + 3.8]) kit.detail(bxx, 0, zf + 1.15, bxx + 0.25, 0.5, zf + 1.55, 'plank_dark');
  kit.detail(bx0 + 1.3, 0.5, zf + 1.1, bx0 + 2.3, 0.75, zf + 1.6, 'cloth_blue'); // a cushion
  for (const px of [cx - 4.3, cx + 3.2]) {
    kit.detail(px, 0, zf + 0.2, px + 0.9, 0.9, zf + 1.1, 'roof_terra_cap');
    kit.bit(px + 0.45, 0.9, zf + 0.65, 0.9, 0.7, 0.9, 'leaf', 0.6);
    kit.bit(px + 0.25, 1.55, zf + 0.5, 0.28, 0.28, 0.28, 'flower_yellow', 1.2);
    kit.bit(px + 0.65, 1.6, zf + 0.8, 0.28, 0.28, 0.28, 'flower_red', 1.2);
  }
  // A broom leans by the door.
  kit.detail(cx + 2.55, 0, zf + 0.12, cx + 2.67, 3.4, zf + 0.24, 'plank_dark');
  kit.detail(cx + 2.4, 0, zf + 0.06, cx + 2.82, 0.8, zf + 0.3, 'hay');
  // Two crates and a sack by the east wall.
  kit.detail(x1 + 1.3, 0, zf + 1.0, x1 + 2.3, 1.0, zf + 2.0, 'crate');
  kit.detail(x1 + 1.45, 1.0, zf + 1.15, x1 + 2.15, 1.7, zf + 1.85, 'crate_dark');
  kit.detail(x1 + 2.4, 0, zf + 1.1, x1 + 3.0, 0.8, zf + 1.7, 'cloth');

  // ------------------------------------------------------------ anchors
  kit.anchor('door', cx, 0, zf + 4.5);
  kit.anchor('board', (bx0 + bx1) / 2, 3, zf + 0.5);
  kit.count('guildhall');
}
