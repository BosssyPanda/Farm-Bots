// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/weighHouse.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Weigh House of Market Town: a stone-and-blue-plaster hall, 12 blocks wide (x) by 10 deep (z), ridge 12 tall,
// with a small verdigris cupola. The FRONT faces WEST (-x): a big open stone archway into the weighing hall, and the
// roof's ridge beam sticks out of the west gable over the arch. A 2 m balance hangs from the beam's tip: the balance
// itself is NOT built here (it is animated separately). anchor 'balance' sits under the beam; the volume around it is
// kept clear: 5+ blocks of air below, 3+ blocks to the north and to the south, and in front.
// Brass weights are stacked beside the arch. One block is half a metre. y = 0 is the first course above the ground.
// +z is south, +x is east.

export function build(kit, at) {
  const x0 = at.x - 6; // west edge cell
  const x1 = at.x + 5; // east edge cell
  const z0 = at.z - 5; // north edge cell
  const z1 = at.z + 4; // south edge cell
  const zc = at.z; // centre line (a block edge): the arch, the beam and the balance sit on it

  // ------------------------------------------------------------ wall-face helpers (as the farmhouse)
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
  const opening = (side, u, y, { w = 2, h = 2, shutters = true, shutter = 'shutter_blue', sill = 0.4, grille = false } = {}) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) put(side, u + i, y + j, 0, 'window');
    box(side, u + w / 2 - 0.125, y, 0, u + w / 2 + 0.125, y + h, 0.25, 'timber');
    box(side, u, y + h / 2 - 0.125, 0, u + w, y + h / 2 + 0.125, 0.25, 'timber');
    box(side, u - 0.5, y - 0.3, 0, u + w + 0.5, y, sill, 'cobble');
    box(side, u - 0.42, y + h, 0, u + w + 0.42, y + h + 0.3, 0.3, 'cobble');
    if (grille) for (let i = 1; i < w * 2; i++) box(side, u + i * 0.5 - 0.04, y, 0.25, u + i * 0.5 + 0.04, y + h, 0.33, 'iron');
    if (shutters) {
      box(side, u - 0.36, y, 0, u, y + h, 0.3, shutter);
      box(side, u + w, y, 0, u + w + 0.36, y + h, 0.3, shutter);
    }
  };

  // ------------------------------------------------------------ body
  kit.walls(x0, 0, z0, x1, 0, z1, 'cobble'); // plinth course
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'plank_dark'); // hall floor
  kit.walls(x0, 1, z0, x1, 3, z1, 'stone');
  kit.walls(x0, 4, z0, x1, 4, z1, 'cobble'); // string course
  kit.walls(x0, 5, z0, x1, 6, z1, 'plaster_blue');
  kit.walls(x0, 7, z0, x1, 7, z1, 'timber'); // wall plate
  kit.fill(x0 + 1, 7, z0 + 1, x1 - 1, 7, z1 - 1, 'plank'); // ceiling
  // Corner quoins in stone, and corner posts in timber on the blue storey.
  for (const [qx, qz] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) {
    for (let y = 0; y <= 3; y++) if (y % 2 === 0) kit.set(qx, y, qz, 'cobble');
    for (let y = 5; y <= 6; y++) kit.set(qx, y, qz, 'timber');
  }
  // Proud stone skirt along the north, south and east walls.
  box('S', x0 - 0.2, 0, 0, x1 + 1.2, 0.8, 0.25, 'cobble');
  box('N', x0 - 0.2, 0, 0, x1 + 1.2, 0.8, 0.25, 'cobble');
  box('E', z0 - 0.2, 0, 0, z1 + 1.2, 0.8, 0.25, 'cobble');
  // A stone string course that stands proud under the blue storey on every side.
  box('S', x0 - 0.15, 4, 0, x1 + 1.15, 5, 0.2, 'cobble');
  box('N', x0 - 0.15, 4, 0, x1 + 1.15, 5, 0.2, 'cobble');
  box('E', z0 - 0.15, 4, 0, z1 + 1.15, 5, 0.2, 'cobble');
  box('W', z0 - 0.15, 4, 0, z1 + 1.15, 5, 0.2, 'cobble');

  // ------------------------------------------------------------ the big west arch (6 wide, 7 high, stepped round head)
  // Opening cells: z = zc-3 .. zc+2 up to y=3, 4 wide at y=4..5, 2 wide at y=6.
  for (let z = zc - 3; z <= zc + 2; z++) for (let y = 0; y <= 3; y++) put('W', z, y, 0, 'air');
  for (let z = zc - 2; z <= zc + 1; z++) for (let y = 4; y <= 5; y++) put('W', z, y, 0, 'air');
  for (let z = zc - 1; z <= zc; z++) put('W', z, 6, 0, 'air');
  // Voussoirs: cobble blocks standing proud around the opening, with a brass keystone at the crown.
  const vou = (u0, y0, u1, y1) => box('W', u0, y0, 0, u1, y1, 0.3, 'cobble');
  vou(zc - 3.5, 0, zc - 3, 4); // jambs
  vou(zc + 3, 0, zc + 3.5, 4);
  vou(zc - 3.5, 4, zc - 2, 4.5); // shoulders
  vou(zc + 2, 4, zc + 3.5, 4.5);
  vou(zc - 2.5, 4.5, zc - 2, 6);
  vou(zc + 2, 4.5, zc + 2.5, 6);
  vou(zc - 2.0, 6, zc - 1, 6.5);
  vou(zc + 1, 6, zc + 2.0, 6.5);
  vou(zc - 1.5, 6.5, zc + 1.5, 7.0);
  box('W', zc - 0.45, 6.5, 0, zc + 0.45, 7.4, 0.5, 'brass'); // keystone
  // Stone steps in front of the arch: two low treads running the width of the opening.
  kit.detail(x0 - 1.0, 0, zc - 3.5, x0, 0.25, zc + 3.5, 'stone');
  kit.detail(x0 - 1.8, 0, zc - 3.2, x0 - 1.0, 0.1, zc + 3.2, 'cobble');
  // Hall interior: back counter with a ledger desk, a lit lantern from the ceiling, a rug of flagstone.
  kit.fill(x0 + 1, 0, zc - 2, x0 + 5, 0, zc + 1, 'flagstone');
  kit.detail(x1 - 3.5, 0, z0 + 1.2, x1 - 0.2, 1.3, z1 - 0.2, 'plank_dark'); // long counter along the east wall
  kit.detail(x1 - 3.5, 1.3, z0 + 1.0, x1 - 0.1, 1.5, z1 - 0.0, 'plank');
  kit.detail(x1 - 2.8, 1.5, zc - 0.8, x1 - 1.6, 1.62, zc + 0.8, 'paper'); // open ledger
  kit.detail(x1 - 2.2, 1.5, zc - 0.05, x1 - 2.1, 1.7, zc + 0.05, 'ink');
  kit.detail(x0 + 3, 0, zc - 1.2, x0 + 4.2, 1.1, zc + 1.2, 'stone'); // the scale plinth inside
  kit.detail(x0 + 3.2, 1.1, zc - 1.0, x0 + 4.0, 1.2, zc + 1.0, 'brass');
  kit.set(x0 + 3, 6, zc - 1, 'air');
  kit.lantern(x0 + 4, 5.4, zc - 0.4);

  // ------------------------------------------------------------ west pier decoration and brass weights
  // North and south of the arch: a 2-block pier each, with a window slit above.
  opening('W', z0 + 0, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  opening('W', z1 - 1, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  // Slit windows in the stone piers.
  for (const z of [z0 + 1, z1 - 1]) {
    put('W', z, 2, 0, 'window');
    put('W', z, 3, 0, 'window');
    box('W', z + 0.05, 1.9, 0, z + 0.95, 2.0, 0.2, 'cobble');
    box('W', z + 0.45, 2, 0.2, z + 0.55, 4, 0.3, 'iron');
  }
  // Brass weights: a stepped stack of seven (each one a short square-sided drum with a knob on top) beside each pier,
  // plus a low rack of single weights. All kept near the wall, well clear of the hanging point.
  const weight = (cx, cz, y, r, h) => {
    kit.detail(cx - r, y, cz - r, cx + r, y + h, cz + r, 'brass');
    kit.detail(cx - r * 0.45, y + h, cz - r * 0.45, cx + r * 0.45, y + h + 0.16, cz + r * 0.45, 'brass');
    kit.detail(cx - r * 0.28, y + h + 0.16, cz - r * 0.28, cx + r * 0.28, y + h + 0.28, cz + r * 0.28, 'iron'); // ring
  };
  const stack = (cx, cz) => {
    let y = 0;
    const sizes = [0.62, 0.55, 0.48, 0.42, 0.36, 0.3];
    for (const r of sizes) {
      weight(cx, cz, y, r, 0.38);
      y += 0.38 + 0.0;
    }
  };
  stack(x0 - 1.0, zc - 4.15);
  stack(x0 - 1.0, zc + 4.15);
  // Beside each stack, a low plank crate holding a row of small brass weights, rising in size.
  for (const zs of [-1, 1]) {
    const cz0 = zs < 0 ? zc - 5.5 : zc + 4.9;
    kit.detail(x0 - 1.7, 0, cz0, x0 - 0.3, 0.55, cz0 + 0.6, 'plank_dark');
    kit.detail(x0 - 1.6, 0.55, cz0 + 0.05, x0 - 0.4, 0.65, cz0 + 0.55, 'plank');
    for (let i = 0; i < 4; i++) weight(x0 - 1.35 + i * 0.33, cz0 + 0.3, 0.65, 0.11 + i * 0.025, 0.2 + i * 0.06);
  }
  kit.count('brass weights');

  // ------------------------------------------------------------ north, south and east walls
  for (const wx of [x0 + 2, x0 + 8]) {
    opening('S', wx, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
    opening('N', wx, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
    opening('S', wx, 1, { w: 2, h: 2, shutters: false, grille: true });
    opening('N', wx, 1, { w: 2, h: 2, shutters: false, grille: true });
  }
  // Pilasters of cobble between the windows on the long walls.
  for (const side of ['S', 'N']) for (const u of [x0 + 5, x0 + 6]) for (let y = 1; y <= 3; y++) put(side, u, y, 0, 'cobble');
  // Back (east) wall: the clerks' door with a stone step, and two lit windows.
  const ez = zc;
  for (let i = 0; i < 2; i++)
    for (let y = 0; y <= 3; y++) {
      put('E', ez - 1 + i, y, 0, 'air');
      put('E', ez - 1 + i, y, 1, 'door');
    }
  box('E', ez - 1.3, 0, 0, ez - 1, 4.1, 0.3, 'timber');
  box('E', ez + 1, 0, 0, ez + 1.3, 4.1, 0.3, 'timber');
  box('E', ez - 1.3, 3.9, 0, ez + 1.3, 4.3, 0.45, 'timber');
  box('E', ez - 0.9, 0.9, -1, ez + 0.9, 1.0, -0.9, 'iron');
  box('E', ez - 0.9, 2.9, -1, ez + 0.9, 3.0, -0.9, 'iron');
  box('E', ez + 0.35, 1.8, -1, ez + 0.65, 2.1, -0.65, 'iron');
  box('E', ez - 1.0, 0, 0.3, ez + 1.0, 0.25, 1.0, 'stone');
  opening('E', z0 + 1, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  opening('E', z1 - 2, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  opening('E', z0 + 1, 1, { w: 2, h: 2, shutters: false, grille: true });
  opening('E', z1 - 2, 1, { w: 2, h: 2, shutters: false, grille: true });
  // Lantern by the back door.
  kit.detail(x1 + 1, 4.35, zc + 1.4 - 0.1, x1 + 1.7, 4.5, zc + 1.4 + 0.1, 'iron');
  kit.lantern(x1 + 1.55, 3.75, zc + 1.4);
  // A tall brass-bound scale plaque on the east gable: emblem of two pans and a beam.
  put('E', zc - 1, 8, 0, 'plaster_blue');

  // ------------------------------------------------------------ roof: slate gable, ridge east-west
  const H = [8, 8, 9, 10, 10, 11]; // eave .. ridge, by depth from the eave (z0-1 .. z1+1 is 12 cells)
  const roofH = (z) => H[Math.min(z - (z0 - 1), z1 + 1 - z, 5)];
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    const h = roofH(z);
    const eave = z === z0 - 1 || z === z1 + 1;
    for (let x = x0; x <= x1 + 1; x++) {
      kit.set(x, h, z, h === 11 ? 'roof_slate_cap' : 'roof_slate');
      if (!eave) kit.set(x, h - 1, z, 'roof_slate');
    }
  }
  kit.detail(x0, 7.55, z0 - 1, x1 + 2, 8.0, z0 - 0.8, 'timber');
  kit.detail(x0, 7.55, z1 + 1.8, x1 + 2, 8.0, z1 + 2, 'timber');
  kit.detail(x0 - 0.3, 12, zc - 0.75, x1 + 2.1, 12.4, zc + 0.75, 'roof_slate_cap'); // ridge crest
  for (const side of ['E', 'W'])
    for (let z = z0; z <= z1; z++) {
      const top = roofH(z) - 2;
      for (let y = 8; y <= top; y++) put(side, z, y, 0, y === top ? 'timber' : 'plaster_blue');
    }
  for (const gx of [x0 - 0.3, x1 + 2.0])
    for (let z = z0 - 1; z <= z1 + 1; z++) kit.detail(gx, roofH(z) + 0.05, z, gx + 0.3, roofH(z) + 1, z + 1, 'roof_slate_cap');
  // Brass balance emblem on the west gable above the beam's root: a post, a cross-bar and two small pans.
  kit.detail(x0 - 0.1, 9.65, zc - 0.07, x0 - 0.0, 10.3, zc + 0.07, 'brass');
  kit.detail(x0 - 0.1, 10.2, zc - 0.6, x0 - 0.0, 10.3, zc + 0.6, 'brass');
  kit.detail(x0 - 0.1, 9.85, zc - 0.7, x0 - 0.0, 9.95, zc - 0.4, 'brass');
  kit.detail(x0 - 0.1, 9.85, zc + 0.4, x0 - 0.0, 9.95, zc + 0.7, 'brass');
  // East gable attic window and a skylight pair on each long slope.
  put('E', zc - 1, 8, 0, 'window');
  put('E', zc, 8, 0, 'window');
  box('E', zc - 1.2, 7.95, 0, zc + 1.2, 8.15, 0.3, 'timber');
  box('E', zc - 1.2, 9.0, 0, zc + 1.2, 9.3, 0.3, 'timber');
  for (const zs of [z1 - 1, z0 + 1]) {
    for (let i = 0; i < 2; i++) {
      kit.set(x0 + 4 + i, roofH(zs), zs, 'window');
      kit.set(x0 + 4 + i, roofH(zs) - 1, zs, 'window');
    }
    const a = x0 + 4;
    const hh = roofH(zs);
    kit.detail(a - 0.2, hh + 1.0, zs - 0.05, a + 2.2, hh + 1.2, zs + 1.05, 'timber');
    kit.detail(a - 0.2, hh - 0.1, zs - 0.05, a, hh + 1.05, zs + 1.05, 'timber');
    kit.detail(a + 2, hh - 0.1, zs - 0.05, a + 2.2, hh + 1.05, zs + 1.05, 'timber');
  }

  // ------------------------------------------------------------ cupola on the ridge: louvred lantern, verdigris roof
  const cpx = at.x - 1; // west column of a 2x2 cupola (x = at.x-1, at.x), z = zc-1, zc
  for (let y = 12; y <= 15; y++)
    for (let dx = 0; dx < 2; dx++)
      for (let dz = -1; dz <= 0; dz++) kit.set(cpx + dx, y, zc + dz, y === 12 ? 'timber' : y === 15 ? 'timber' : 'plaster_blue');
  for (let dx = 0; dx < 2; dx++) for (let dz = -1; dz <= 0; dz++) for (const y of [13, 14]) if (true) kit.set(cpx + dx, y, zc + dz, 'window');
  // Louvre posts at the corners and a cap beam.
  for (const [dx, dz] of [[-0.18, -1.18], [1.9, -1.18], [-0.18, 0.9], [1.9, 0.9]]) kit.detail(cpx + dx, 12.5, zc + dz, cpx + dx + 0.28, 15.5, zc + dz + 0.28, 'timber');
  kit.detail(cpx - 0.3, 15.45, zc - 1.3, cpx + 2.3, 15.75, zc + 1.3, 'brass'); // brass band
  for (const k of [-0.9, -0.5, 0.5, 0.9]) {
    kit.detail(cpx - 0.04, 13.0, zc + k - 0.05, cpx + 0.04, 15.0, zc + k + 0.05, 'timber'); // mullions on the west face
  }
  // Verdigris pyramid roof, three courses, then a brass ball and a weather vane.
  for (let i = 0; i < 3; i++) {
    const r = 1.3 - i * 0.45;
    kit.detail(cpx + 1 - r, 15.75 + i * 0.5, zc - r, cpx + 1 + r, 16.25 + i * 0.5, zc + r, 'verdigris');
  }
  kit.detail(cpx + 0.85, 17.25, zc - 0.15, cpx + 1.15, 18.4, zc + 0.15, 'iron');
  kit.detail(cpx + 0.7, 17.9, zc - 0.3, cpx + 1.3, 18.2, zc + 0.3, 'brass');
  kit.detail(cpx + 0.2, 18.2, zc - 0.05, cpx + 1.8, 18.45, zc + 0.05, 'iron'); // vane arm
  kit.detail(cpx - 0.2, 18.1, zc - 0.12, cpx + 0.3, 18.55, zc + 0.12, 'iron');
  kit.count('cupola');

  // ------------------------------------------------------------ the west roof beam and the clear volume for the balance
  // The beam starts inside the gable, leaves the wall just under the roof edge, and ends 6 blocks (3 m) outside the arch.
  const bx0 = x0 + 2; // inside the building
  const bx1 = x0 - 6.4; // tip
  const by0 = 8.0; // underside
  const by1 = 9.45; // top
  kit.detail(bx1, by0, zc - 0.45, bx0, by1, zc + 0.45, 'timber'); // the beam
  kit.detail(bx1 - 0.04, by0 - 0.04, zc - 0.5, bx1 + 0.12, by1 + 0.04, zc + 0.5, 'brass'); // brass end cap
  for (const bxp of [x0 - 1.9, x0 - 3.7, x0 - 5.2]) kit.detail(bxp, by0 - 0.04, zc - 0.5, bxp + 0.14, by1 + 0.04, zc + 0.5, 'brass'); // brass bands
  // Two curved knee braces under the beam, close to the wall, built as stairs of timber, one each side at z = zc +- 0.9.
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const bxs = x0 - 0.2 - i * 0.55;
      const bys = 6.75 + i * 0.3;
      kit.detail(bxs - 0.55, bys, zc + sgn * 0.8 - 0.14, bxs, bys + 0.32, zc + sgn * 0.8 + 0.14, 'timber');
    }
  }
  // The pulley: an iron bracket under the beam tip, carrying the ring the balance hangs from.
  const hx = x0 - 5.6; // hanging point x
  kit.detail(hx - 0.2, by0 - 0.25, zc - 0.14, hx + 0.2, by0, zc + 0.14, 'iron');
  kit.detail(hx - 0.06, by0 - 0.55, zc - 0.06, hx + 0.06, by0 - 0.25, zc + 0.06, 'iron');
  kit.detail(hx - 0.22, by0 - 0.8, zc - 0.05, hx + 0.22, by0 - 0.55, zc + 0.05, 'brass'); // ring (flat)
  kit.anchor('balance', hx, by0 - 0.8, zc);
  kit.count('balance anchor');
  // Nothing is built inside: x in [hx-3.5, hx+3.5], z in [zc-3.5, zc+3.5], y from 0.5 up to by0 - 0.8 stays empty
  // (the weights and steps stand at the wall, x >= x0 - 2.2, outside that volume).

  // Lanterns on iron brackets flanking the arch.
  for (const zs of [-1, 1]) {
    const lz = zc + zs * 3.7;
    kit.detail(x0 - 0.7, 4.35, lz - 0.08, x0, 4.5, lz + 0.08, 'iron');
    kit.lantern(x0 - 0.6, 3.75, lz);
  }

  // ------------------------------------------------------------ small life
  // Pot of herbs and a sack of coins by the back door; a barrel beside the south pier.
  kit.detail(x1 + 1.2, 0, z0 - 0.0 + 0.8, x1 + 2.0, 0.5, z0 + 1.5, 'roof_terra_cap');
  kit.bit(x1 + 1.6, 0.5, z0 + 1.15, 0.6, 0.4, 0.6, 'leaf', 0.6);
  kit.bit(x1 + 1.5, 0.9, z0 + 1.1, 0.22, 0.22, 0.22, 'flower_yellow', 1.2);
  // A bench for those waiting to be weighed, against the south wall (beside the south pier).
  kit.detail(x0 + 3.0, 0, z1 + 1.1, x0 + 5.6, 0.2, z1 + 1.9, 'plank_dark');
  kit.detail(x0 + 3.1, 0.2, z1 + 1.15, x0 + 3.3, 0.9, z1 + 1.8, 'plank_dark');
  kit.detail(x0 + 5.3, 0.2, z1 + 1.15, x0 + 5.5, 0.9, z1 + 1.8, 'plank_dark');
  kit.detail(x0 + 3.0, 0.9, z1 + 1.1, x0 + 5.6, 1.1, z1 + 1.9, 'plank');
  kit.anchor('door', x0 - 3.0, 0, zc);
  kit.count('weighHouse');
}
