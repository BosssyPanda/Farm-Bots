// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/rowHouses.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Three joined narrow town houses of Market Town: 18 blocks wide (x) by 10 deep (z), four storeys, stepped
// (crow-step) gables facing SOUTH. West to east: a blue house 15 blocks tall, a rose house 17, an ochre house 16.
// Each has a shop door at street level, shutters and flower boxes; the rose house has the one balcony and a hoist.
// One block is half a metre. y = 0 is the first course above the ground; +z is south, +x is east.
// Anchors: chimney1 (blue house stack), chimney2 (ochre house stack), balcony (middle of the balcony floor),
// perch1..perch3 (the three gable tops, west to east, for pigeons).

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
  const z0 = at.z - 5; // north edge cell
  const z1 = at.z + 4; // south edge cell
  const zf = z1 + 1; // outer face of the south wall
  const zb = z0; // outer face of the north wall (its plane)

  // ------------------------------------------------------------ wall-face helpers (farmhouse convention)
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

  // A window w wide, h tall: lit glass, mullions, frame, sill, head, optional shutters and flower box.
  const opening = (side, u, y, o = {}) => {
    const { w = 2, h = 2, recess = false, shutters = null, sill = 0.4, frame = 'timber', trim = 'timber', head = true, boxes = null } = o;
    for (let i = 0; i < w; i++)
      for (let j = 0; j < h; j++) {
        if (recess) {
          put(side, u + i, y + j, 0, 'air');
          put(side, u + i, y + j, 1, 'window');
        } else put(side, u + i, y + j, 0, 'window');
      }
    const wf = recess ? -1 : 0;
    if (w >= 2) box(side, u + w / 2 - 0.11, y, wf, u + w / 2 + 0.11, y + h, wf + 0.22, frame);
    if (h >= 2) box(side, u, y + Math.ceil(h / 2) - 0.11, wf, u + w, y + Math.ceil(h / 2) + 0.11, wf + 0.22, frame);
    box(side, u - 0.35, y - 0.3, 0, u + w + 0.35, y, sill, trim);
    if (head) box(side, u - 0.3, y + h, 0, u + w + 0.3, y + h + 0.28, 0.32, trim);
    if (recess) {
      box(side, u - 0.15, y, 0, u, y + h, 0.15, trim);
      box(side, u + w, y, 0, u + w + 0.15, y + h, 0.15, trim);
    }
    if (shutters) {
      const sw = w >= 2 ? 0.75 : 0.5;
      box(side, u - sw, y, 0, u, y + h, 0.26, shutters);
      box(side, u + w, y, 0, u + w + sw, y + h, 0.26, shutters);
      for (let s = 1; s < h; s++) {
        box(side, u - sw, y + s - 0.05, 0.26, u, y + s + 0.05, 0.33, 'timber');
        box(side, u + w, y + s - 0.05, 0.26, u + w + sw, y + s + 0.05, 0.33, 'timber');
      }
    }
    if (boxes && side === 'S') {
      kit.detail(u - 0.2, y - 0.75, zf, u + w + 0.2, y - 0.1, zf + 0.6, 'plank_dark');
      kit.count('flower boxes');
      const n = Math.max(3, Math.round(w * 2.4));
      for (let i = 0; i < n; i++) {
        const fx = u - 0.05 + (i + 0.5) * ((w + 0.1) / n);
        kit.bit(fx, y - 0.1, zf + 0.5, 0.3, 0.3, 0.3, 'leaf', 0.6);
        kit.bit(fx, y + 0.15, zf + 0.5, 0.14, 0.35, 0.14, 'stem', 0.8);
        kit.bit(fx, y + 0.45, zf + 0.5, 0.3, 0.26, 0.3, boxes[i % boxes.length], 1.2);
      }
    }
  };

  // ------------------------------------------------------------ the three houses
  const houses = [
    { hx: at.x - 9, plaster: 'plaster_blue', Wt: 12, roof: 'roof_terra', cap: 'roof_terra_cap', beams: [4, 7, 10], frame: 'timber', trim: 'cream', shut: 'awning_plum', flowers: ['flower_red', 'flower_cream', 'flower_red'] },
    { hx: at.x - 3, plaster: 'plaster_rose', Wt: 14, roof: 'roof_slate', cap: 'roof_slate_cap', beams: [5, 9, 12], frame: 'timber', trim: 'timber', shut: 'awning_teal', flowers: ['flower_yellow', 'flower_pink', 'flower_yellow'] },
    { hx: at.x + 3, plaster: 'plaster_ochre', Wt: 13, roof: 'roof_terra', cap: 'roof_terra_cap', beams: [4, 8, 11], frame: 'timber', trim: 'timber', shut: 'shutter_green', flowers: ['flower_pink', 'flower_red', 'flower_cream'] },
  ];
  const [A, B, C] = houses;

  for (const H of houses) {
    const { hx, plaster, Wt, roof, cap, beams } = H;
    const hx1 = hx + 5;
    const st = Wt - 2; // eave wall top on the long sides
    // walls: cobble plinth course, then plaster; full gable faces north and south
    for (let y = 0; y <= Wt; y++)
      for (let z = z0; z <= z1; z++)
        for (let x = hx; x <= hx1; x++) {
          const face = z === z0 || z === z1;
          const side = x === hx || x === hx1;
          if (!(face || (side && y <= st))) continue;
          kit.set(x, y, z, y === 0 ? 'cobble' : plaster);
        }
    // crow steps on both gable faces: 6 wide, then 4, then 2
    for (const z of [z0, z1]) {
      for (let x = hx + 1; x <= hx1 - 1; x++) kit.set(x, Wt + 1, z, plaster);
      for (let x = hx + 2; x <= hx1 - 2; x++) kit.set(x, Wt + 2, z, plaster);
    }
    // string courses between the storeys: a slim timber beam at the floor line, standing proud (blocks stay plaster)
    for (const y of beams) {
      kit.detail(hx - 0.05, y, zf, hx + 6.05, y + 0.32, zf + 0.2, 'plank_dark');
      kit.detail(hx - 0.05, y, z0 - 0.2, hx + 6.05, y + 0.32, z0, 'plank_dark');
      if (hx === A.hx) kit.detail(hx - 0.2, y, z0 - 0.05, hx, y + 0.32, zf + 0.05, 'plank_dark');
      if (hx === C.hx) kit.detail(hx + 6, y, z0 - 0.05, hx + 6.2, y + 0.32, zf + 0.05, 'plank_dark');
    }
    // the roof between the gables: a 45-degree gable, ridge north-south, two blocks wide on top
    for (let z = z0 + 1; z <= z1 - 1; z++)
      for (let u = 0; u <= 5; u++) {
        const h = Wt - 1 + Math.min(u, 5 - u, 2);
        kit.set(hx + u, h, z, h === Wt + 1 ? cap : roof);
        kit.add(hx + u, h - 1, z, roof);
      }
    // coping on the steps, both gables
    for (const [za, zb2] of [[z1 - 0.1, z1 + 1.15], [z0 - 0.15, z0 + 1.1]]) {
      kit.detail(hx - 0.05, Wt + 1, za, hx + 1.0, Wt + 1.25, zb2, 'flagstone');
      kit.detail(hx + 1.0, Wt + 2, za, hx + 2.0, Wt + 2.25, zb2, 'flagstone');
      kit.detail(hx + 2.0, Wt + 3, za, hx + 4.0, Wt + 3.25, zb2, 'flagstone');
      kit.detail(hx + 4.0, Wt + 2, za, hx + 5.0, Wt + 2.25, zb2, 'flagstone');
      kit.detail(hx + 5.0, Wt + 1, za, hx + 6.05, Wt + 1.25, zb2, 'flagstone');
    }
    // corner quoins: cream blocks on every second course at the edges of each gable face, front and back
    for (const z of [z0, z1])
      for (let y = 1; y <= Wt; y += 2) {
        kit.set(hx, y, z, 'cream');
        kit.set(hx1, y, z, 'cream');
      }
    // plinth proud
    kit.detail(hx - 0.05, 0, zf, hx + 6.05, 0.65, zf + 0.25, 'cobble');
  }

  // ------------------------------------------------------------ skylights on the outer roof slopes (west of the blue house, east of the ochre one)
  for (const [H, u, side] of [[A, 1, -1], [C, 4, 1]]) {
    const y = H.Wt;
    for (const z of [z0 + 5, z0 + 6]) kit.set(H.hx + u, y, z, 'window');
    const fx = side < 0 ? H.hx + u : H.hx + u + 1;
    kit.detail(fx - 0.12, y - 0.1, z0 + 4.85, fx + 0.12, y + 1.1, z0 + 5.15, 'cream');
    kit.detail(fx - 0.12, y - 0.1, z0 + 6.85, fx + 0.12, y + 1.1, z0 + 7.15, 'cream');
    kit.detail(fx - 0.12, y + 1.0, z0 + 4.85, fx + 0.12, y + 1.25, z0 + 7.15, 'cream');
    kit.detail(fx - 0.12, y - 0.1, z0 + 4.85, fx + 0.12, y + 0.1, z0 + 7.15, 'cream');
    kit.count('skylights');
  }

  // ------------------------------------------------------------ chimneys (two stacks on the ridges) and a flue on the rose house
  const stack = (hx, Wt, zc, name) => {
    for (let y = Wt + 1; y <= Wt + 4; y++) for (let dx = 0; dx <= 1; dx++) for (let dz = 0; dz <= 1; dz++) kit.set(hx + 2 + dx, y, zc + dz, 'brick');
    kit.detail(hx + 1.85, Wt + 4.0, zc - 0.15, hx + 4.15, Wt + 4.35, zc + 2.15, 'brick');
    kit.detail(hx + 1.9, Wt + 4.35, zc - 0.1, hx + 4.1, Wt + 4.55, zc + 2.1, 'roof_slate_cap');
    kit.detail(hx + 2.3, Wt + 4.55, zc + 0.3, hx + 2.85, Wt + 5.2, zc + 0.85, 'roof_terra_cap');
    kit.detail(hx + 3.15, Wt + 4.55, zc + 1.15, hx + 3.7, Wt + 5.05, zc + 1.7, 'roof_terra_cap');
    kit.anchor(name, hx + 3, Wt + 5.6, zc + 1);
    kit.count('chimney');
  };
  stack(A.hx, A.Wt, z0 + 2, 'chimney1');
  stack(C.hx, C.Wt, z0 + 5, 'chimney2');
  // a slim flue on the rose house's ridge
  for (let y = B.Wt + 1; y <= B.Wt + 3; y++) kit.set(B.hx + 2, y, z0 + 3, 'brick');
  kit.detail(B.hx + 1.8, B.Wt + 4, z0 + 2.8, B.hx + 3.2, B.Wt + 4.25, z0 + 4.2, 'roof_slate_cap');
  kit.detail(B.hx + 2.25, B.Wt + 4.25, z0 + 3.25, B.hx + 2.75, B.Wt + 4.7, z0 + 3.75, 'roof_terra_cap');

  // ------------------------------------------------------------ house A (blue, 15 tall): coin-changer's shop
  {
    const hx = A.hx;
    // ground: shop window u 0..2, door u 4..5
    for (let u = 0; u <= 2; u++) put('S', hx + u, 1, 0, 'plank_dark');
    opening('S', hx + 0, 2, { w: 3, h: 2, recess: true, trim: 'cream', frame: 'timber', sill: 0.5 });
    for (let u = 4; u <= 5; u++)
      for (let y = 1; y <= 3; y++) {
        put('S', hx + u, y, 0, 'air');
        put('S', hx + u, y, 1, 'door');
      }
    box('S', hx + 3.85, 1, 0, hx + 4, 3.9, 0.22, 'cream');
    box('S', hx + 5.9, 1, 0, hx + 6.05, 3.9, 0.22, 'cream');
    box('S', hx + 3.85, 3.9, 0, hx + 6.05, 4.0, 0.3, 'cream');
    box('S', hx + 5.2, 2.1, -0.75, hx + 5.45, 2.4, -0.55, 'brass');
    kit.fill(hx + 4, 0, zf, hx + 5, 0, zf, 'stone'); // doorstep
    // striped awning over the shop window, saffron and cream
    for (let u = 0; u < 3; u++) {
      const c = u % 2 === 0 ? 'awning_saffron' : 'cream';
      kit.detail(hx + u, 3.75, zf, hx + u + 1, 4.0, zf + 0.5, c);
      kit.detail(hx + u, 3.5, zf + 0.5, hx + u + 1, 3.75, zf + 1.0, c);
      kit.detail(hx + u, 3.25, zf + 1.0, hx + u + 1, 3.5, zf + 1.5, c);
      kit.detail(hx + u, 2.95, zf + 1.5, hx + u + 1, 3.25, zf + 1.6, c);
    }
    kit.detail(hx - 0.05, 3.2, zf + 1.45, hx + 0.1, 4.05, zf + 1.6, 'iron');
    kit.detail(hx + 2.95, 3.2, zf + 1.45, hx + 3.1, 4.05, zf + 1.6, 'iron');
    // upper windows
    opening('S', hx + 2, 5, { w: 2, h: 2, shutters: A.shut, frame: A.frame, trim: A.trim, boxes: A.flowers });
    opening('S', hx + 2, 8, { w: 2, h: 2, shutters: A.shut, frame: A.frame, trim: A.trim, boxes: A.flowers });
    opening('S', hx + 2, 11, { w: 2, h: 2, shutters: A.shut, frame: A.frame, trim: A.trim });
    // a cream plaque with a brass coin in the first step
    kit.detail(hx + 2.5, 13.1, zf, hx + 3.5, 13.9, zf + 0.12, 'cream');
    kit.detail(hx + 2.7, 13.3, zf + 0.12, hx + 3.3, 13.7, zf + 0.2, 'brass');
    // blade sign: a brass coin on an iron arm
    const sx = hx + 3.5;
    kit.detail(sx - 0.07, 4.35, zf, sx + 0.07, 4.5, zf + 1.35, 'iron');
    kit.detail(sx - 0.05, 4.1, zf + 1.05, sx + 0.05, 4.35, zf + 1.12, 'iron');
    kit.detail(sx - 0.1, 3.0, zf + 0.7, sx + 0.1, 4.1, zf + 1.35, 'brass');
    kit.detail(sx - 0.1, 3.3, zf + 0.55, sx + 0.1, 3.8, zf + 1.5, 'brass');
    kit.detail(sx - 0.14, 3.4, zf + 0.85, sx + 0.14, 3.7, zf + 1.2, 'ink');
    // lantern by the door
    kit.detail(hx + 6.1, 3.85, zf, hx + 6.25, 3.98, zf + 0.7, 'iron');
    kit.lantern(hx + 6.18, 3.4, zf + 0.62);
    // west wall: windows on the long side
    for (const z of [at.z - 3, at.z + 1]) {
      opening('W', z, 2, { w: 2, h: 2, recess: true, trim: 'cream' });
      opening('W', z, 5, { w: 2, h: 2, shutters: A.shut, trim: 'cream', frame: 'timber' });
      opening('W', z, 8, { w: 2, h: 1, shutters: A.shut, trim: 'cream', frame: 'timber' });
    }
    // rear: windows
    for (const y of [5, 8, 11]) opening('N', hx + 2, y, { w: 2, h: 2, trim: 'cream', frame: 'timber' });
    opening('N', hx + 0, 2, { w: 2, h: 2, recess: true, trim: 'cream' });
  }

  // ------------------------------------------------------------ house B (rose, 17 tall): door, balcony, hoist
  {
    const hx = B.hx;
    // ground: door u 2..3 with fanlight, narrow shop windows at u 0 and u 5
    for (let u = 2; u <= 3; u++)
      for (let y = 1; y <= 4; y++) {
        put('S', hx + u, y, 0, 'air');
        put('S', hx + u, y, 1, y === 4 ? 'window' : 'awning_plum');
      }
    box('S', hx + 3.93, 1, -1, hx + 4.07, 4, -0.8, 'timber'); // leaf seam is at u=4.0 -> the middle
    box('S', hx + 3.5, 2.1, -0.75, hx + 3.8, 2.4, -0.55, 'brass');
    box('S', hx + 4.2, 2.1, -0.75, hx + 4.5, 2.4, -0.55, 'brass');
    box('S', hx + 1.85, 1, 0, hx + 2.0, 4.0, 0.22, 'cream');
    box('S', hx + 4.0, 1, 0, hx + 4.15, 4.0, 0.22, 'cream');
    box('S', hx + 1.85, 3.9, 0, hx + 4.15, 4.2, 0.3, 'cream');
    // (door cells u=2..3 are x = hx+2..hx+4)
    kit.fill(hx + 2, 0, zf, hx + 3, 0, zf, 'stone');
    kit.detail(hx + 1.7, 0, zf + 1, hx + 4.3, 0.5, zf + 1.5, 'stone');
    for (const u of [0, 5]) {
      for (let y = 1; y <= 1; y++) put('S', hx + u, y, 0, 'plank_dark');
      opening('S', hx + u, 2, { w: 1, h: 3, recess: true, trim: 'timber', sill: 0.45 });
    }
    // balcony: plank floor 4 wide x 2 deep at the string course, timber corbels, iron railing, French doors above the door
    kit.fill(hx + 1, 5, zf, hx + 4, 5, zf + 1, 'plank_dark');
    for (const cxp of [hx + 1.1, hx + 4.5]) {
      kit.detail(cxp - 0.2, 4.0, zf, cxp + 0.2, 5.0, zf + 0.4, 'timber');
      kit.detail(cxp - 0.2, 4.0, zf + 0.4, cxp + 0.2, 4.4, zf + 1.2, 'timber');
      kit.detail(cxp - 0.2, 4.4, zf + 0.4, cxp + 0.2, 4.8, zf + 0.8, 'timber');
    }
    kit.detail(hx + 1, 5.45, zf + 2, hx + 5, 5.95, zf + 2.1, 'iron'); // front apron
    kit.detail(hx + 1, 5.95, zf + 1.84, hx + 5, 6.2, zf + 2.0, 'iron');
    kit.detail(hx + 1, 6.9, zf + 1.86, hx + 5, 7.1, zf + 2.0, 'iron');
    kit.detail(hx + 1, 6.9, zf, hx + 1.14, 7.1, zf + 2.0, 'iron');
    kit.detail(hx + 4.86, 6.9, zf, hx + 5, 7.1, zf + 2.0, 'iron');
    for (let i = 0; i <= 14; i++) {
      const bx = hx + 1.07 + i * (3.86 / 14);
      kit.detail(bx - 0.04, 6.2, zf + 1.88, bx + 0.04, 6.9, zf + 1.96, 'iron');
    }
    for (let i = 1; i <= 3; i++) {
      const bz = zf + i * 0.5;
      kit.detail(hx + 1.03, 6.0, bz - 0.04, hx + 1.11, 6.9, bz + 0.04, 'iron');
      kit.detail(hx + 4.89, 6.0, bz - 0.04, hx + 4.97, 6.9, bz + 0.04, 'iron');
    }
    for (const fx of [hx + 1.07, hx + 4.93]) {
      kit.detail(fx - 0.12, 6.0, zf + 1.9 - 0.12, fx + 0.12, 7.3, zf + 1.9 + 0.12, 'iron');
      kit.detail(fx - 0.17, 7.3, zf + 1.9 - 0.17, fx + 0.17, 7.5, zf + 1.9 + 0.17, 'brass');
    }
    // two pots on the balcony, and a hanging basket's worth of flowers
    for (const px of [hx + 1.4, hx + 3.9]) {
      kit.detail(px, 6.0, zf + 1.1, px + 0.6, 6.55, zf + 1.7, 'roof_terra_cap');
      kit.bit(px + 0.3, 6.55, zf + 1.4, 0.6, 0.35, 0.6, 'leaf', 0.6);
      kit.bit(px + 0.2, 6.9, zf + 1.3, 0.25, 0.25, 0.25, 'flower_yellow', 1.2);
      kit.bit(px + 0.42, 6.95, zf + 1.5, 0.25, 0.25, 0.25, 'flower_red', 1.2);
    }
    opening('S', hx + 2, 6, { w: 2, h: 3, recess: false, frame: B.frame, trim: B.trim, shutters: null, sill: 0.35, head: true });
    // F3: two narrow shuttered windows around a cream plaque
    for (const u of [1, 4]) opening('S', hx + u, 10, { w: 1, h: 2, shutters: B.shut, frame: B.frame, trim: B.trim, boxes: B.flowers });
    kit.detail(hx + 2.2, 10.2, zf, hx + 3.8, 11.8, zf + 0.12, 'cream');
    kit.detail(hx + 2.35, 10.35, zf + 0.12, hx + 3.65, 10.6, zf + 0.2, 'awning_teal');
    kit.detail(hx + 2.7, 11.0, zf + 0.12, hx + 3.3, 11.5, zf + 0.2, 'brass');
    // F2 side panels: two cream signboards painted with brass numerals
    for (const u of [0.35, 4.15]) {
      kit.detail(hx + u, 6.3, zf, hx + u + 1.5, 8.0, zf + 0.1, 'cream');
      kit.detail(hx + u + 0.12, 6.42, zf + 0.1, hx + u + 1.38, 7.88, zf + 0.16, 'plaster_rose');
    }
    // F4: a hoist door (2 x 2) with a beam, rope and hook, and two small windows
    for (let u = 2; u <= 3; u++)
      for (let y = 13; y <= 14; y++) {
        put('S', hx + u, y, 0, 'air');
        put('S', hx + u, y, 1, 'plank_dark');
      }
    box('S', hx + 1.85, 13, 0, hx + 2.0, 15.0, 0.22, 'timber');
    box('S', hx + 4.0, 13, 0, hx + 4.15, 15.0, 0.22, 'timber');
    box('S', hx + 1.85, 15.0, 0, hx + 4.15, 15.3, 0.3, 'timber');
    box('S', hx + 3.93, 13, -1, hx + 4.07, 15, -0.8, 'timber');
    for (const u of [0, 5]) opening('S', hx + u, 13, { w: 1, h: 2, frame: B.frame, trim: B.trim });
    // the hoist beam out of the top step, with pulley, rope and a hook
    kit.detail(hx + 2.85, 15.6, zf - 0.1, hx + 3.15, 16.0, zf + 2.0, 'plank_dark');
    kit.detail(hx + 2.85, 15.0, zf + 0.1, hx + 3.15, 15.6, zf + 0.4, 'plank_dark');
    kit.detail(hx + 2.8, 15.0, zf + 1.85, hx + 3.2, 15.6, zf + 2.0, 'iron');
    kit.detail(hx + 2.97, 11.9, zf + 1.9, hx + 3.03, 15.0, zf + 1.96, 'rope');
    kit.detail(hx + 2.85, 11.55, zf + 1.78, hx + 3.15, 11.9, zf + 2.08, 'iron');
    kit.detail(hx + 2.5, 10.9, zf + 1.65, hx + 3.5, 11.55, zf + 2.15, 'crate');
    // blade lantern over the door
    kit.detail(hx + 3.93, 4.5, zf, hx + 4.07, 4.65, zf + 0.9, 'iron');
    kit.lantern(hx + 4.0, 3.95, zf + 0.8);
    // east/west: the long walls are party walls, so nothing here. Rear: windows.
    for (const y of [6, 10, 13]) opening('N', hx + 2, y, { w: 2, h: y === 13 ? 2 : 2, trim: 'timber' });
    opening('N', hx + 2, 2, { w: 2, h: 2, recess: true, trim: 'timber' });
  }

  // ------------------------------------------------------------ house C (ochre, 16 tall): a cheese shop
  {
    const hx = C.hx;
    // ground: door u 0..1, shop window u 3..5
    for (let u = 0; u <= 1; u++)
      for (let y = 1; y <= 3; y++) {
        put('S', hx + u, y, 0, 'air');
        put('S', hx + u, y, 1, 'awning_teal');
      }
    box('S', hx + 0.0, 1, 0, hx + 0.15, 3.9, 0.22, 'cream');
    box('S', hx + 1.85, 1, 0, hx + 2.0, 3.9, 0.22, 'cream');
    box('S', hx + 0.0, 3.9, 0, hx + 2.0, 4.0, 0.3, 'cream');
    box('S', hx + 0.93, 1, -1, hx + 1.07, 3.9, -0.8, 'timber');
    box('S', hx + 0.55, 2.1, -0.75, hx + 0.8, 2.4, -0.55, 'brass');
    box('S', hx + 1.2, 2.1, -0.75, hx + 1.45, 2.4, -0.55, 'brass');
    kit.fill(hx, 0, zf, hx + 1, 0, zf, 'stone');
    for (let u = 3; u <= 5; u++) put('S', hx + u, 1, 0, 'plank_dark');
    opening('S', hx + 3, 2, { w: 3, h: 2, recess: true, trim: 'timber', sill: 0.5 });
    // awning: plum and cream
    for (let u = 3; u < 6; u++) {
      const c = u % 2 === 1 ? 'awning_plum' : 'cream';
      kit.detail(hx + u, 3.75, zf, hx + u + 1, 4.0, zf + 0.5, c);
      kit.detail(hx + u, 3.5, zf + 0.5, hx + u + 1, 3.75, zf + 1.0, c);
      kit.detail(hx + u, 3.25, zf + 1.0, hx + u + 1, 3.5, zf + 1.5, c);
      kit.detail(hx + u, 2.95, zf + 1.5, hx + u + 1, 3.25, zf + 1.6, c);
    }
    kit.detail(hx + 2.95, 3.2, zf + 1.45, hx + 3.1, 4.05, zf + 1.6, 'iron');
    kit.detail(hx + 5.95, 3.2, zf + 1.45, hx + 6.1, 4.05, zf + 1.6, 'iron');
    // upper windows: F2 tall narrow pair, F3 and F4 pairs
    for (const u of [1, 4]) opening('S', hx + u, 5, { w: 1, h: 3, shutters: C.shut, frame: C.frame, trim: C.trim, boxes: C.flowers });
    opening('S', hx + 2, 9, { w: 2, h: 2, shutters: C.shut, frame: C.frame, trim: C.trim, boxes: C.flowers });
    opening('S', hx + 2, 12, { w: 2, h: 2, shutters: C.shut, frame: C.frame, trim: C.trim });
    // F2 centre: a wall lantern on a bracket beside a cream plaque
    kit.detail(hx + 2.3, 5.2, zf, hx + 3.7, 7.2, zf + 0.1, 'cream');
    kit.detail(hx + 2.45, 5.35, zf + 0.1, hx + 3.55, 7.05, zf + 0.16, 'plaster_ochre');
    kit.detail(hx + 2.7, 6.3, zf + 0.16, hx + 3.3, 6.6, zf + 0.22, 'awning_saffron');
    // blade sign: a cheese wedge on an iron arm
    const sx = hx + 2.5;
    kit.detail(sx - 0.07, 4.45, zf, sx + 0.07, 4.6, zf + 1.4, 'iron');
    kit.detail(sx - 0.05, 4.1, zf + 1.15, sx + 0.05, 4.45, zf + 1.22, 'iron');
    kit.detail(sx - 0.14, 3.0, zf + 0.5, sx + 0.14, 3.45, zf + 1.4, 'cheese');
    kit.detail(sx - 0.14, 3.45, zf + 0.5, sx + 0.14, 3.9, zf + 1.1, 'cheese');
    kit.detail(sx - 0.14, 3.9, zf + 0.5, sx + 0.14, 4.1, zf + 0.8, 'cheese');
    kit.detail(sx - 0.18, 3.15, zf + 0.9, sx + 0.18, 3.35, zf + 1.1, 'ginger');
    kit.detail(sx - 0.18, 3.55, zf + 0.7, sx + 0.18, 3.75, zf + 0.9, 'ginger');
    // east wall: windows on the long side
    for (const z of [at.z - 3, at.z + 1]) {
      opening('E', z, 2, { w: 2, h: 2, recess: true });
      opening('E', z, 5, { w: 2, h: 3, shutters: C.shut });
      opening('E', z, 9, { w: 2, h: 1, shutters: C.shut });
    }
    // lantern bracket at the east end of the front
    kit.detail(hx + 6.1, 3.85, zf, hx + 6.25, 3.98, zf + 0.7, 'iron');
    kit.lantern(hx + 6.18, 3.4, zf + 0.62);
    // rear
    for (const y of [5, 9, 12]) opening('N', hx + 2, y, { w: 2, h: 2 });
    opening('N', hx + 3, 2, { w: 2, h: 2, recess: true });
  }

  // ------------------------------------------------------------ small life at the street
  // drainpipe down the side of the blue house, beside the rose house's wall
  kit.detail(B.hx - 0.3, 0.6, zf + 0.05, B.hx - 0.12, A.Wt - 2, zf + 0.23, 'iron');
  for (const y of [3, 6, 9]) kit.detail(B.hx - 0.36, y, zf + 0.03, B.hx - 0.06, y + 0.15, zf + 0.28, 'iron');
  // barrels, a crate, a sack by the doors
  kit.detail(B.hx - 1.5, 0, zf + 0.6, B.hx - 0.4, 0.95, zf + 1.7, 'plank_dark');
  kit.detail(B.hx - 1.55, 0.35, zf + 0.55, B.hx - 0.35, 0.47, zf + 1.75, 'iron');
  kit.detail(C.hx + 0.2, 0, zf + 1.2, C.hx + 1.1, 0.9, zf + 2.1, 'crate');
  kit.detail(C.hx + 1.3, 0, zf + 1.4, C.hx + 1.9, 0.6, zf + 2.0, 'cloth');
  kit.detail(A.hx + 4.3, 0, zf + 1.1, A.hx + 5.0, 0.7, zf + 1.8, 'roof_terra_cap');
  kit.bit(A.hx + 4.65, 0.7, zf + 1.45, 0.7, 0.5, 0.7, 'leaf', 0.6);
  kit.bit(A.hx + 4.5, 1.15, zf + 1.35, 0.25, 0.25, 0.25, 'flower_red', 1.2);

  // ------------------------------------------------------------ anchors
  kit.anchor('balcony', B.hx + 3, 6.0, zf + 1.0);
  kit.anchor('perch1', A.hx + 3, A.Wt + 3.25, z1 + 0.5);
  kit.anchor('perch2', B.hx + 3, B.Wt + 3.25, z1 + 0.5);
  kit.anchor('perch3', C.hx + 3, C.Wt + 3.25, z1 + 0.5);
  kit.count('rowHouses');
  void zb;
}
