// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/inn.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// "The Sorted Sack" inn of Market Town: a stone ground floor under a timber-framed upper floor jettied one block
// out on every side. 16 blocks wide (x) by 12 deep (z), ridge 13 tall. The FRONT faces EAST (+x): a deep porch
// with a timber-framed bay window floor above it (a cross gable), a porch lantern, and a sack-shaped hanging
// sign on an iron arm. A big stone chimney stands on the west half of the ridge. Slate roof.
// One block is half a metre. y = 0 is the first course above the ground; +z is south, +x is east.

export function build(kit, at) {
  const x0 = at.x - 8; // upper floor, west edge cell
  const x1 = at.x + 7; // upper floor, east edge cell
  const z0 = at.z - 6; // upper floor, north edge cell
  const z1 = at.z + 5; // upper floor, south edge cell
  // The ground floor is one block inside the upper floor on every side (that is the jetty).
  const gx0 = x0 + 1;
  const gx1 = x1 - 1;
  const gz0 = z0 + 1;
  const gz1 = z1 - 1;

  // ------------------------------------------------------------ wall-face helpers for any rectangle
  const face = (X0, X1, Z0, Z1) => {
    const cell = (side, u, y, k) => {
      if (side === 'S') return [u, y, Z1 - k];
      if (side === 'N') return [u, y, Z0 + k];
      if (side === 'E') return [X1 - k, y, u];
      return [X0 + k, y, u];
    };
    const put = (side, u, y, k, name) => {
      const [x, yy, z] = cell(side, u, y, k);
      kit.set(x, yy, z, name);
    };
    const box = (side, u0, y0, w0, u1, y1, w1, color) => {
      if (side === 'S') kit.detail(u0, y0, Z1 + 1 + w0, u1, y1, Z1 + 1 + w1, color);
      else if (side === 'N') kit.detail(u0, y0, Z0 - w1, u1, y1, Z0 - w0, color);
      else if (side === 'E') kit.detail(X1 + 1 + w0, y0, u0, X1 + 1 + w1, y1, u1, color);
      else kit.detail(X0 - w1, y0, u0, X0 - w0, y1, u1, color);
    };
    return { put, box };
  };
  const G = face(gx0, gx1, gz0, gz1); // ground floor
  const U = face(x0, x1, z0, z1); // upper floor

  // A window w x h: lit glass, mullions, head and sill, optional shutters.
  const opening = (F, side, u, y, { w = 2, h = 2, shutters = true, shutter = 'shutter_green', sill = 0.4, frame = 'timber', headFrame = frame } = {}) => {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) F.put(side, u + i, y + j, 0, 'window');
    F.box(side, u + w / 2 - 0.125, y, 0, u + w / 2 + 0.125, y + h, 0.25, frame);
    F.box(side, u, y + h / 2 - 0.125, 0, u + w, y + h / 2 + 0.125, 0.25, frame);
    F.box(side, u - 0.5, y - 0.3, 0, u + w + 0.5, y, sill, frame);
    F.box(side, u - 0.42, y + h, 0, u + w + 0.42, y + h + 0.3, 0.3, headFrame);
    if (shutters) {
      F.box(side, u - 0.36, y, 0, u, y + h, 0.3, shutter);
      F.box(side, u + w, y, 0, u + w + 0.36, y + h, 0.3, shutter);
    }
  };

  // ------------------------------------------------------------ ground floor: stone
  kit.walls(gx0, 0, gz0, gx1, 0, gz1, 'cobble'); // plinth
  kit.fill(gx0 + 1, 0, gz0 + 1, gx1 - 1, 0, gz1 - 1, 'plank_dark');
  kit.walls(gx0, 1, gz0, gx1, 3, gz1, 'stone');
  // Corner quoins: every other block of the corner columns is the lighter cobble.
  for (const [qx, qz] of [[gx0, gz0], [gx0, gz1], [gx1, gz0], [gx1, gz1]])
    for (let y = 0; y <= 3; y++) if (y % 2 === 0) kit.set(qx, y, qz, 'cobble');
  // Stone bands, and a proud plinth skirt.
  for (const side of ['S', 'N']) G.box(side, gx0 - 0.2, 0, 0, gx1 + 1.2, 0.8, 0.25, 'cobble');
  G.box('W', gz0 - 0.2, 0, 0, gz1 + 1.2, 0.8, 0.25, 'cobble');

  // ------------------------------------------------------------ the jetty beam course and the upper floor
  kit.walls(x0, 4, z0, x1, 4, z1, 'timber'); // jetty beam, one block out
  kit.fill(x0 + 1, 4, z0 + 1, x1 - 1, 4, z1 - 1, 'plank_dark');
  // Joist ends under the overhang: short timber stubs every other block on the four sides.
  for (let x = x0 + 1; x <= x1 - 1; x += 2) {
    kit.detail(x + 0.2, 3.35, z0 - 0.0, x + 0.8, 4.0, z0 + 0.0 + 0.0, 'timber');
    kit.detail(x + 0.25, 3.45, z0 - 0.05, x + 0.75, 4.0, z0 + 0.3, 'timber');
    kit.detail(x + 0.25, 3.45, z1 + 0.7, x + 0.75, 4.0, z1 + 1.05, 'timber');
  }
  for (let z = z0 + 1; z <= z1 - 1; z += 2) kit.detail(x0 - 0.05, 3.45, z + 0.25, x0 + 0.3, 4.0, z + 0.75, 'timber');
  // Upper walls: plaster panels between timber posts; plate on top.
  kit.walls(x0, 5, z0, x1, 7, z1, 'plaster');
  kit.walls(x0, 8, z0, x1, 8, z1, 'timber'); // wall plate
  kit.fill(x0 + 1, 8, z0 + 1, x1 - 1, 8, z1 - 1, 'plank'); // attic floor
  // Frame: posts along every side, a mid rail at y = 6 on the long sides, and X-braces between posts.
  const postsX = [x0, x0 + 4, x0 + 8, x0 + 11, x1]; // posts along the long N and S walls
  const postsZ = [z0, z0 + 3, z0 + 8, z1]; // along the E and W walls
  for (const side of ['S', 'N']) {
    for (const u of postsX) for (let y = 5; y <= 7; y++) U.put(side, u, y, 0, 'timber');
    for (let u = x0; u <= x1; u++) U.put(side, u, 6, 0, 'timber'); // mid rail (windows overwrite it)
  }
  for (const side of ['E', 'W']) {
    for (const u of postsZ) for (let y = 5; y <= 7; y++) U.put(side, u, y, 0, 'timber');
    for (let u = z0; u <= z1; u++) U.put(side, u, 6, 0, 'timber');
  }
  // diagonal braces: a 3-block staircase of timber in the corner panels.
  const brace = (side, u0, dir) => {
    for (let i = 0; i < 3; i++) U.put(side, u0 + dir * (i + 1), 5 + i, 0, 'timber');
  };
  for (const side of ['S', 'N']) {
    brace(side, x0, 1);
    brace(side, x1, -1);
  }
  for (const side of ['E', 'W']) {
    brace(side, z0, 1);
    brace(side, z1, -1);
  }

  // ------------------------------------------------------------ roof: slate gable, ridge east-west
  const H = [9, 9, 10, 10, 11, 11, 12]; // eave .. ridge, by depth from the eave
  const roofH = (z) => H[Math.min(z - (z0 - 1), z1 + 1 - z, 6)];
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    const h = roofH(z);
    const eave = z === z0 - 1 || z === z1 + 1;
    const ridge = h === 12;
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      kit.set(x, h, z, ridge ? 'roof_slate_cap' : 'roof_slate');
      if (!eave) kit.set(x, h - 1, z, 'roof_slate');
    }
  }
  // Eave fascia boards and ridge crest.
  kit.detail(x0 - 1, 8.55, z0 - 1, x1 + 2, 9, z0 - 0.8, 'timber');
  kit.detail(x0 - 1, 8.55, z1 + 1.8, x1 + 2, 9, z1 + 2, 'timber');
  kit.detail(x0 - 1.1, 13, z0 + 5.25, x1 + 2.1, 13.4, z0 + 6.75, 'roof_slate_cap');
  // Gable ends (west main gable; the east gable is covered by the bay): plaster, timber head, lit attic window.
  for (const side of ['E', 'W']) {
    for (let z = z0; z <= z1; z++) {
      const top = roofH(z) - 2;
      for (let y = 9; y <= top; y++) U.put(side, z, y, 0, y === top ? 'timber' : 'plaster');
    }
  }
  // Roof edging along the east and west rakes.
  for (const gx of [x0 - 1.3, x1 + 2.0])
    for (let z = z0 - 1; z <= z1 + 1; z++) kit.detail(gx, roofH(z) + 0.05, z, gx + 0.3, roofH(z) + 1, z + 1, 'roof_slate_cap');

  // ------------------------------------------------------------ skylights: lit attic panes set into the slopes, with timber frames and slate hoods
  for (const a of [x0 + 2, x0 + 10]) {
    for (const [zs, side] of [[z1 - 1, 'S'], [z0 + 1, 'N']]) {
      for (let i = 0; i < 2; i++) {
        kit.set(a + i, roofH(zs), zs, 'window');
        kit.set(a + i, roofH(zs) - 1, zs, 'window');
      }
      const zf0 = side === 'S' ? zs - 0.05 : zs - 0.05;
      kit.detail(a - 0.2, roofH(zs) + 1.0, zf0, a + 2.2, roofH(zs) + 1.2, zf0 + 1.1, 'timber'); // head beam
      kit.detail(a - 0.2, roofH(zs) - 0.1, zf0, a, roofH(zs) + 1.05, zf0 + 1.1, 'timber'); // jambs
      kit.detail(a + 2, roofH(zs) - 0.1, zf0, a + 2.2, roofH(zs) + 1.05, zf0 + 1.1, 'timber');
      kit.detail(a + 0.9, roofH(zs) - 0.05, zf0, a + 1.1, roofH(zs) + 1.05, zf0 + 1.1, 'timber');
    }
  }

  // ------------------------------------------------------------ chimney: a stone stack on the ridge, west half
  const chx = x0 + 3; // west column of the stack (block)
  const chz = z0 + 5; // north row of the stack
  for (let y = 9; y <= 15; y++) for (let dx = 0; dx < 2; dx++) for (let dz = 0; dz < 3; dz++) kit.set(chx + dx, y, chz + dz, y >= 13 ? 'brick' : 'stone');
  kit.detail(chx - 0.3, 12.9, chz - 0.3, chx + 2.3, 13.3, chz + 3.3, 'cobble'); // flashing collar
  kit.detail(chx - 0.25, 16, chz - 0.25, chx + 2.25, 16.55, chz + 3.25, 'brick'); // crown course
  kit.detail(chx - 0.05, 16.5, chz - 0.05, chx + 2.05, 16.8, chz + 3.05, 'stone');
  for (const pz of [0.45, 1.5, 2.55]) {
    kit.detail(chx + 0.55, 16.8, chz + pz - 0.28, chx + 1.45, 17.45, chz + pz + 0.28, 'roof_terra_cap'); // chimney pots
    kit.detail(chx + 0.65, 17.44, chz + pz - 0.18, chx + 1.35, 17.5, chz + pz + 0.18, 'ink');
  }
  kit.anchor('chimney', chx + 1, 17.7, chz + 1.5);
  kit.count('chimney');

  // ------------------------------------------------------------ east front: ground floor
  // Ground east wall plane x = gx1 (6). z cells: -5 quoin | -4,-3 window | -2 wall | -1,0 door | 1 wall | 2,3 window | 4 quoin
  const zc = at.z;
  opening(G, 'E', zc - 4, 1, { w: 2, h: 2, shutter: 'shutter_green' });
  opening(G, 'E', zc + 2, 1, { w: 2, h: 2, shutter: 'shutter_green' });
  // The door: 2 wide, 4 high, set back a block, with a studded pattern, handle, and a stone arch of cobble above.
  for (let i = 0; i < 2; i++)
    for (let y = 0; y <= 3; y++) {
      G.put('E', zc - 1 + i, y, 0, 'air');
      G.put('E', zc - 1 + i, y, 1, 'door');
    }
  G.box('E', zc - 1.3, 0, 0, zc - 1, 4.1, 0.3, 'timber');
  G.box('E', zc + 1, 0, 0, zc + 1.3, 4.1, 0.3, 'timber');
  G.box('E', zc - 1.3, 3.9, 0, zc + 1.3, 4.3, 0.45, 'timber');
  G.box('E', zc - 0.9, 0.5, -1, zc - 0.8, 3.5, -0.9, 'iron'); // door strap hinges and studs
  G.box('E', zc + 0.8, 0.5, -1, zc + 0.9, 3.5, -0.9, 'iron');
  G.box('E', zc - 0.9, 2.9, -1, zc + 0.9, 3.0, -0.9, 'iron');
  G.box('E', zc - 0.9, 0.9, -1, zc + 0.9, 1.0, -0.9, 'iron');
  G.box('E', zc + 0.35, 1.8, -1, zc + 0.65, 2.1, -0.65, 'iron'); // ring handle
  G.box('E', zc - 0.5, 0, 0, zc + 0.5, 0.2, 0.2, 'cobble');
  // Flower boxes under the ground windows.
  for (const wz of [zc - 4, zc + 2]) {
    G.box('E', wz - 0.3, 0.4, 0, wz + 2.3, 1.0, 0.55, 'plank_dark');
    for (let i = 0; i < 5; i++) {
      const fz = wz + 0.15 + i * 0.42;
      kit.bit(gx1 + 1.4, 1.0, fz, 0.3, 0.3, 0.3, 'leaf', 0.6);
      kit.bit(gx1 + 1.4, 1.25, fz, 0.14, 0.35, 0.14, 'stem', 0.8);
      kit.bit(gx1 + 1.4, 1.55, fz, 0.3, 0.26, 0.3, ['flower_red', 'flower_yellow', 'flower_pink', 'flower_cream', 'flower_red'][(i + wz) & 3], 1.2);
    }
  }

  // ------------------------------------------------------------ east front: porch and the bay floor above it
  // Porch deck: plank, x = gx1+1 .. gx1+3, z = zc-3 .. zc+2. Bay floor above at y = 4, bay walls y = 5..7.
  const px0 = gx1 + 1;
  const px1 = gx1 + 3; // 7..9
  const bz0 = zc - 3;
  const bz1 = zc + 2;
  kit.fill(px0, 0, bz0, px1, 0, bz1, 'plank');
  kit.fill(px1 + 1, 0, zc - 2, px1 + 1, 0, zc + 1, 'stone'); // step 1
  kit.fill(px1 + 2, -1, zc - 1, px1 + 2, -1, zc, 'stone'); // step 2 (ground level slab)
  // Bay floor and its walls (a timber-framed projecting upper room, two blocks deep).
  for (let x = x1 + 1; x <= x1 + 2; x++) for (let z = bz0; z <= bz1; z++) kit.set(x, 4, z, x === x1 + 2 || z === bz0 || z === bz1 ? 'timber' : 'plank_dark');
  const BF = face(x0, x1 + 2, z0, z1); // bay's east face is x = x1 + 2 = 9
  for (let z = bz0; z <= bz1; z++)
    for (let y = 5; y <= 7; y++) {
      kit.set(x1 + 2, y, z, 'plaster');
    }
  for (const x of [x1 + 1, x1 + 2])
    for (let y = 5; y <= 7; y++) {
      kit.set(x, y, bz0, 'plaster');
      kit.set(x, y, bz1, 'plaster');
    }
  for (const z of [bz0, bz1]) for (let y = 5; y <= 7; y++) kit.set(x1 + 2, y, z, 'timber'); // corner posts
  for (let z = bz0; z <= bz1; z++) kit.set(x1 + 2, 8, z, 'timber'); // bay plate
  for (const x of [x1 + 1, x1 + 2]) {
    kit.set(x, 8, bz0, 'timber');
    kit.set(x, 8, bz1, 'timber');
  }
  // The bay window: one wide lit band, 4 blocks wide, 2 high, with mullions.
  for (let i = 0; i < 4; i++) for (let y = 5; y <= 6; y++) kit.set(x1 + 2, y, bz0 + 1 + i, 'window');
  for (let i = 0; i <= 4; i += 2) BF.box('E', bz0 + 1 + i - 0.125, 5, 0, bz0 + 1 + i + 0.125, 7, 0.25, 'timber');
  BF.box('E', bz0 + 1, 5.9, 0, bz0 + 5, 6.1, 0.25, 'timber');
  BF.box('E', bz0 + 0.5, 4.7, 0, bz0 + 5.5, 5.0, 0.55, 'timber'); // sill
  BF.box('E', bz0 + 0.5, 7.0, 0, bz0 + 5.5, 7.3, 0.3, 'timber');
  // Bay flower box.
  BF.box('E', bz0 + 0.9, 4.95, 0.2, bz0 + 5.1, 5.55, 0.75, 'plank_dark');
  for (let i = 0; i < 9; i++) {
    const fz = bz0 + 1.0 + i * 0.4;
    kit.bit(x1 + 3.5 + 0.1, 5.55, fz, 0.28, 0.28, 0.28, 'leaf', 0.6);
    kit.bit(x1 + 3.6, 5.8, fz, 0.28, 0.28, 0.28, ['flower_yellow', 'flower_red', 'flower_cream', 'flower_pink'][i & 3], 1.2);
  }
  // Bay roof: a pent roof of slate, two blocks deep, with a half-block eave lip and a drip board.
  for (let x = x1 + 1; x <= x1 + 2; x++) for (let z = bz0; z <= bz1; z++) kit.set(x, 8, z, z === bz0 || z === bz1 || x === x1 + 2 ? 'roof_slate_cap' : 'roof_slate');
  kit.detail(x1 + 3, 7.55, bz0 - 0.1, x1 + 3.5, 8.45, bz1 + 1.1, 'roof_slate');
  kit.detail(x1 + 3.45, 7.35, bz0 - 0.1, x1 + 3.6, 7.6, bz1 + 1.1, 'timber');
  kit.detail(x1 + 1, 8.55, bz0 - 0.1, x1 + 3.5, 8.75, bz0 + 0.1, 'roof_slate_cap');
  kit.detail(x1 + 1, 8.55, bz1 + 0.9, x1 + 3.5, 8.75, bz1 + 1.1, 'roof_slate_cap');
  // Gable window above the bay: a lit attic window and a carved pendant post under the roof edge.
  U.put('E', zc - 1, 9, 0, 'window');
  U.put('E', zc, 9, 0, 'window');
  U.box('E', zc - 1.2, 8.9, 0, zc + 1.2, 9.1, 0.3, 'timber');
  U.box('E', zc - 1.2, 10.0, 0, zc + 1.2, 10.3, 0.3, 'timber');
  // Porch support: two thick posts under the bay corners with knee braces, and a rail.
  for (const z of [bz0 + 0.5, bz1 + 0.5]) {
    kit.detail(x1 + 2.1, 0, z - 0.3, x1 + 2.7, 4.0, z + 0.3, 'timber');
    kit.detail(x1 + 2.7, 0, z - 0.4, x1 + 2.8, 0.2, z + 0.4, 'cobble');
    kit.detail(x1 + 2.1, 3.5, z - 0.5, x1 + 2.8, 3.8, z + 0.5, 'timber');
  }
  // Porch lantern: hangs from a bracket on the north post; a second one lights the door at the other post.
  kit.detail(x1 + 1.1, 3.75, bz0 + 0.35, x1 + 2.1, 3.95, bz0 + 0.65, 'iron');
  kit.lantern(x1 + 1.45, 3.15, bz0 + 0.5);
  kit.anchor('lantern', x1 + 1.45, 3.15, bz0 + 0.5);
  kit.detail(x1 + 1.1, 3.75, bz1 + 0.35, x1 + 2.1, 3.95, bz1 + 0.65, 'iron');
  kit.lantern(x1 + 1.45, 3.15, bz1 + 0.5);
  // A bench under the south window and a boot scraper at the step.
  kit.detail(x1 + 1.1, 0.6, bz1 - 1.8 - 0.05, x1 + 1.9, 0.85, bz1 - 0.1, 'plank'); // seat flush on the porch
  kit.detail(x1 + 1.15, 0, bz1 - 1.75, x1 + 1.3, 0.6, bz1 - 1.6, 'plank_dark');
  kit.detail(x1 + 1.15, 0, bz1 - 0.3, x1 + 1.3, 0.6, bz1 - 0.15, 'plank_dark');
  kit.detail(x1 + 3.5, 0.0, bz0 + 0.1, x1 + 3.9, 0.45, bz0 + 0.5, 'iron');
  kit.anchor('door', x1 + 7, 0, zc);

  // ------------------------------------------------------------ east front: the upper floor beside the bay
  // The main east wall plane x = x1 shows on both sides of the bay: z0..bz0-1 and bz1+1..z1.
  opening(U, 'E', z0 + 1, 5, { w: 2, h: 2, shutter: 'shutter_blue', headFrame: 'timber' });
  opening(U, 'E', z1 - 2, 5, { w: 2, h: 2, shutter: 'shutter_blue' });

  // ------------------------------------------------------------ hanging sack sign on an iron arm, south end of the east front
  const sz = z1 - 0.0; // the arm leaves the south corner post
  const sax = x1 + 1; // wall face
  const sx = x1 + 1 + 3.4;
  kit.detail(sax, 7.35, sz - 0.1, sx + 0.2, 7.6, sz + 0.15, 'iron'); // arm
  kit.detail(sx - 0.1, 7.3, sz - 1.0, sx + 0.35, 7.55, sz + 1.0, 'iron'); // crossbar
  kit.detail(sax + 0.2, 6.3, sz - 0.08, sax + 0.5, 7.4, sz + 0.12, 'iron'); // bracket post
  kit.detail(sax + 0.2, 6.2, sz - 0.08, sax + 2.2, 6.45, sz + 0.12, 'iron');
  kit.detail(sax + 1.0, 6.4, sz - 0.07, sax + 2.1, 7.4, sz + 0.07, 'iron'); // diagonal strut approximation
  // A dark board hangs from the arm by two chains; a plump tied sack stands out of it on both faces.
  const cx = sx + 0.15;
  const cz = sz + 0.02;
  kit.detail(cx - 0.12, 4.3, cz - 0.9, cx + 0.12, 6.2, cz + 0.9, 'plank_dark'); // board
  kit.detail(cx - 0.17, 4.25, cz - 0.95, cx + 0.17, 4.4, cz + 0.95, 'timber'); // frame bottom
  kit.detail(cx - 0.17, 6.1, cz - 0.95, cx + 0.17, 6.25, cz + 0.95, 'timber'); // frame top
  kit.detail(cx - 0.17, 4.25, cz - 0.95, cx + 0.17, 6.25, cz - 0.8, 'timber');
  kit.detail(cx - 0.17, 4.25, cz + 0.8, cx + 0.17, 6.25, cz + 0.95, 'timber');
  for (const sgn of [-1, 1]) {
    const f = (a0, b0) => (sgn > 0 ? [cx + a0, cx + b0] : [cx - b0, cx - a0]);
    let [u0, u1] = f(0.1, 0.5);
    kit.detail(u0, 4.45, cz - 0.55, u1, 5.25, cz + 0.55, 'cloth'); // belly
    [u0, u1] = f(0.1, 0.42);
    kit.detail(u0, 5.25, cz - 0.4, u1, 5.65, cz + 0.4, 'cloth'); // shoulders
    [u0, u1] = f(0.1, 0.32);
    kit.detail(u0, 5.65, cz - 0.22, u1, 5.9, cz + 0.22, 'cloth'); // neck
    [u0, u1] = f(0.1, 0.36);
    kit.detail(u0, 5.55, cz - 0.27, u1, 5.65, cz + 0.27, 'rope'); // tie
    [u0, u1] = f(0.1, 0.36);
    kit.detail(u0, 5.9, cz - 0.3, u1, 6.05, cz + 0.3, 'cloth'); // neck flare
    [u0, u1] = f(0.1, 0.52);
    kit.detail(u0, 4.7, cz - 0.57, u1, 4.8, cz + 0.57, 'cream'); // seam band
  }
  kit.detail(cx - 0.05, 6.25, cz - 0.9, cx + 0.05, 7.35, cz - 0.8, 'iron'); // chains
  kit.detail(cx - 0.05, 6.25, cz + 0.8, cx + 0.05, 7.35, cz + 0.9, 'iron');
  kit.anchor('sign', cx, 5.2, cz);
  kit.count('sign');

  // ------------------------------------------------------------ north, south, west walls
  // Ground floor south and north: windows with shutters; south ones carry flower boxes.
  for (const wx of [gx0 + 1, gx0 + 5, gx0 + 9]) {
    opening(G, 'S', wx, 1, { w: 2, h: 2, shutter: 'shutter_green' });
    G.box('S', wx - 0.3, 0.4, 0, wx + 2.3, 1.0, 0.55, 'plank_dark');
    for (let i = 0; i < 5; i++) {
      const fx = wx + 0.15 + i * 0.42;
      kit.bit(fx, 1.0, gz1 + 1.4, 0.3, 0.3, 0.3, 'leaf', 0.6);
      kit.bit(fx, 1.25, gz1 + 1.4, 0.14, 0.35, 0.14, 'stem', 0.8);
      kit.bit(fx, 1.55, gz1 + 1.4, 0.3, 0.26, 0.3, ['flower_pink', 'flower_yellow', 'flower_red', 'flower_cream', 'flower_pink'][i], 1.2);
    }
  }
  for (const wx of [gx0 + 2, gx0 + 8]) opening(G, 'N', wx, 1, { w: 2, h: 2, shutter: 'shutter_green' });
  // A small kitchen door in the north wall.
  for (let y = 0; y <= 3; y++) {
    G.put('N', gx0 + 5, y, 0, 'air');
    G.put('N', gx0 + 5, y, 1, 'door');
  }
  G.box('N', gx0 + 4.7, 0, 0, gx0 + 5, 4.1, 0.3, 'timber');
  G.box('N', gx0 + 6, 0, 0, gx0 + 6.3, 4.1, 0.3, 'timber');
  G.box('N', gx0 + 4.7, 3.9, 0, gx0 + 6.3, 4.2, 0.4, 'timber');
  // West wall ground: two windows.
  opening(G, 'W', gz0 + 1, 1, { w: 2, h: 2, shutter: 'shutter_green' });
  opening(G, 'W', gz1 - 2, 1, { w: 2, h: 2, shutter: 'shutter_green' });
  // Upper floor windows: south (4), north (4), west (2). Between the posts at x0+4 / x0+8 / x0+11.
  for (const wx of [x0 + 1, x0 + 5, x0 + 9, x0 + 12]) {
    opening(U, 'S', wx, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
    opening(U, 'N', wx, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  }
  opening(U, 'W', z0 + 1, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  opening(U, 'W', z1 - 2, 5, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  // West gable attic window.
  for (const z of [at.z - 1, at.z]) {
    U.put('W', z, 9, 0, 'window');
  }

  // ------------------------------------------------------------ yard details (no tables: another helper builds them)
  const barrel = (bxm, bzm, h) => {
    kit.detail(bxm - 0.5, 0, bzm - 0.5, bxm + 0.5, h, bzm + 0.5, 'plank_dark');
    kit.detail(bxm - 0.55, 0.25, bzm - 0.55, bxm + 0.55, 0.4, bzm + 0.55, 'iron');
    kit.detail(bxm - 0.55, h - 0.4, bzm - 0.55, bxm + 0.55, h - 0.25, bzm + 0.55, 'iron');
    kit.detail(bxm - 0.4, h, bzm - 0.4, bxm + 0.4, h + 0.1, bzm + 0.4, 'plank');
  };
  barrel(gx1 + 1.6, gz0 + 0.6, 1.5);
  barrel(gx1 + 1.6, gz0 + 1.7, 1.5);
  // Notice board on a post by the south end of the porch.
  kit.detail(px1 + 1.2, 0, gz1 - 1.6, px1 + 1.5, 2.6, gz1 - 1.3, 'timber');
  kit.detail(px1 + 0.9, 1.5, gz1 - 2.0, px1 + 1.75, 2.7, gz1 - 0.9, 'plank');
  kit.detail(px1 + 1.75, 1.7, gz1 - 1.85, px1 + 1.8, 2.4, gz1 - 1.35, 'paper');
  kit.detail(px1 + 1.75, 1.75, gz1 - 1.25, px1 + 1.8, 2.3, gz1 - 1.0, 'paper');
  // A lantern on the south-west corner of the ground floor.
  kit.detail(gx0 - 0.9, 3.4, gz1 + 1.0, gx0 - 0.1, 3.55, gz1 + 1.2, 'iron');
  kit.lantern(gx0 - 0.7, 2.8, gz1 + 1.1);
  // Woodpile against the north wall, west end.
  for (let i = 0; i < 4; i++)
    for (let y = 0; y < (i % 2 === 0 ? 3 : 2); y++) {
      kit.set(gx0 + 8 + i, y, gz0 - 1, 'log');
      kit.set(gx0 + 8 + i, y, gz0 - 2, (y + i) % 2 === 0 ? 'log_end' : 'log');
    }
  kit.count('inn');
}
