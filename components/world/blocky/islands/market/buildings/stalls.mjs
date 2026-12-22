// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/stalls.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Sorting Row of Market Town: 12 market stall booths side by side along x, backs to the NORTH, counters open to the SOUTH.
// Each booth is 3 blocks wide, so the row is 36 blocks long (x) and 5 deep (z). The row is centred on `at`:
//   cells at.x - 18 .. at.x + 17, at.z - 2 .. at.z + 2.  y = 0 is the first course above the ground.
// North to south inside one booth: back wall (z0), two cells of floor under the striped awning (z0+1, z0+2),
// a raised counter (z0+3, top at y 2) and a lower display step (z0+4, top at y 1). The awning only covers the back
// three cells, so from the south camera the counters and goods are never hidden.
// Anchors: sign0..sign11 = centre of each slate plate's front face; roof3 = on top of booth 3's awning (the cat).

const BOOTHS = [
  // main awning colour, stripe colour
  ['awning_teal', 'white'],
  ['awning_saffron', 'awning_plum'],
  ['awning_plum', 'cream'],
  ['cream', 'awning_teal'],
];

// What each booth sells. F = display step (cell surface y 1), T = a second layer stacked on the display step (y 2),
// B = counter (surface y 2). null = empty cell. Kinds are drawn by good() below as separate small boxes (never one long strip).
const GOODS = [
  { F: ['melon', 'melon', 'melon'], B: ['melon', 'melon', 'melon'], T: [null, 'melon', null] },
  { F: ['cheese', 'wedge', 'cheese'], B: ['cheese', 'cheese', 'cheese'], T: ['smallcheese', null, 'smallcheese'] },
  { F: ['bread', 'bread', 'bread'], B: ['in:bread', 'in:bread', 'in:bread'], T: [null, null, null] },
  { F: ['in:berry', 'in:berry', null], B: ['in:berry', 'in:berry', 'in:berry'], T: [null, null, null] },
  { F: ['bucket:cream', null, 'bucket:pink'], B: ['bucket:red', 'bucket:yellow', 'bucket:pink'], T: [null, null, null] },
  { F: ['folded:cloth_blue', 'folded:cloth_red', 'folded:cloth'], B: ['bolt:cloth_red', 'bolt:cloth_blue', 'bolt:cloth'], T: [null, 'folded:awning_teal', null] },
  { F: ['pumpkin', 'pumpkin', 'pumpkin'], B: ['pumpkin', 'pumpkin', 'pumpkin'], T: [null, 'pumpkin', null] },
  { F: ['cabbage', 'cabbage', 'cabbage'], B: ['in:cabbage', 'in:cabbage', 'in:cabbage'], T: [null, null, null] },
  { F: ['cheese', 'bread', 'cheese'], B: ['in:bread', 'in:bread', 'in:bread'], T: ['smallcheese', null, 'smallcheese'] },
  { F: ['bucket:blossom', null, 'bucket:cream'], B: ['bucket:pink', 'bucket:blossom', 'bucket:cream'], T: [null, null, null] },
  { F: ['in:berry', 'in:berry', 'in:berry'], B: ['bolt:cloth_blue', 'bolt:cloth', 'bolt:cloth_blue'], T: [null, null, null] },
  { F: ['pumpkin', 'melon', 'bread'], B: ['melon', 'cheese', 'in:berry'], T: [null, null, null] },
];

const HEADS = {
  red: ['flower_red', 'flower_yellow', 'flower_red'],
  yellow: ['flower_yellow', 'flower_cream', 'flower_yellow'],
  pink: ['flower_pink', 'flower_cream', 'flower_pink'],
  cream: ['flower_cream', 'flower_pink', 'flower_cream'],
  blossom: ['blossom', 'flower_pink', 'blossom'],
};

// Draws one kind of goods standing on the cell whose south-west-top corner region is [x, x+1] x [z, z+1], surface y.
function good(kit, kind, x, y, z, seed) {
  const [k, arg] = kind.split(':');
  const d = (a0, b0, c0, a1, b1, c1, col) => kit.detail(x + a0, y + b0, z + c0, x + a1, y + b1, z + c1, col);
  if (k === 'melon') {
    d(0.08, 0, 0.1, 0.92, 0.95, 0.9, 'melon');
    d(0.4, 0.95, 0.1, 0.6, 0.99, 0.9, 'melon_stripe');
    d(0.4, 0.1, 0.9, 0.6, 0.95, 0.94, 'melon_stripe');
    d(0.44, 0.99, 0.44, 0.56, 1.1, 0.56, 'leaf_dark');
  } else if (k === 'pumpkin') {
    d(0.06, 0, 0.1, 0.94, 0.95, 0.9, 'pumpkin');
    d(0.3, 0.95, 0.3, 0.7, 1.0, 0.7, 'pumpkin');
    d(0.44, 1.0, 0.44, 0.56, 1.15, 0.56, 'leaf_dark');
    d(0.47, 0.15, 0.9, 0.53, 0.9, 0.93, 'hay');
  } else if (k === 'cheese') {
    d(0.08, 0, 0.08, 0.92, 0.48, 0.92, 'cheese');
    d(0.08, 0.5, 0.08, 0.92, 0.98, 0.92, 'cheese');
    d(0.12, 0.48, 0.12, 0.88, 0.5, 0.88, 'cream');
  } else if (k === 'smallcheese') {
    d(0.22, 0, 0.22, 0.78, 0.45, 0.78, 'cheese');
  } else if (k === 'wedge') {
    d(0.15, 0, 0.2, 0.85, 0.2, 0.8, 'cheese');
    d(0.15, 0.2, 0.2, 0.55, 0.4, 0.8, 'cheese');
    d(0.15, 0.2, 0.8, 0.55, 0.4, 0.84, 'cream');
  } else if (k === 'bread') {
    d(0.08, 0, 0.1, 0.46, 0.4, 0.9, 'bread');
    d(0.54, 0, 0.1, 0.92, 0.4, 0.9, 'bread');
    d(0.17, 0.4, 0.2, 0.37, 0.5, 0.8, 'bread');
    d(0.63, 0.4, 0.2, 0.83, 0.5, 0.8, 'bread');
    d(0.2, 0.5, 0.3, 0.34, 0.53, 0.7, 'hay');
    d(0.66, 0.5, 0.3, 0.8, 0.53, 0.7, 'hay');
  } else if (k === 'in') {
    // an open crate (slatted, 0.5 tall) with goods heaped inside
    d(0.05, 0, 0.05, 0.95, 0.5, 0.95, 'crate');
    d(0.12, 0.5, 0.12, 0.88, 0.52, 0.88, 'crate_dark');
    d(0.0, 0.2, 0.0, 1.0, 0.28, 0.05, 'crate_dark');
    d(0.0, 0.2, 0.95, 1.0, 0.28, 1.0, 'crate_dark');
    const col = { bread: 'bread', berry: 'berry', cabbage: 'leaf' }[arg];
    if (arg === 'bread') {
      d(0.12, 0.52, 0.15, 0.45, 0.8, 0.85, 'bread');
      d(0.55, 0.52, 0.15, 0.88, 0.8, 0.85, 'bread');
      d(0.2, 0.8, 0.25, 0.4, 0.9, 0.75, 'bread');
      d(0.6, 0.8, 0.25, 0.8, 0.9, 0.75, 'bread');
    } else if (arg === 'berry') {
      const pts = [[0.2, 0.2], [0.55, 0.15], [0.2, 0.55], [0.6, 0.55], [0.4, 0.38]];
      pts.forEach(([a, c], n) => {
        const h = n === 4 ? 0.92 : 0.78;
        d(a + 0.02, 0.52, c + 0.02, a + 0.3, h, c + 0.3, n % 3 === 1 ? 'berry' : 'berry');
      });
      d(0.38, 0.9, 0.36, 0.5, 0.96, 0.48, 'flower_red');
    } else {
      d(0.1, 0.52, 0.1, 0.9, 0.82, 0.9, col);
      d(0.25, 0.82, 0.25, 0.75, 0.95, 0.75, 'leaf_light');
    }
  } else if (k === 'cabbage') {
    d(0.1, 0, 0.12, 0.9, 0.7, 0.88, 'leaf');
    d(0.22, 0.7, 0.24, 0.78, 0.9, 0.76, 'leaf_light');
    d(0.38, 0.9, 0.38, 0.62, 0.98, 0.62, 'leaf_light');
  } else if (k === 'bucket') {
    d(0.12, 0, 0.12, 0.88, 0.55, 0.88, 'plank_dark');
    d(0.1, 0.12, 0.1, 0.9, 0.2, 0.9, 'iron');
    d(0.1, 0.38, 0.1, 0.9, 0.46, 0.9, 'iron');
    const heads = HEADS[arg];
    [[0.25, 0.3, 1.0], [0.5, 0.55, 1.2], [0.72, 0.3, 0.95], [0.3, 0.68, 1.05], [0.7, 0.7, 1.1]].forEach(([a, c, h], n) => {
      kit.bit(x + a, y + 0.55, z + c, 0.1, h - 0.55, 0.1, 'stem', 0.8);
      kit.bit(x + a, y + h, z + c, 0.3, 0.26, 0.3, heads[n % 3], 1.2);
    });
  } else if (k === 'folded') {
    d(0.1, 0, 0.1, 0.9, 0.22, 0.9, arg);
    d(0.12, 0.22, 0.12, 0.88, 0.4, 0.88, seed % 2 ? 'cloth' : 'white');
    d(0.1, 0.4, 0.1, 0.9, 0.62, 0.9, arg);
  } else if (k === 'bolt') {
    // two rolled bolts of cloth standing up, a pale end cap each
    for (const a of [0.12, 0.54]) {
      d(a, 0, 0.18, a + 0.34, 0.95, 0.82, arg);
      d(a + 0.04, 0.95, 0.22, a + 0.3, 1.0, 0.78, 'white');
    }
  }
}

// Little shelf items at the back of each booth (colour per jar), so the dark back wall reads as stocked.
const SHELF = [
  ['melon', 'melon_stripe', 'melon'], ['cheese', 'cream', 'cheese'], ['bread', 'crate_dark', 'bread'],
  ['berry', 'cream', 'berry'], ['flower_red', 'flower_yellow', 'flower_pink'], ['cloth_red', 'cloth', 'cloth_blue'],
  ['pumpkin', 'hay', 'pumpkin'], ['leaf', 'leaf_light', 'leaf'], ['cheese', 'bread', 'cheese'],
  ['flower_pink', 'cream', 'blossom'], ['berry', 'cloth_blue', 'berry'], ['pumpkin', 'cheese', 'melon'],
];

export function build(kit, at) {
  buildRange(kit, at, 0, 11);
}

// The same row, but only booths first..last (for close-up pictures). Booth positions do not change.
export function buildRange(kit, at, first, last) {
  const x0 = at.x - 18;
  const z0 = at.z - 2;

  // ---------------------------------------------------------- the row as a whole: posts on every boundary
  for (let k = first; k <= last + 1; k++) {
    const px = x0 + 3 * k;
    // back post: 6 tall, proud of the wall on both sides, brass cap
    kit.detail(px - 0.25, 0, z0 - 0.2, px + 0.25, 6, z0 + 0.7, 'timber');
    kit.detail(px - 0.3, 6, z0 - 0.25, px + 0.3, 6.1, z0 + 0.75, 'plank_dark');
    // front post under the lowest awning row, with a foot block
    kit.detail(px - 0.25, 0, z0 + 2.45, px + 0.25, 5, z0 + 2.95, 'timber');
    kit.detail(px - 0.32, 0, z0 + 2.38, px + 0.32, 0.3, z0 + 3.02, 'plank_dark');
  }

  for (let i = first; i <= last; i++) {
    const bx = x0 + 3 * i;
    const cx = bx + 1.5;
    const [main, stripe] = BOOTHS[i % 4];
    const g = GOODS[i];

    // ---------------------------------------------------------- floor, back wall, side partitions
    for (let u = 0; u < 3; u++) {
      for (let v = 0; v < 3; v++) kit.set(bx + u, -1, z0 + v, 'plank_dark');
      for (let y = 0; y < 6; y++) kit.set(bx + u, y, z0, 'plank_dark');
    }
    // back wall relief: a cross brace and a rail with hooks
    kit.detail(bx + 0.2, 4.2, z0 + 1, bx + 2.8, 4.4, z0 + 1.1, 'timber');
    for (const hx of [0.6, 1.5, 2.4]) kit.detail(bx + hx - 0.06, 3.7, z0 + 1.1, bx + hx + 0.06, 4.2, z0 + 1.2, 'iron');
    // a shelf with three stock items
    kit.detail(bx + 0.3, 1.9, z0 + 1, bx + 2.7, 2.1, z0 + 1.6, 'plank');
    kit.detail(bx + 0.3, 1.5, z0 + 1, bx + 0.45, 1.9, z0 + 1.45, 'timber');
    kit.detail(bx + 2.55, 1.5, z0 + 1, bx + 2.7, 1.9, z0 + 1.45, 'timber');
    for (let j = 0; j < 3; j++) kit.detail(bx + 0.45 + j * 0.8, 2.1, z0 + 1.15, bx + 0.95 + j * 0.8, 2.6, z0 + 1.55, SHELF[i][j]);
    // north face relief (seen from behind): rails, a diagonal brace, a hanging hook board
    kit.detail(bx + 0.05, 1.8, z0 - 0.12, bx + 2.95, 2.1, z0, 'timber');
    kit.detail(bx + 0.05, 4.4, z0 - 0.12, bx + 2.95, 4.7, z0, 'timber');
    for (let s2 = 0; s2 < 5; s2++) {
      const k = i % 2 === 0 ? s2 : 4 - s2;
      kit.detail(bx + 0.3 + k * 0.5, 2.1 + s2 * 0.5, z0 - 0.12, bx + 0.8 + k * 0.5, 2.6 + s2 * 0.5, z0, 'timber');
    }
    kit.detail(bx + 0.7, 0.6, z0 - 0.15, bx + 2.3, 1.5, z0, 'plank');
    kit.detail(bx + 0.6, 0.5, z0 - 0.1, bx + 2.4, 0.6, z0, 'crate_dark');
    // low side partitions at each boundary (a plank screen, 2.5 blocks tall)
    for (const sx of [bx - 0.12, bx + 3 - 0.12]) {
      if (sx === bx - 0.12 && i > first) continue; // the previous booth already built it
      kit.detail(sx, 0.3, z0 + 0.75, sx + 0.24, 2.6, z0 + 2.4, 'plank');
      kit.detail(sx, 2.6, z0 + 0.7, sx + 0.24, 2.8, z0 + 2.45, 'plank_dark');
    }

    // ---------------------------------------------------------- counter and display step
    for (let u = 0; u < 3; u++) {
      kit.set(bx + u, 0, z0 + 3, 'plank_dark');
      kit.set(bx + u, 1, z0 + 3, 'plank');
      kit.set(bx + u, 0, z0 + 4, 'crate');
    }
    // counter trim: a dark top rail on the counter's front edge, and a cloth skirt in the booth colour
    kit.detail(bx, 0.97, z0 + 4, bx + 3, 1.0, z0 + 4.0, 'plank_dark');
    kit.detail(bx + 0.1, 1.12, z0 + 4, bx + 2.9, 1.88, z0 + 4.06, main === 'cream' ? 'cloth' : main);
    for (let k = 0; k < 3; k++) kit.detail(bx + 0.5 + k, 1.12, z0 + 4.06, bx + 1 + k, 1.88, z0 + 4.1, stripe);
    // crate slats on the display step
    for (let u = 0; u < 3; u++) kit.detail(bx + u + 0.1, 0.4, z0 + 5, bx + u + 0.9, 0.6, z0 + 5.05, 'crate_dark');
    // goods, one small box group per cell
    for (let u = 0; u < 3; u++) {
      if (g.F[u]) good(kit, g.F[u], bx + u, 1, z0 + 4, i + u);
      if (g.T[u]) good(kit, g.T[u], bx + u, 1.96, z0 + 4, i + u);
      if (g.B[u]) good(kit, g.B[u], bx + u, 2, z0 + 3, i + u);
    }

    // ---------------------------------------------------------- awning: three stepped rows, half-block stripes
    const rows = [[6, 7], [5.5, 6.5], [5, 6]];
    for (let r = 0; r < 3; r++) {
      for (let k = 0; k < 6; k++) {
        const col = k % 2 === 0 ? main : stripe;
        kit.detail(bx + 0.5 * k, rows[r][0], z0 + r, bx + 0.5 * k + 0.5, rows[r][1], z0 + r + 1, col);
      }
    }
    // timber rafter under the middle row
    for (const rx of [bx - 0.1, bx + 3 - 0.1]) kit.detail(rx, 5.2, z0 + 1, rx + 0.2, 5.5, z0 + 2, 'timber');
    // scalloped valance along the front edge
    for (let k = 0; k < 6; k++) {
      const col = k % 2 === 0 ? main : stripe;
      const low = k % 2 === 0 ? 4.45 : 4.7;
      kit.detail(bx + 0.5 * k, low, z0 + 3, bx + 0.5 * k + 0.5, 5, z0 + 3.12, col);
    }

    // ---------------------------------------------------------- slate plate: chains, brass frame, chalk_green face
    // The face is 1.0 m wide and 0.55 m tall (was 0.95 x 0.4) so the number plate can carry digits 0.45 m tall, readable from the field view.
    kit.detail(bx + 0.5, 4.15, z0 + 2.75, bx + 0.6, 5, z0 + 2.85, 'iron');
    kit.detail(bx + 2.4, 4.15, z0 + 2.75, bx + 2.5, 5, z0 + 2.85, 'iron');
    kit.detail(bx + 0.4, 2.9, z0 + 2.6, bx + 2.6, 4.15, z0 + 2.7, 'brass');
    kit.detail(bx + 0.5, 3.0, z0 + 2.7, bx + 2.5, 4.1, z0 + 2.9, 'chalk_green');
    kit.anchor(`sign${i}`, cx, 3.55, z0 + 2.9);

    // ---------------------------------------------------------- life: lanterns, a broom, a basket, hanging bunches
    if (i % 2 === 0) {
      kit.detail(cx - 0.04, 5.3, z0 + 1.46, cx + 0.04, 5.5, z0 + 1.54, 'iron');
      kit.lantern(cx, 4.85, z0 + 1.5);
    }
    if (i % 4 === 1) {
      // hanging strings of dried herbs under the awning
      kit.detail(bx + 0.4, 4.0, z0 + 1.8, bx + 0.5, 5.5, z0 + 1.9, 'rope');
      kit.detail(bx + 0.3, 3.6, z0 + 1.75, bx + 0.6, 4.0, z0 + 1.95, 'leaf_dark');
    }
    if (i % 4 === 2) {
      // a broom leaning on the partition
      kit.detail(bx + 2.5, 0, z0 + 2.15, bx + 2.62, 2.2, z0 + 2.27, 'plank');
      kit.detail(bx + 2.38, 0, z0 + 2.08, bx + 2.74, 0.55, z0 + 2.34, 'hay');
    }
    if (i % 4 === 3) {
      // a small barrel behind the counter
      kit.detail(bx + 0.3, 0, z0 + 1.3, bx + 1.0, 0.9, z0 + 2.0, 'plank_dark');
      kit.detail(bx + 0.27, 0.2, z0 + 1.27, bx + 1.03, 0.32, z0 + 2.03, 'iron');
      kit.detail(bx + 0.27, 0.6, z0 + 1.27, bx + 1.03, 0.72, z0 + 2.03, 'iron');
    }
  }

  // ---------------------------------------------------------- the cat's perch: top of booth 3's awning
  if (first <= 3 && last >= 3) kit.anchor('roof3', x0 + 9 + 1.5, 7, z0 + 0.5);
  kit.count('market stalls', last - first + 1);
}
