// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/farmhouse.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The farmhouse of Home Farm: a two-storey timber-framed house, 12 blocks wide (x) by 10 deep (z).
// The SOUTH wall faces the camera (three windows a floor, flower boxes); the front door is in the middle of the EAST wall
// under a covered porch that looks out on the crop field. A woodshed leans on the west wall.
// One block is half a metre. y = 0 is the first course above the ground.

export function build(kit, at) {
  const x0 = at.x - 6; // west edge cell
  const x1 = at.x + 5; // east edge cell
  const z0 = at.z - 5; // north edge cell
  const z1 = at.z + 4; // south edge cell

  // ------------------------------------------------------------ wall-face helpers
  // u runs along a wall, k counts cells inward from the wall plane, w is distance outward from the wall's outer face.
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
  const alongLo = (side) => (side === 'S' || side === 'N' ? x0 : z0);
  const alongHi = (side) => (side === 'S' || side === 'N' ? x1 + 1 : z1 + 1);

  // A 2x2 window: lit glass set back one block, a pair of mullions, green shutters, timber head and sill.
  const opening = (side, u, y, { recess = false, shutters = true, sill = 0.4 } = {}) => {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        if (recess) {
          put(side, u + i, y + j, 0, 'air');
          put(side, u + i, y + j, 1, 'window');
        } else put(side, u + i, y + j, 0, 'window');
      }
    const wf = recess ? -1 : 0; // outward position of the glass
    box(side, u + 0.875, y, wf, u + 1.125, y + 2, wf + 0.25, 'timber');
    box(side, u, y + 0.875, wf, u + 2, y + 1.125, wf + 0.25, 'timber');
    box(side, u - 0.5, y - 0.3, 0, u + 2.5, y, sill, 'timber');
    box(side, u - 0.42, y + 2, 0, u + 2.42, y + 2.3, 0.3, 'timber');
    if (shutters) {
      box(side, u - 0.36, y, 0, u, y + 2, 0.3, 'shutter_green');
      box(side, u + 2, y, 0, u + 2.36, y + 2, 0.3, 'shutter_green');
    }
  };

  // ------------------------------------------------------------ body: foundation, walls, frame
  kit.walls(x0, 0, z0, x1, 0, z1, 'cobble');
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'plank_dark');
  kit.walls(x0, 1, z0, x1, 9, z1, 'plaster');
  kit.walls(x0, 5, z0, x1, 5, z1, 'timber'); // beam between the storeys
  kit.fill(x0 + 1, 5, z0 + 1, x1 - 1, 5, z1 - 1, 'plank'); // upstairs floor
  kit.walls(x0, 10, z0, x1, 10, z1, 'timber'); // wall plate under the eaves

  const postsAlongX = [x0, x0 + 4, x0 + 7, x1];
  const postsAlongZ = [z0, z0 + 3, z0 + 6, z1];
  for (const side of ['S', 'N', 'E', 'W']) {
    const posts = side === 'S' || side === 'N' ? postsAlongX : postsAlongZ;
    for (const u of posts) {
      for (let y = 1; y <= 9; y++) put(side, u, y, 0, 'timber');
    }
    box(side, alongLo(side) - 0.25, 5, 0, alongHi(side) + 0.25, 6, 0.25, 'timber'); // beam stands proud
    if (side !== 'E') box(side, alongLo(side) - 0.25, 0, 0, alongHi(side) + 0.25, 0.8, 0.3, 'cobble'); // stone plinth
  }

  // South wall: three windows a floor; flower boxes under the ground-floor ones.
  const boxFlowers = ['flower_red', 'flower_yellow', 'flower_pink', 'flower_red', 'flower_yellow'];
  for (const wx of [x0 + 2, x0 + 5, x0 + 8]) {
    opening('S', wx, 2, { sill: 0.4 });
    opening('S', wx, 7);
    box('S', wx - 0.3, 1.05, 0, wx + 2.3, 1.7, 0.6, 'plank_dark');
    kit.count('flower boxes');
    for (let i = 0; i < 5; i++) {
      const fx = wx + 0.15 + i * 0.42;
      kit.bit(fx, 1.7, z1 + 1.45, 0.3, 0.3, 0.3, 'leaf', 0.6);
      kit.bit(fx, 1.95, z1 + 1.45, 0.14, 0.4, 0.14, 'stem', 0.8);
      kit.bit(fx, 2.3, z1 + 1.45, 0.3, 0.26, 0.3, boxFlowers[(i + (wx - x0)) % 5], 1.2);
    }
  }

  // East wall: two upstairs windows, and the front door (2 wide, 4 high, set back a block).
  opening('E', z0 + 1, 7);
  opening('E', z0 + 7, 7);
  for (let i = 0; i < 2; i++)
    for (let y = 1; y <= 4; y++) {
      put('E', z0 + 4 + i, y, 0, 'air');
      put('E', z0 + 4 + i, y, 1, 'door');
    }
  box('E', z0 + 5.15, 2.3, -1, z0 + 5.5, 2.6, -0.7, 'iron'); // door handle

  // North and west walls: a few upstairs windows so the house is lived in from every side.
  for (const wx of [x0 + 2, x0 + 8]) {
    opening('N', wx, 2);
    opening('N', wx, 7);
  }
  opening('W', z0 + 4, 7);

  // ------------------------------------------------------------ roof: a gable, ridge east-west, one block of overhang
  const roofH = (z) => 11 + Math.min(z - (z0 - 1), z1 + 1 - z, 5); // eave 11 .. ridge 16
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    const h = roofH(z);
    const eave = z === z0 - 1 || z === z1 + 1;
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      kit.set(x, h, z, h === 16 ? 'roof_terra_cap' : 'roof_terra');
      if (!eave) kit.set(x, h - 1, z, 'roof_terra');
    }
  }
  // Gable ends: plaster triangle, rafter edging, an A-brace, and a lit attic window.
  for (const side of ['E', 'W']) {
    for (let z = z0; z <= z1; z++) {
      const top = roofH(z) - 2;
      for (let y = 11; y <= top; y++) put(side, z, y, 0, y === top ? 'timber' : 'plaster');
    }
    for (let i = 0; i < 3; i++) {
      put(side, z0 + 2 + i, 11 + i, 0, 'timber');
      put(side, z1 - 2 - i, 11 + i, 0, 'timber');
    }
    opening(side, z0 + 4, 11, { shutters: false, sill: 0.3 });
  }
  // Ridge crest: a half-block cap along the ridge, split around the chimney.
  const cx = x0 + 3; // chimney centre (block edge)
  const cz = z0 + 5;
  kit.detail(x0 - 1.1, 17, z0 + 4.25, x0 + 2, 17.4, z0 + 5.75, 'roof_terra_cap');
  kit.detail(x0 + 4, 17, z0 + 4.25, x1 + 2.1, 17.4, z0 + 5.75, 'roof_terra_cap');

  // ------------------------------------------------------------ chimney: brick 2x2 at the west end, wider top course, a pot
  for (let y = 11; y <= 18; y++)
    for (let dx = -1; dx <= 0; dx++) for (let dz = -1; dz <= 0; dz++) kit.set(cx + dx, y, cz + dz, 'brick');
  kit.detail(cx - 1.35, 19, cz - 1.35, cx + 1.35, 20, cz + 1.35, 'brick');
  kit.detail(cx - 0.5, 20, cz - 0.5, cx + 0.5, 20.6, cz + 0.5, 'roof_terra_cap');
  kit.detail(cx - 0.6, 20.6, cz - 0.6, cx + 0.6, 21, cz + 0.6, 'roof_terra_cap');
  kit.detail(cx - 0.3, 20.98, cz - 0.3, cx + 0.3, 21.05, cz + 0.3, 'ink');
  kit.anchor('chimney', cx, 21.2, cz);
  kit.count('chimney');

  // ------------------------------------------------------------ dormer on the south slope
  for (let x = x0 + 3; x <= x0 + 8; x++) kit.set(x, 11, z1 + 1, 'air'); // the dormer breaks the eave line
  for (let y = 11; y <= 12; y++) {
    kit.set(x0 + 4, y, z1, 'timber');
    kit.set(x0 + 7, y, z1, 'timber');
  }
  opening('S', x0 + 5, 11, { recess: false, shutters: false, sill: 0.4 });
  const dormerH = [13, 14, 15, 15, 14, 13];
  for (let z = z0 + 7; z <= z1 + 1; z++)
    for (let i = 0; i < 6; i++) {
      const h = dormerH[i];
      const ridge = h === 15;
      kit.set(x0 + 3 + i, h, z, ridge ? 'roof_terra_cap' : 'roof_terra');
      if (z !== z1 + 1) kit.set(x0 + 3 + i, h - 1, z, 'roof_terra');
    }
  kit.count('dormer');

  // ------------------------------------------------------------ porch along the east side, with its own lean-to roof
  kit.fill(x1 + 1, 0, z0, x1 + 3, 0, z1, 'plank');
  for (const z of postsAlongZ) for (let y = 1; y <= 4; y++) kit.set(x1 + 3, y, z, 'timber');
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    kit.set(x1 + 1, 6, z, 'roof_terra');
    kit.set(x1 + 2, 6, z, 'roof_terra');
    kit.set(x1 + 3, 5, z, 'roof_terra');
    if (z >= z0 && z <= z1) {
      kit.set(x1 + 1, 5, z, 'plank_dark');
      kit.set(x1 + 2, 5, z, 'plank_dark');
    }
  }
  // Railing between the posts, open at the steps.
  const rail = (za, zb) => {
    kit.detail(x1 + 3.375, 2.7, za, x1 + 3.625, 2.95, zb, 'plank_dark');
    kit.detail(x1 + 3.375, 1.4, za, x1 + 3.625, 1.65, zb, 'plank_dark');
    const n = Math.round(zb - za);
    for (let i = 1; i < n * 2; i++) {
      if (i % 2 === 1) kit.detail(x1 + 3.375, 1.65, za + i * 0.5 - 0.125, x1 + 3.625, 2.7, za + i * 0.5 + 0.125, 'plank_dark');
    }
  };
  rail(z0 + 1, z0 + 3);
  rail(z0 + 7, z0 + 9);
  const endRail = (z) => {
    kit.detail(x1 + 1, 2.7, z - 0.125, x1 + 3, 2.95, z + 0.125, 'plank_dark');
    kit.detail(x1 + 1, 1.4, z - 0.125, x1 + 3, 1.65, z + 0.125, 'plank_dark');
    kit.detail(x1 + 1.9, 1.65, z - 0.125, x1 + 2.15, 2.7, z + 0.125, 'plank_dark');
  };
  endRail(z0 + 0.5);
  endRail(z1 + 0.5);
  // Two stone steps down to the yard.
  kit.fill(x1 + 4, 0, z0 + 4, x1 + 4, 0, z0 + 5, 'stone');
  kit.detail(x1 + 5, 0, z0 + 3.9, x1 + 6, 0.5, z0 + 6.1, 'stone');
  // Porch lanterns hang from brackets on the two posts beside the door.
  for (const z of [z0 + 3.5, z0 + 6.5]) {
    kit.detail(x1 + 2.5, 4.1, z - 0.125, x1 + 3.05, 4.35, z + 0.125, 'iron');
    kit.lantern(x1 + 2.5, 3.5, z);
  }
  // A bench on the porch, and a ginger cat asleep on it.
  kit.detail(x1 + 1.05, 1.9, z0 + 7.1, x1 + 1.9, 2.15, z0 + 8.9, 'plank');
  kit.detail(x1 + 1.1, 1, z0 + 7.2, x1 + 1.8, 1.9, z0 + 7.45, 'plank_dark');
  kit.detail(x1 + 1.1, 1, z0 + 8.55, x1 + 1.8, 1.9, z0 + 8.8, 'plank_dark');
  kit.detail(x1 + 1.25, 2.15, z0 + 7.4, x1 + 1.75, 2.55, z0 + 8.1, 'pumpkin');
  kit.detail(x1 + 1.3, 2.15, z0 + 8.05, x1 + 1.72, 2.6, z0 + 8.45, 'pumpkin');
  kit.detail(x1 + 1.3, 2.6, z0 + 8.1, x1 + 1.45, 2.75, z0 + 8.25, 'pumpkin');
  kit.detail(x1 + 1.57, 2.6, z0 + 8.1, x1 + 1.72, 2.75, z0 + 8.25, 'pumpkin');
  // A pot of flowers beside the door.
  kit.detail(x1 + 1.3, 1, z0 + 1.3, x1 + 1.9, 1.6, z0 + 1.9, 'roof_terra_cap');
  kit.bit(x1 + 1.6, 1.6, z0 + 1.6, 0.6, 0.4, 0.6, 'leaf', 0.6);
  kit.bit(x1 + 1.45, 2, z0 + 1.5, 0.25, 0.25, 0.25, 'flower_yellow', 1.2);
  kit.bit(x1 + 1.75, 2.05, z0 + 1.7, 0.25, 0.25, 0.25, 'flower_pink', 1.2);
  kit.anchor('farmDoor', x1 + 8, 0, z0 + 5);
  kit.count('porch');

  // ------------------------------------------------------------ woodshed leaning on the west wall (3 deep, 6 long, open front)
  for (const z of [z0 + 2, z0 + 7])
    for (let y = 0; y <= 4; y++) {
      kit.set(x0 - 3, y, z, 'timber');
      kit.set(x0 - 2, y, z, 'plank_dark'); // closed ends, open to the west
      kit.set(x0 - 1, y, z, 'plank_dark');
    }
  for (let z = z0 + 1; z <= z0 + 8; z++) {
    kit.set(x0 - 1, 6, z, 'roof_terra');
    kit.set(x0 - 2, 6, z, 'roof_terra');
    kit.set(x0 - 3, 5, z, 'roof_terra');
    if (z >= z0 + 2 && z <= z0 + 7) {
      kit.set(x0 - 1, 5, z, 'plank_dark');
      kit.set(x0 - 2, 5, z, 'plank_dark');
    }
  }
  const stackHeights = [3, 4, 4, 3]; // firewood, z0+3 .. z0+6
  for (let i = 0; i < 4; i++)
    for (let y = 0; y < stackHeights[i]; y++) {
      kit.set(x0 - 1, y, z0 + 3 + i, 'log');
      kit.set(x0 - 2, y, z0 + 3 + i, (y + i) % 2 === 0 ? 'log_end' : 'log');
    }
  // Chopping block with an axe standing in it.
  kit.set(x0 - 6, 0, z0 + 4, 'log_end');
  kit.detail(x0 - 5.6, 1, z0 + 4.4, x0 - 5.35, 2.1, z0 + 4.65, 'plank_dark');
  kit.detail(x0 - 5.9, 1.65, z0 + 4.35, x0 - 5.35, 2.15, z0 + 4.7, 'iron');
  kit.count('woodshed');

  // ------------------------------------------------------------ small things
  // A lantern on a bracket by the south wall, east of the last window.
  kit.detail(x0 + 10.55, 3.85, z1 + 1, x0 + 10.8, 4.1, z1 + 1.8, 'iron');
  kit.lantern(x0 + 10.68, 3.2, z1 + 1.65);
  // Weather vane at the east end of the ridge.
  kit.detail(x1 + 0.4, 17.4, z0 + 4.875, x1 + 0.65, 19.1, z0 + 5.125, 'iron');
  kit.detail(x1 + 0.4, 18.0, z0 + 4.25, x1 + 0.65, 18.25, z0 + 5.75, 'iron');
  kit.detail(x1 - 0.7, 18.45, z0 + 4.875, x1 + 1.5, 18.7, z0 + 5.125, 'iron');
  kit.detail(x1 + 1.5, 18.3, z0 + 4.75, x1 + 1.85, 18.85, z0 + 5.25, 'iron');
  kit.detail(x1 - 0.95, 18.3, z0 + 4.875, x1 - 0.7, 19.2, z0 + 5.125, 'iron');
  kit.detail(x1 + 0.3, 19.1, z0 + 4.8, x1 + 0.75, 19.55, z0 + 5.2, 'hat');
  kit.count('farmhouse');
}
