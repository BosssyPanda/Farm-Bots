// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/bakery.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Bakery of Market Town: a one-storey shop with an attic, 12 blocks wide (x) by 10 deep (z), 11 blocks tall.
// The SHOP FRONT faces EAST (+x): a wide display window, the door, a plum-and-cream striped awning, a tiered
// bread display and flour sacks. A hanging loaf sign swings from an iron arm over the awning. The brick oven
// bulges out of the WEST gable with a tall chimney (smoke anchor on top). Slate roof, ridge east-west.
// One block is half a metre. y = 0 is the first course above the ground; +z is south, +x is east.

export function build(kit, at) {
  const x0 = at.x - 6; // west edge cell
  const x1 = at.x + 5; // east edge cell
  const z0 = at.z - 5; // north edge cell
  const z1 = at.z + 4; // south edge cell
  const ZC = at.z; // centre line, used for the door and sign

  // ------------------------------------------------------------ wall-face helpers (same as the farmhouse)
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

  // A window w x h blocks: lit glass, centre mullion, a transom, timber head and sill, optional shutters.
  const opening = (side, u, y, { w = 2, h = 2, recess = false, shutters = true, sill = 0.4, shutter = 'shutter_green' } = {}) => {
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        if (recess) {
          put(side, u + i, y + j, 0, 'air');
          put(side, u + i, y + j, 1, 'window');
        } else put(side, u + i, y + j, 0, 'window');
      }
    const wf = recess ? -1 : 0;
    box(side, u + w / 2 - 0.125, y, wf, u + w / 2 + 0.125, y + h, wf + 0.25, 'timber');
    box(side, u, y + (h >= 3 ? h - 1 : h / 2) - 0.125, wf, u + w, y + (h >= 3 ? h - 1 : h / 2) + 0.125, wf + 0.25, 'timber');
    box(side, u - 0.5, y - 0.3, 0, u + w + 0.5, y, sill, 'timber');
    box(side, u - 0.42, y + h, 0, u + w + 0.42, y + h + 0.3, 0.3, 'timber');
    if (shutters) {
      box(side, u - 0.36, y, 0, u, y + h, 0.3, shutter);
      box(side, u + w, y, 0, u + w + 0.36, y + h, 0.3, shutter);
    }
  };

  // ------------------------------------------------------------ body
  kit.walls(x0, 0, z0, x1, 0, z1, 'cobble'); // stone plinth course
  kit.fill(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'plank_dark');
  kit.walls(x0, 1, z0, x1, 4, z1, 'plaster_ochre');
  kit.walls(x0, 5, z0, x1, 5, z1, 'timber'); // wall plate under the eaves
  kit.fill(x0 + 1, 5, z0 + 1, x1 - 1, 5, z1 - 1, 'plank'); // attic floor

  // Timber frame: corner posts, intermediate posts, and a half-height rail.
  const postsAlongX = [x0, x0 + 4, x0 + 8, x1];
  const postsAlongZ = [z0, z0 + 4, z0 + 5, z1];
  for (const side of ['S', 'N', 'E', 'W']) {
    const posts = side === 'S' || side === 'N' ? postsAlongX : postsAlongZ;
    for (const u of posts) for (let y = 1; y <= 4; y++) put(side, u, y, 0, 'timber');
  }
  // Stone plinth stands proud on the three walls without the oven or the shop front steps.
  for (const side of ['S', 'N']) box(side, x0 - 0.25, 0, 0, x1 + 1.25, 0.75, 0.3, 'cobble');
  kit.detail(x1 + 1, 0, z0 - 0.25, x1 + 1.3, 0.75, z1 + 1.25, 'cobble');

  // ------------------------------------------------------------ east shop front
  // z (relative to z0): 0 post | 1..4 display window | 5 post | 6..7 door | 8 wall | 9 post.
  // The big window is 4 wide, 3 high, set back one block, with a broad sill.
  for (let i = 0; i < 4; i++)
    for (let y = 1; y <= 3; y++) {
      put('E', z0 + 1 + i, y, 0, 'air');
      put('E', z0 + 1 + i, y, 1, 'window');
    }
  box('E', z0 + 1, 1, -1, z0 + 5, 1.2, -0.7, 'timber');
  box('E', z0 + 2.875, 1, -1, z0 + 3.125, 4, -0.7, 'timber'); // mullions
  box('E', z0 + 1.9, 1, -1, z0 + 2.1, 4, -0.75, 'timber');
  box('E', z0 + 3.9, 1, -1, z0 + 4.1, 4, -0.75, 'timber');
  box('E', z0 + 1, 2.9, -1, z0 + 5, 3.15, -0.7, 'timber'); // transom
  box('E', z0 + 0.6, 3.9, 0, z0 + 5.4, 4.2, 0.35, 'timber'); // head beam
  // Door: 2 wide, 4 high, set back a block; panel pattern, iron handle, a worn stone doorstep.
  const dz = z0 + 6;
  for (let i = 0; i < 2; i++)
    for (let y = 0; y <= 3; y++) {
      put('E', dz + i, y, 0, 'air');
      put('E', dz + i, y, 1, 'door');
    }
  box('E', dz - 0.3, 3.9, 0, dz + 2.3, 4.2, 0.35, 'timber'); // lintel
  box('E', dz - 0.25, 0, 0, dz, 4, 0.2, 'timber'); // door frame jambs
  box('E', dz + 2, 0, 0, dz + 2.25, 4, 0.2, 'timber');
  box('E', dz + 1.55, 1.7, -1, dz + 1.9, 2.0, -0.7, 'iron'); // handle
  box('E', dz + 0.05, 2.9, -1, dz + 1.95, 3.0, -0.95, 'iron'); // strap hinges
  box('E', dz + 0.05, 0.9, -1, dz + 1.95, 1.0, -0.95, 'iron');
  box('E', dz - 0.2, 0, 0.2, dz + 2.2, 0.25, 1.1, 'stone'); // doorstep
  // Small lit window on the wall block beside the door, a side pane for the baker's hatch.
  put('E', z0 + 8, 2, 0, 'window');
  put('E', z0 + 8, 3, 0, 'window');
  box('E', z0 + 8 - 0.1, 2, 0, z0 + 8 + 1.1, 2.1, 0.25, 'timber');
  box('E', z0 + 8 - 0.1, 3.9, 0, z0 + 8 + 1.1, 4.1, 0.25, 'timber');

  // ------------------------------------------------------------ plum awning with cream stripes
  // Five stepped slats, each a little lower than the last, one stripe per half block along z.
  const aw0 = x1 + 1; // wall face
  const slatW = 0.6;
  const stripes = [];
  for (let j = 0; j < 22; j++) stripes.push(j % 3 === 2 ? 'cream' : 'awning_plum');
  for (let s = 0; s < 3; s++) {
    const xa = aw0 + s * slatW;
    const top = 5.0 - s * 0.24;
    for (let j = 0; j < 22; j++) {
      const za = z0 - 0.5 + j * 0.5;
      kit.detail(xa, top - 0.2, za, xa + slatW + 0.02, top, za + 0.5, stripes[j]);
    }
  }
  // Scalloped valance on the front edge: stripes alternate length.
  const xv = aw0 + 3 * slatW;
  for (let j = 0; j < 22; j++) {
    const za = z0 - 0.5 + j * 0.5;
    const drop = j % 2 === 0 ? 0.55 : 0.33;
    kit.detail(xv, 4.32 - drop, za, xv + 0.2, 4.32, za + 0.5, stripes[j]);
  }
  // Two slim posts hold the front corners; a timber rail runs under the valance.
  for (const z of [z0 - 0.35, z1 + 1.15]) {
    kit.detail(xv - 0.05, 0, z, xv + 0.2, 3.7, z + 0.25, 'timber');
  }
  // Iron brackets from the wall under the awning.
  for (const z of [z0 + 0.5, z0 + 5.5, z1 + 0.5]) kit.detail(aw0, 4.3, z - 0.1, aw0 + 1.8, 4.45, z + 0.1, 'iron');
  kit.count('awning');

  // ------------------------------------------------------------ bread display shelf under the awning
  const bx = aw0 + 0.05; // starts at the wall
  const bz0 = z0 + 1;
  const bz1 = z0 + 5;
  // Counter: plank top on a plank_dark base with two shelves below.
  kit.detail(bx, 0, bz0 - 0.1, bx + 1.5, 0.3, bz1 + 0.1, 'plank_dark'); // base
  kit.detail(bx, 1.0, bz0 - 0.1, bx + 1.5, 1.3, bz1 + 0.1, 'plank'); // top
  kit.detail(bx + 0.05, 0.3, bz0, bx + 1.45, 1.0, bz0 + 0.18, 'plank_dark'); // legs / panels
  kit.detail(bx + 0.05, 0.3, bz1 - 0.18, bx + 1.45, 1.0, bz1, 'plank_dark');
  kit.detail(bx + 0.05, 0.3, bz0 + 1.9, bx + 1.45, 1.0, bz0 + 2.1, 'plank_dark');
  kit.detail(bx + 0.05, 0.55, bz0 + 0.18, bx + 1.45, 0.7, bz1 - 0.18, 'plank'); // shelf below
  // A tier at the back, against the glass: shelf at 1.8, so loaves sit on two levels.
  kit.detail(bx, 1.3, bz0 - 0.1, bx + 0.25, 2.0, bz1 + 0.1, 'plank_dark');
  kit.detail(bx, 1.75, bz0 - 0.1, bx + 0.9, 2.0, bz1 + 0.1, 'plank');
  // Loaves, round and long, in the three bread tones.
  const loaf = (x, y, z, lx, ly, lz) => kit.detail(x, y, z, x + lx, y + ly, z + lz, 'bread');
  for (let i = 0; i < 4; i++) {
    const z = bz0 + 0.2 + i * 1.0;
    loaf(bx + 0.35, 2.0, z, 0.5, 0.32, 0.6); // upper tier, long loaves
    kit.detail(bx + 0.4, 2.3, z + 0.1, bx + 0.8, 2.4, z + 0.5, 'cream'); // flour dusting
    loaf(bx + 0.95, 1.3, z, 0.42, 0.34, 0.42); // lower tier, round loaves
    loaf(bx + 0.3, 1.3, z + 0.05, 0.5, 0.3, 0.55);
  }
  // A wicker basket of rolls at the south end, a pie on the north end.
  kit.detail(bx + 0.9, 1.3, bz1 - 0.95, bx + 1.4, 1.65, bz1 - 0.35, 'plank_dark');
  for (let i = 0; i < 3; i++) kit.detail(bx + 0.95 + (i % 2) * 0.22, 1.65, bz1 - 0.9 + i * 0.18, bx + 1.18 + (i % 2) * 0.22, 1.9, bz1 - 0.68 + i * 0.18, 'bread');
  kit.detail(bx + 1.0, 1.3, bz0 + 0.1, bx + 1.45, 1.45, bz0 + 0.6, 'cheese');
  // Price-chalk board leaning on the counter: green board, white scribbles.
  kit.detail(bx + 1.5, 0, bz1 + 0.1, bx + 1.85, 1.6, bz1 + 0.9, 'chalk_green');
  kit.detail(bx + 1.5, 1.6, bz1 + 0.05, bx + 1.9, 1.75, bz1 + 0.95, 'plank_dark');
  kit.detail(bx + 1.86, 0.9, bz1 + 0.2, bx + 1.92, 1.0, bz1 + 0.8, 'white');
  kit.detail(bx + 1.86, 1.15, bz1 + 0.2, bx + 1.92, 1.25, bz1 + 0.6, 'white');
  kit.detail(bx + 1.86, 1.4, bz1 + 0.2, bx + 1.92, 1.5, bz1 + 0.7, 'white');
  kit.count('bread shelf');

  // ------------------------------------------------------------ flour sacks by the door
  const sack = (x, z, h, lean = 0) => {
    kit.detail(x, 0, z, x + 0.9, h, z + 0.8, 'cloth');
    kit.detail(x + 0.12, h, z + 0.1, x + 0.78, h + 0.25, z + 0.7, 'cloth'); // shoulders
    kit.detail(x + 0.22, h + 0.25, z + 0.2, x + 0.68, h + 0.42, z + 0.6, 'cloth'); // tied top
    kit.detail(x + 0.18, h - 0.2, z - 0.02, x + 0.72, h - 0.1, z + 0.82, 'rope'); // tie band
    kit.detail(x + 0.3 + lean, h - 0.45, z - 0.04, x + 0.62 + lean, h - 0.3, z + 0.14, 'white'); // spilled flour
  };
  sack(aw0 + 0.1, z1 - 0.5 - 0.05, 0.85);
  sack(aw0 + 0.15, z1 + 0.35 - 0.05, 0.75);
  kit.detail(aw0 + 0.15, 0, z1 - 1.5, aw0 + 1.05, 1.5, z1 - 0.7, 'cloth'); // tall sack stood against the wall
  kit.detail(aw0 + 0.27, 1.5, z1 - 1.4, aw0 + 0.93, 1.72, z1 - 0.8, 'cloth');
  kit.detail(aw0 + 0.3, 1.72, z1 - 1.3, aw0 + 0.9, 1.88, z1 - 0.9, 'cloth');
  kit.detail(aw0 + 0.2, 1.1, z1 - 1.52, aw0 + 1.0, 1.2, z1 - 0.68, 'rope');
  kit.detail(aw0 + 0.4, 0.7, z1 - 1.52, aw0 + 0.8, 0.85, z1 - 1.46, 'white');
  // Flour sack on its side, spilling a little flour onto the flags.
  kit.detail(aw0 + 1.2, 0, z1 - 0.2, aw0 + 2.1, 0.55, z1 + 0.5, 'cloth');
  kit.detail(aw0 + 1.8, 0, z1 - 0.1, aw0 + 2.7, 0.06, z1 + 0.4, 'white');
  kit.count('flour sacks');

  // ------------------------------------------------------------ north and south walls
  opening('S', x0 + 2, 1, { w: 2, h: 2, shutter: 'shutter_blue' });
  opening('S', x0 + 6, 1, { w: 2, h: 2, shutter: 'shutter_blue' });
  for (const wx of [x0 + 2, x0 + 6]) {
    box('S', wx - 0.3, 0.05, 0, wx + 2.3, 0.75, 0.55, 'plank_dark');
    for (let i = 0; i < 5; i++) {
      const fx = wx + 0.15 + i * 0.42;
      kit.bit(fx, 0.75, z1 + 1.4, 0.3, 0.3, 0.3, 'leaf', 0.6);
      kit.bit(fx, 1.0, z1 + 1.4, 0.14, 0.35, 0.14, 'stem', 0.8);
      kit.bit(fx, 1.3, z1 + 1.4, 0.3, 0.26, 0.3, ['flower_cream', 'flower_yellow', 'flower_pink', 'flower_red', 'flower_cream'][i], 1.2);
    }
  }
  opening('N', x0 + 2, 1, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });
  opening('N', x0 + 7, 1, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue' });

  // ------------------------------------------------------------ west gable: oven bay and chimney
  // The oven bay is brick, 2 deep, 4 wide, against the west wall; a stepped shoulder narrows into the chimney.
  const ox0 = x0 - 2;
  const ozA = z0 + 3;
  const ozB = z0 + 6; // z0+3 .. z0+6 : 4 wide
  for (let y = 0; y <= 3; y++) for (let x = ox0; x < x0; x++) for (let z = ozA; z <= ozB; z++) kit.set(x, y, z, 'brick');
  for (let x = ox0; x < x0; x++) for (let z = ozA; z <= ozB; z++) kit.set(x, 4, z, z === ozA || z === ozB ? 'brick' : 'brick'); // shoulder course
  // stone cap ledge over the oven, and a second one under the crown
  kit.detail(ox0 - 0.2, 3.85, ozA - 0.2, x0, 4.15, ozB + 1.2, 'stone');
  // Stoke hole: a recessed arch in the west face, lit like embers; iron frame around it.
  for (let z = ozA + 1; z <= ozB - 1; z++) {
    kit.set(ox0, 1, z, 'air');
    kit.set(ox0 + 1, 1, z, 'window'); // glowing embers inside
  }
  kit.set(ox0, 2, ozA + 1, 'air');
  kit.set(ox0, 2, ozB - 1, 'air');
  kit.set(ox0 + 1, 2, ozA + 1, 'iron');
  kit.set(ox0 + 1, 2, ozB - 1, 'iron');
  kit.detail(ox0 - 0.15, 0.95, ozA + 0.85, ox0 + 0.1, 2.15, ozA + 1.1, 'iron');
  kit.detail(ox0 - 0.15, 0.95, ozB - 0.1, ox0 + 0.1, 2.15, ozB + 0.15, 'iron');
  kit.detail(ox0 - 0.15, 2.0, ozA + 0.85, ox0 + 0.1, 2.25, ozB + 0.15, 'iron');
  // Ash pit door below, a baker's peel leaning at the north end, firewood stacked at the south end.
  kit.detail(ox0 - 0.1, 0, ozA + 1.4, ox0 + 0.05, 0.9, ozB - 0.4, 'iron');
  kit.detail(ox0 - 0.45, 0, ozA - 0.45, ox0 - 0.2, 3.1, ozA - 0.2, 'plank'); // peel handle
  kit.detail(ox0 - 0.6, 3.1, ozA - 0.62, ox0 - 0.15, 3.75, ozA - 0.12, 'plank'); // peel blade
  for (let i = 0; i < 4; i++)
    for (let y = 0; y < (i % 2 === 0 ? 3 : 2); y++) {
      kit.set(ox0, y, ozB + 2 + i, 'log');
      kit.set(ox0 + 1, y, ozB + 2 + i, (y + i) % 2 === 0 ? 'log_end' : 'log');
    }
  // The chimney: 2x2 brick rises from the oven shoulder past the roof, with banded courses and a stepped crown.
  const cx = x0 - 1; // chimney east column (block edge x = cx), 2 wide: x0-2 .. x0-1
  const cz = z0 + 5; // z0+4 .. z0+5
  for (let y = 5; y <= 14; y++)
    for (let dx = -1; dx <= 0; dx++) for (let dz = -1; dz <= 0; dz++) kit.set(cx + dx, y, cz + dz, 'brick');
  kit.detail(cx - 1.35, 7.0, cz - 1.35, cx + 0.35, 7.35, cz + 0.35, 'stone'); // band
  kit.detail(cx - 1.4, 11.0, cz - 1.4, cx + 0.4, 11.4, cz + 0.4, 'stone'); // collar over the roof
  kit.detail(cx - 1.35, 15, cz - 1.35, cx + 0.35, 15.6, cz + 0.35, 'brick'); // crown course
  kit.detail(cx - 1.2, 15.6, cz - 1.2, cx + 0.2, 16.0, cz + 0.2, 'stone');
  kit.detail(cx - 0.8, 15.99, cz - 0.8, cx - 0.2, 16.06, cz - 0.2, 'ink'); // flue hole
  kit.anchor('chimney', cx - 0.5, 16.2, cz - 0.5);
  kit.count('chimney');

  // ------------------------------------------------------------ roof: slate gable, ridge east-west, one block of overhang
  // Eave at y = 6, climbing one block per block of depth to the flat 4-wide crown at y = 10, split by a cap row.
  const roofH = (z) => 6 + Math.min(z - (z0 - 1), z1 + 1 - z, 4);
  for (let z = z0 - 1; z <= z1 + 1; z++) {
    const h = roofH(z);
    const eave = z === z0 - 1 || z === z1 + 1;
    const ridge = z === z0 + 4 || z === z0 + 5;
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      kit.set(x, h, z, ridge ? 'roof_slate_cap' : 'roof_slate');
      if (!eave) kit.set(x, h - 1, z, 'roof_slate');
    }
  }
  // Dormer on the south slope: lit 2x2 window in a small slate-roofed box, shutters blue.
  for (const dx of [-3, 0]) for (const y of [7, 8]) kit.set(at.x + dx, y, z1, 'plaster_ochre');
  for (let i = 0; i < 2; i++) for (let y = 7; y <= 8; y++) kit.set(at.x - 2 + i, y, z1, 'window');
  for (const dx of [-2, -1]) kit.set(at.x + dx, 9, z1, 'plaster_ochre');
  for (const dx of [-3, 0]) for (let z = z1; z >= z1 - 2; z--) kit.set(at.x + dx, 9, z, 'roof_slate');
  for (const dx of [-2, -1]) for (let z = z1; z >= z1 - 3; z--) kit.set(at.x + dx, 10, z, 'roof_slate_cap');
  for (const dx of [-3, 0]) kit.set(at.x + dx, 8, z1 - 1, 'plaster_ochre');
  kit.detail(at.x - 2.45, 6.65, z1 + 1, at.x + 0.45, 7.0, z1 + 1.3, 'timber'); // sill
  kit.detail(at.x - 2.1, 7, z1 + 1, at.x - 1.9, 9, z1 + 1.12, 'timber'); // mullion
  kit.detail(at.x - 3.1, 8.95, z1 + 1.0, at.x - 1.9, 9.3, z1 + 1.3, 'timber'); // dormer rafter ends
  kit.detail(at.x - 0.1, 8.95, z1 + 1.0, at.x + 1.1, 9.3, z1 + 1.3, 'timber');
  kit.detail(at.x - 2.1, 9.0, z1 + 1.0, at.x - 0.9, 9.9, z1 + 1.12, 'timber'); // gable brace
  kit.detail(at.x - 3.2, 7, z1 + 1, at.x - 2.1, 9, z1 + 1.12, 'shutter_blue');
  kit.detail(at.x - 1, 7, z1 + 1, at.x + 0.2, 9, z1 + 1.12, 'shutter_blue');
  // Fascia boards along the eaves.
  kit.detail(x0 - 1, 5.55, z0 - 1, x1 + 2, 6.0, z0 - 0.8, 'timber');
  kit.detail(x0 - 1, 5.55, z1 + 1.8, x1 + 2, 6.0, z1 + 2, 'timber');
  // Gable ends: plaster triangle topped with a rafter beam, an A-brace, and a lit attic window.
  for (const side of ['E', 'W']) {
    for (let z = z0; z <= z1; z++) {
      const top = roofH(z) - 2;
      for (let y = 6; y <= top; y++) put(side, z, y, 0, y === top ? 'timber' : 'plaster_ochre');
    }
    for (let i = 0; i < 3; i++) {
      put(side, z0 + 2 + i, 6 + i, 0, 'timber');
      put(side, z1 - 2 - i, 6 + i, 0, 'timber');
    }
  }
  opening('E', ZC - 1, 6, { w: 2, h: 2, shutters: true, shutter: 'shutter_blue', sill: 0.35 });
  opening('W', ZC - 1, 6, { w: 2, h: 2, shutters: false });
  // Barge boards along the gable rakes, and the ridge crest.
  for (const gx of [x0 - 1.3, x1 + 2.0])
    for (let z = z0 - 1; z <= z1 + 1; z++) kit.detail(gx, roofH(z) + 0.05, z, gx + 0.3, roofH(z) + 1, z + 1, 'roof_slate_cap');
  kit.detail(x0 - 1.1, 11, z0 + 4.2, x1 + 2.1, 11.45, z0 + 5.8, 'roof_slate_cap');
  // Iron finials at the ridge ends.
  kit.detail(x1 + 1.5, 11.4, z0 + 4.8, x1 + 1.85, 12.3, z0 + 5.2, 'iron');
  kit.detail(x1 + 1.35, 12.3, z0 + 4.65, x1 + 2.0, 12.65, z0 + 5.35, 'iron');
  kit.detail(x0 - 0.85, 11.4, z0 + 4.8, x0 - 0.5, 12.3, z0 + 5.2, 'iron');

  // ------------------------------------------------------------ hanging loaf sign
  // An iron arm from the east gable, over the awning, ending in a crossbar; the loaf hangs on two chains.
  const sz = z1 - 1.0; // south of the door, over the sacks
  const sx = x1 + 1 + 3.1;
  kit.detail(x1 + 1, 6.3, sz - 0.12, sx + 0.3, 6.55, sz + 0.12, 'iron'); // arm
  kit.detail(x1 + 1.1, 5.55, sz - 0.1, x1 + 2.4, 5.7, sz + 0.1, 'iron'); // brace
  kit.detail(x1 + 1.9, 5.6, sz - 0.1, x1 + 2.15, 6.3, sz + 0.1, 'iron'); // brace post
  kit.detail(sx + 0.05, 6.1, sz - 1.25, sx + 0.3, 6.55, sz + 1.25, 'iron'); // crossbar
  // The loaf: a long, plump, rounded bread body (0.7 thick so it reads from every side), with scoring cuts.
  const lz0 = sz - 1.3;
  const lz1 = sz + 1.3;
  kit.detail(sx - 0.1, 4.45, lz0 + 0.3, sx + 0.6, 5.35, lz1 - 0.3, 'bread'); // belly
  kit.detail(sx - 0.05, 4.65, lz0, sx + 0.55, 5.15, lz0 + 0.3, 'bread'); // rounded ends
  kit.detail(sx - 0.05, 4.65, lz1 - 0.3, sx + 0.55, 5.15, lz1, 'bread');
  kit.detail(sx + 0.05, 5.35, lz0 + 0.5, sx + 0.45, 5.55, lz1 - 0.5, 'bread'); // crown
  kit.detail(sx - 0.1, 4.45, lz0 + 0.3, sx + 0.6, 4.55, lz1 - 0.3, 'plank_dark'); // baked underside
  for (let i = 0; i < 4; i++) {
    kit.detail(sx + 0.6, 4.8, lz0 + 0.55 + i * 0.5, sx + 0.66, 5.4, lz0 + 0.7 + i * 0.5, 'plank_dark'); // scoring, east face
    kit.detail(sx - 0.16, 4.8, lz0 + 0.55 + i * 0.5, sx - 0.1, 5.4, lz0 + 0.7 + i * 0.5, 'plank_dark'); // west face
  }
  kit.detail(sx + 0.1, 5.35, sz - 0.9, sx + 0.4, 6.1, sz - 0.8, 'iron'); // chains (replace the earlier two)
  kit.detail(sx + 0.1, 5.35, sz + 0.8, sx + 0.4, 6.1, sz + 0.9, 'iron');
  kit.anchor('sign', sx + 0.25, 4.95, sz);

  // ------------------------------------------------------------ porch lantern and small life
  // A lantern on a bracket by the door, on the post between the window and the door.
  kit.detail(x1 + 1, 3.4, z0 + 5.5 - 0.1, x1 + 1.7, 3.5, z0 + 5.5 + 0.1, 'iron');
  kit.lantern(x1 + 1.55, 2.9, z0 + 5.5);
  // Flower pot on the doorstep, a small bench for a waiting customer on the north corner.
  kit.detail(x1 + 1.2, 0, z0 - 0.9, x1 + 2.0, 0.5, z0 - 0.1, 'roof_terra_cap');
  kit.bit(x1 + 1.6, 0.5, z0 - 0.5, 0.6, 0.4, 0.6, 'leaf', 0.6);
  kit.bit(x1 + 1.45, 0.9, z0 - 0.6, 0.25, 0.25, 0.25, 'flower_yellow', 1.2);
  kit.bit(x1 + 1.75, 0.95, z0 - 0.4, 0.25, 0.25, 0.25, 'flower_red', 1.2);

  // ------------------------------------------------------------ yard life on the south and north sides
  // Rain barrel under the south-west eave, with iron hoops and a plank lid.
  const barrel = (bxm, bzm, h) => {
    kit.detail(bxm - 0.5, 0, bzm - 0.5, bxm + 0.5, h, bzm + 0.5, 'plank_dark');
    kit.detail(bxm - 0.55, 0.25, bzm - 0.55, bxm + 0.55, 0.4, bzm + 0.55, 'iron');
    kit.detail(bxm - 0.55, h - 0.4, bzm - 0.55, bxm + 0.55, h - 0.25, bzm + 0.55, 'iron');
    kit.detail(bxm - 0.4, h, bzm - 0.4, bxm + 0.4, h + 0.1, bzm + 0.4, 'plank');
  };
  barrel(x0 + 1.2, z1 + 1.9, 1.5);
  kit.detail(x0 + 1.9, 3.9, z1 + 1, x0 + 2.1, 5.0, z1 + 1.2, 'iron'); // downpipe
  kit.detail(x0 + 1.9, 1.5, z1 + 1.0, x0 + 2.1, 3.9, z1 + 1.2, 'iron');
  // Crates stacked by the south wall, topped with a tray of loaves cooling.
  kit.detail(x0 + 10.0, 0, z1 + 1.1, x0 + 11.0, 0.9, z1 + 2.0, 'crate');
  kit.detail(x0 + 10.0, 0.9, z1 + 1.1, x0 + 11.0, 1.1, z1 + 2.0, 'crate_dark');
  kit.detail(x0 + 10.1, 1.1, z1 + 1.2, x0 + 10.9, 1.9, z1 + 1.95, 'crate');
  kit.detail(x0 + 10.05, 1.9, z1 + 1.15, x0 + 10.95, 2.0, z1 + 2.0, 'crate_dark');
  for (let i = 0; i < 3; i++) kit.detail(x0 + 10.15 + i * 0.28, 2.0, z1 + 1.35, x0 + 10.38 + i * 0.28, 2.3, z1 + 1.8, 'bread');
  // A besom broom leaning beside the south-east window and a hanging lantern at the south-east corner post.
  kit.detail(x0 + 5.0, 0, z1 + 1.05, x0 + 5.12, 2.4, z1 + 1.17, 'plank');
  kit.detail(x0 + 4.85, 0, z1 + 1.0, x0 + 5.27, 0.7, z1 + 1.32, 'hay');
  kit.detail(x1 + 0.7, 3.6, z1 + 1.0, x1 + 1.0, 3.75, z1 + 1.6, 'iron');
  kit.lantern(x1 + 0.85, 3.0, z1 + 1.45);
  // North side: a plank bench and a pot of herbs under the first window.
  kit.detail(x0 + 3.0, 0, z0 - 1.0, x0 + 5.6, 0.2, z0 - 0.3, 'plank'); // bench top is a low step
  kit.detail(x0 + 3.1, 0.2, z0 - 0.95, x0 + 3.3, 0.9, z0 - 0.4, 'plank_dark');
  kit.detail(x0 + 5.3, 0.2, z0 - 0.95, x0 + 5.5, 0.9, z0 - 0.4, 'plank_dark');
  kit.detail(x0 + 3.0, 0.9, z0 - 1.0, x0 + 5.6, 1.1, z0 - 0.3, 'plank');
  kit.detail(x0 + 7.0, 0, z0 - 0.9, x0 + 7.7, 0.5, z0 - 0.2, 'roof_terra_cap');
  kit.bit(x0 + 7.35, 0.5, z0 - 0.55, 0.6, 0.45, 0.6, 'leaf', 0.6);
  kit.bit(x0 + 7.2, 0.9, z0 - 0.6, 0.2, 0.2, 0.2, 'flower_cream', 1.2);

  kit.anchor('door', x1 + 4, 0, dz + 1);
  kit.count('bakery');
}
