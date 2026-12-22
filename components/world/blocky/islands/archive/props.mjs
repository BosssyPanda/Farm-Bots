// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/props.js). Changes: D0, D27 (inkBarrel drops its unused `opts` parameter, for the zero-warning lint; the plan still passes it). To re-sync: copy the file again and re-apply the named changes.
// Archive Tower's own small props (island 05). Each takes (kit, x, z, opts): x, z = the west-north cell of its footprint (blocks),
// the footprint is stated in the comment (x wide, z deep, blocks tall). All stand on y = 0. Free boxes (details) only for thin things.

import { tealLantern } from './lib.mjs';

const BOOKS = ['book_green', 'book_blue', 'oxblood', 'ink_blue', 'brass', 'patina'];
const mod = (a, n) => ((a % n) + n) % n;

// 1 x 1 x 6.3: stone foot, thin brass post with two collars, a teal glass lantern in a brass cage (kit.tealGlows).
export function lampPost(kit, x, z) {
  const cx = x + 0.5;
  const cz = z + 0.5;
  kit.set(x, 0, z, 'stone');
  kit.detail(cx - 0.17, 1, cz - 0.17, cx + 0.17, 4.5, cz + 0.17, 'brass');
  kit.detail(cx - 0.28, 1, cz - 0.28, cx + 0.28, 1.35, cz + 0.28, 'brass');
  kit.detail(cx - 0.26, 3.3, cz - 0.26, cx + 0.26, 3.6, cz + 0.26, 'brass');
  tealLantern(kit, cx, 5.1, cz);
  kit.detail(cx - 0.12, 5.75, cz - 0.12, cx + 0.12, 6.3, cz + 0.12, 'brass');
  kit.count('lamp posts');
  return [cx, 5.1, cz];
}

// 2 x 2 x 2.4: a leaning pile of ledgers, each book one flat box, alternating spine colours, a ribbon.
export function ledgerStack(kit, x, z, opts = {}) {
  const n = opts.n ?? 4;
  const turn = opts.turn ?? 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.55 + mod(i * 37 + x, 3) * 0.08;
    const off = (mod(i + turn, 3) - 1) * 0.16;
    const col = BOOKS[mod(i + x + z + turn, BOOKS.length)];
    kit.detail(x + 0.12 + off, y, z + 0.18 - off, x + 1.9 + off, y + h, z + 1.82 - off, col);
    kit.detail(x + 0.18 + off, y + 0.08, z + 0.1 - off, x + 1.84 + off, y + h - 0.08, z + 0.2 - off, 'parchment'); // the page edges toward the viewer
    y += h;
  }
  kit.detail(x + 0.6, y, z + 0.5, x + 1.3, y + 0.1, z + 1.4, 'parchment');
  kit.detail(x + 0.9, y + 0.1, z + 0.7, x + 1.0, y + 0.2, z + 1.2, 'oxblood');
  kit.count('ledger stacks');
}

// 2 x 2 x 3: an ink barrel, staves, two iron bands, a brimming ink top and one drip down the side.
export function inkBarrel(kit, x, z) {
  const cx = x + 1;
  const cz = z + 1;
  kit.cyl(cx, cz, 0, 2, 0.98, 'plank_dark');
  kit.cyl(cx, cz, 3, 3, 0.8, 'ink_blue');
  for (const y of [0.55, 2.0]) kit.detail(cx - 1.03, y, cz - 1.03, cx + 1.03, y + 0.2, cz + 1.03, 'iron');
  kit.detail(cx - 0.12, 0.7, cz + 0.98, cx + 0.12, 2.9, cz + 1.12, 'ink_blue');
  kit.detail(cx - 0.18, 0.55, cz + 0.98, cx + 0.18, 0.75, cz + 1.2, 'ink_glint');
  kit.count('ink barrels');
}

// 2 x 2 x 3.2: a filing cabinet, three drawer fronts with brass pulls and label cards.
export function filingCabinet(kit, x, z, opts = {}) {
  kit.fill(x, 0, z, x + 1, 2, z + 1, opts.colour || 'strata_slate');
  const face = opts.face === 'E' ? 'E' : 'S';
  for (let i = 0; i < 3; i++) {
    const y = 0.15 + i * 0.95;
    if (face === 'S') {
      kit.detail(x + 0.1, y, z + 2, x + 1.9, y + 0.82, z + 2.14, 'iron');
      kit.detail(x + 0.65, y + 0.52, z + 2.14, x + 1.35, y + 0.62, z + 2.24, 'brass');
      kit.detail(x + 0.55, y + 0.12, z + 2.14, x + 1.45, y + 0.34, z + 2.2, 'parchment');
    } else {
      kit.detail(x + 2, y, z + 0.1, x + 2.14, y + 0.82, z + 1.9, 'iron');
      kit.detail(x + 2.14, y + 0.52, z + 0.65, x + 2.24, y + 0.62, z + 1.35, 'brass');
      kit.detail(x + 2.14, y + 0.12, z + 0.55, x + 2.2, y + 0.34, z + 1.45, 'parchment');
    }
  }
  kit.detail(x - 0.06, 3, z - 0.06, x + 2.06, 3.2, z + 2.06, 'iron');
  kit.count('filing cabinets');
}

// 5 x 1 x 2: a plank bench on two stone ends. opts.along 'x' (default) or 'z'.
export function bench(kit, x, z, opts = {}) {
  const alongZ = opts.along === 'z';
  const L = 5;
  const cell = (i) => (alongZ ? [x, z + i] : [x + i, z]);
  for (const i of [0, L - 1]) { const [a, b] = cell(i); kit.set(a, 0, b, 'stone'); }
  for (let i = 0; i < L; i++) { const [a, b] = cell(i); kit.detail(a, 1, b, a + 1, 1.35, b + 1, 'plank'); }
  const [bx, bz] = cell(0);
  if (alongZ) kit.detail(bx - 0.05, 1.35, bz, bx + 0.2, 2.4, bz + L, 'plank_dark');
  else kit.detail(bx, 1.35, bz - 0.05, bx + L, 2.4, bz + 0.2, 'plank_dark');
  kit.count('benches');
}

// 4 x 1 x 6: a notice board on two posts, pinned parchment notes and a small oxblood notice.
export function noticeBoard(kit, x, z) {
  kit.detail(x + 0.2, 0, z + 0.3, x + 0.55, 5.2, z + 0.7, 'timber');
  kit.detail(x + 3.45, 0, z + 0.3, x + 3.8, 5.2, z + 0.7, 'timber');
  kit.detail(x, 2.4, z + 0.25, x + 4, 5.6, z + 0.75, 'plank_dark');
  kit.detail(x - 0.1, 5.6, z + 0.15, x + 4.1, 6, z + 0.85, 'roof_slate_cap');
  const notes = [[0.3, 3.7, 1.1, 1.8, 'parchment'], [1.6, 3.0, 2.3, 3.9, 'parchment'], [2.6, 3.6, 3.5, 4.8, 'parchment'], [0.5, 2.7, 1.2, 3.4, 'oxblood'], [3.1, 2.7, 3.6, 3.4, 'parchment']];
  for (const [a, b, c, d, col] of notes) kit.detail(x + a, b, z + 0.75, x + c, d, z + 0.85, col);
  for (const [a, b] of [[0.7, 4.6], [2.0, 3.8], [3.0, 4.7]]) kit.detail(x + a, b - 0.05, z + 0.85, x + a + 0.12, b + 0.07, z + 0.92, 'ink_blue');
  kit.count('notice boards');
}

// 1 x 1 x 4: a post mailbox, oxblood box, brass flag.
export function mailbox(kit, x, z) {
  kit.detail(x + 0.4, 0, z + 0.4, x + 0.6, 2.4, z + 0.6, 'timber');
  kit.detail(x - 0.2, 2.4, z + 0.1, x + 1.2, 3.4, z + 0.95, 'oxblood');
  kit.detail(x - 0.2, 3.4, z + 0.18, x + 1.2, 3.55, z + 0.88, 'oxblood');
  kit.detail(x + 0.2, 2.6, z + 0.95, x + 0.8, 3.0, z + 1.02, 'parchment');
  kit.detail(x + 1.2, 2.8, z + 0.45, x + 1.32, 3.9, z + 0.55, 'brass');
  kit.detail(x + 1.2, 3.7, z + 0.2, x + 1.65, 3.95, z + 0.55, 'brass');
  kit.count('mailboxes');
}

// 4 x 2 x 2.4: a one-wheel barrow of rolled scrolls.
export function scrollBarrow(kit, x, z, opts = {}) {
  kit.detail(x + 1.0, 0.8, z + 0.3, x + 3.6, 1.0, z + 1.7, 'plank_dark');
  kit.detail(x + 1.0, 1.0, z + 0.3, x + 3.6, 1.7, z + 0.45, 'plank');
  kit.detail(x + 1.0, 1.0, z + 1.55, x + 3.6, 1.7, z + 1.7, 'plank');
  kit.detail(x + 3.45, 1.0, z + 0.3, x + 3.6, 1.7, z + 1.7, 'plank');
  kit.cyl(x + 0.6, z + 1, 0, 1, 0.52, 'iron'); // wheel
  kit.detail(x + 0.0, 0.9, z + 0.3, x + 1.0, 1.05, z + 0.4, 'plank_dark');
  kit.detail(x + 0.0, 0.9, z + 1.6, x + 1.0, 1.05, z + 1.7, 'plank_dark');
  kit.detail(x + 3.6, 0.0, z + 0.4, x + 3.75, 0.9, z + 0.55, 'plank_dark');
  kit.detail(x + 3.6, 0.0, z + 1.45, x + 3.75, 0.9, z + 1.6, 'plank_dark');
  for (let i = 0; i < 5; i++) {
    const zz = z + 0.55 + (i % 3) * 0.38;
    const yy = 1.0 + Math.floor(i / 3) * 0.42;
    kit.detail(x + 1.3 + (i % 2) * 0.2, yy, zz, x + 3.3 - (i % 2) * 0.2, yy + 0.36, zz + 0.34, i === 1 ? 'cream' : 'parchment');
    kit.detail(x + 1.25 + (i % 2) * 0.2, yy + 0.06, zz + 0.05, x + 1.4 + (i % 2) * 0.2, yy + 0.3, zz + 0.29, 'oxblood');
  }
  void opts;
  kit.count('scroll barrows');
}

// 5 x 3 x 3: a two-shelf book cart on two wheels, spines in six colours.
export function bookCart(kit, x, z) {
  kit.detail(x + 0.3, 0.5, z + 0.3, x + 4.7, 0.7, z + 2.7, 'plank_dark');
  kit.detail(x + 0.3, 1.9, z + 0.3, x + 4.7, 2.05, z + 2.7, 'plank_dark');
  for (const px of [0.3, 4.6]) for (const pz of [0.3, 2.55]) kit.detail(x + px, 0.5, z + pz, x + px + 0.15, 2.9, z + pz + 0.15, 'timber');
  kit.detail(x + 0.3, 0.7, z + 0.3, x + 4.7, 1.9, z + 0.4, 'plank');
  kit.cyl(x + 0.9, z + 1.5, 0, 1, 0.5, 'iron');
  kit.cyl(x + 4.1, z + 1.5, 0, 1, 0.5, 'iron');
  kit.detail(x + 0.9, 0.4, z + 0.4, x + 1.0, 0.55, z + 2.6, 'iron');
  kit.detail(x + 4.1, 0.4, z + 0.4, x + 4.2, 0.55, z + 2.6, 'iron');
  kit.detail(x + 0.1, 0.55, z + 1.4, x + 0.45, 0.65, z + 1.6, 'iron'); // handle
  kit.detail(x - 0.4, 0.6, z + 1.35, x + 0.1, 0.7, z + 1.65, 'iron');
  let cx = x + 0.55;
  for (let i = 0; i < 9; i++) {
    const w = 0.34 + ((i * 7) % 3) * 0.08;
    const h = 0.75 + ((i * 5) % 4) * 0.08;
    kit.detail(cx, 0.7, z + 0.45, cx + w, 0.7 + h, z + 1.9, BOOKS[i % BOOKS.length]);
    cx += w + 0.03;
  }
  cx = x + 0.6;
  for (let i = 0; i < 8; i++) {
    const w = 0.36 + ((i * 3) % 3) * 0.09;
    kit.detail(cx, 2.05, z + 1.0, cx + w, 2.05 + 0.7 + ((i * 3) % 4) * 0.08, z + 2.5, BOOKS[(i + 3) % BOOKS.length]);
    cx += w + 0.03;
  }
  kit.count('book carts');
}

// 3 x 3 x 3.4: a fenced ginkgo planter, a low stone ring with a small ginkgo shrub of gold bits.
export function ginkgoPlanter(kit, x, z) {
  kit.fill(x, 0, z, x + 2, 0, z + 2, 'stone');
  kit.fill(x + 1, 0, z + 1, x + 1, 0, z + 1, 'dirt');
  kit.detail(x + 1.4, 1, z + 1.4, x + 1.6, 3, z + 1.6, 'log');
  kit.blob(x + 1.5, 3.2, z + 1.5, 1.7, 'ginkgo_gold', { ry: 1.0 });
  kit.count('planters');
}

// 4 x 2 x 2: a low hedge row of cypress green with a bright band (used along the path edges).
export function hedgeRow(kit, x, z, len = 6) {
  kit.fill(x, 0, z, x + len - 1, 1, z + 1, 'cypress');
  for (let i = 0; i < len; i++) kit.set(x + i, 2, z + ((i * 7) % 2), 'cypress');
  kit.count('hedges');
}
