// Ported as written from the founder-approved look sample (look-samples commit 587a904, blocky/islands/harbor/buildings/netloft.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// The Net Loft of Harbor Warehouse (island 3): a tarred timber shed on a pier-stone footing, a steep slate roof with a
// hoist gable (hayloft hatch + hoist beam), nets draped from the eaves over the south wall, a drying rack in front
// and a small fish rack beside it. Blue hour: two wall lanterns and one lit window.
// One block = 0.5 m. y = 0 is the first course above the ground. +z is south (the front), +x is east.
//
// FOOTPRINT (measured by previews/harbor/measure.mjs, everything solid or detailed): 10 blocks (x) x 8 blocks (z) x 10 blocks
//   (y 0..9, top at 10.0). Cells x = at.x-5 .. at.x+4, z = at.z-4 .. at.z+3 (edges at.x-5..at.x+5, at.z-4..at.z+4).
//   The shed itself is x -4..3, z -3..0 (8 x 4 cells). The roof covers x -5..4 and z -4..0 (one block of verge to the
//   west and east, one block of overhang to the north, a 0.4-block eave board to the south). The yard south of the shed
//   (z 1..3) holds the drying rack and the small fish rack; the 1-block yards west (x=-5) and east (x=4) hold clutter.
// All numbers below are RELATIVE to at (the file adds at). Absolute anchors are written with kit.anchor.
// ANCHORS (relative to at):
//   door     (1.5, 0, 2.0)    ground point in front of the double door
//   netTop   (-2.0, 4.2, 2.5) top of the big drape: the crossbar of the drying rack
//   rack     (-2.0, 0, 2.5)   centre of the drying rack (on the ground)
//   lantern0 (-0.5, 6.6, 1.45) beside the hayloft hatch (west cheek of the hoist gable), lantern1 (3.5, 3.0, 1.45) east of
//            the door (centres of the glowing cube). A lantern west of the door would be hidden by the rack's crossbar.
// MOVABLE PARTS: none. Nets, floats, hoist rope and fish are static blocks and thin boxes.
// COLOURS: pier_stone, plank_dark, timber, plank, roof_slate, roof_slate_cap, rope, container_mustard, crane_orange,
//   container_teal, iron, metal, cloth, cloth_red, window, hay, ink, crate. No colour substituted.


// The preview and the game sort boxes by their near corner, so a long thin box can be painted under a block that
// stands beside it. Details longer than 1.2 blocks are cut into one-block pieces (as Market's guildhall does).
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

// A small keg: an octagon cut from five boxes that never overlap, stacked in bands (stave, hoop, stave, hoop, stave).
function kegBand(kit, X, Z, cx, cz, y0, y1, r, color) {
  const a = r * 0.6;
  const d = (x0, z0, x1, z1) => kit.detail(X + cx + x0, y0, Z + cz + z0, X + cx + x1, y1, Z + cz + z1, color);
  d(-a, -r, a, -a);
  d(-r, -a, -a, a);
  d(-a, -a, a, a);
  d(-a, a, a, r);
  d(a, -a, r, a);
}

export function build(rawKit, at) {
  const kit = splitDetails(rawKit);
  const X = at.x;
  const Z = at.z;
  // relative helpers
  const set = (x, y, z, c) => kit.set(X + x, y, Z + z, c);
  const fill = (x0, y0, z0, x1, y1, z1, c) => kit.fill(X + x0, y0, Z + z0, X + x1, y1, Z + z1, c);
  const det = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(X + x0, y0, Z + z0, X + x1, y1, Z + z1, c, o);

  const keg = (cx, cz, r) => {
    const h = r * 2.1;
    kegBand(kit, X, Z, cx, cz, 0, h * 0.15, r * 0.9, 'plank_dark');
    kegBand(kit, X, Z, cx, cz, h * 0.15, h * 0.28, r * 1.0, 'iron');
    kegBand(kit, X, Z, cx, cz, h * 0.28, h * 0.72, r * 0.98, 'plank_dark');
    kegBand(kit, X, Z, cx, cz, h * 0.72, h * 0.85, r * 1.0, 'iron');
    kegBand(kit, X, Z, cx, cz, h * 0.85, h, r * 0.9, 'plank_dark');
    kit.detail(X + cx - r * 0.55, h, Z + cz - r * 0.55, X + cx + r * 0.55, h + 0.05, Z + cz + r * 0.55, 'plank');
  };
  const SX0 = -4; // shed west cell
  const SX1 = 3; // shed east cell (its face is at x = 4.0)
  const SZ0 = -3; // shed north cell
  const SZ1 = 0; // shed south cell (its face is at z = 1.0)
  const ZF = SZ1 + 1; // z of the south wall plane
  const XE = SX1 + 1; // x of the east wall plane
  const XW = SX0; // x of the west wall plane

  // ------------------------------------------------------------ footing, walls
  fill(SX0, 0, SZ0, SX1, 0, SZ1, 'pier_stone'); // footing course (floor too)
  kit.walls(X + SX0, 1, Z + SZ0, X + SX1, 4, Z + SZ1, 'plank_dark');
  kit.walls(X + SX0, 4, Z + SZ0, X + SX1, 4, Z + SZ1, 'timber'); // wall plate under the roof
  for (const [cx, cz] of [[SX0, SZ0], [SX0, SZ1], [SX1, SZ0], [SX1, SZ1]]) fill(cx, 1, cz, cx, 4, cz, 'timber'); // corner posts
  // a proud pier-stone skirt along the south, north, west and east footing
  det(XW, 0, ZF, XE, 0.55, ZF + 0.2, 'pier_stone');
  det(XW, 0, SZ0 - 0.2, XE, 0.55, SZ0, 'pier_stone');
  det(XW - 0.2, 0, SZ0, XW, 0.55, ZF, 'pier_stone');
  det(XE, 0, SZ0, XE + 0.2, 0.55, ZF, 'pier_stone');

  // ------------------------------------------------------------ the big double door, set back half a block
  const D0 = 0; // door west cell; the door is cells 0..2, 3 blocks wide, 4 tall
  const D1 = 3; // door east edge
  for (let x = D0; x < D1; x++) for (let y = 0; y <= 3; y++) set(x, y, SZ1, 'air');
  det(D0, 0, SZ1 + 0.45, D1, 4, SZ1 + 0.95, 'plank'); // the leaves
  det(D0 - 0.3, 0, ZF, D0, 4.25, ZF + 0.25, 'timber'); // jamb frame and lintel standing proud
  det(D1, 0, ZF, D1 + 0.3, 4.25, ZF + 0.25, 'timber');
  det(D0 - 0.3, 4, ZF, D1 + 0.3, 4.35, ZF + 0.3, 'timber');
  det(D0 - 0.1, 0, ZF - 0.5, D1 + 0.1, 0.25, ZF + 0.9, 'pier_stone'); // threshold slab
  const dm = (D0 + D1) / 2; // the seam
  for (const [a0, b0] of [[D0 + 0.05, dm - 0.1], [dm + 0.1, D1 - 0.05]]) {
    det(a0, 0.6, SZ1 + 0.93, b0, 0.85, SZ1 + 1.05, 'iron'); // strap hinges
    det(a0, 2.7, SZ1 + 0.93, b0, 2.95, SZ1 + 1.05, 'iron');
  }
  det(dm - 0.06, 0.05, SZ1 + 0.93, dm + 0.06, 3.95, SZ1 + 1.03, 'iron');
  det(dm - 0.3, 1.4, SZ1 + 0.93, dm - 0.12, 1.8, SZ1 + 1.12, 'brass'); // pull rings
  det(dm + 0.12, 1.4, SZ1 + 0.93, dm + 0.3, 1.8, SZ1 + 1.12, 'brass');
  for (const bx of [D0 + 0.5, D1 - 0.5]) det(bx - 0.06, 0.1, SZ1 + 0.93, bx + 0.06, 3.9, SZ1 + 1.0, 'plank_dark'); // battens

  // ------------------------------------------------------------ the lit window with a teal shutter
  const W0 = -3; // window cells -3..-2, y 2..3
  for (const x of [W0, W0 + 1]) for (const y of [2, 3]) set(x, y, SZ1, 'window');
  det(W0 - 0.15, 1.75, ZF, W0 + 2.15, 2.0, ZF + 0.3, 'timber'); // sill (a little wider)
  det(W0 - 0.1, 4.0, ZF, W0 + 2.1, 4.2, ZF + 0.25, 'timber'); // head
  det(W0 - 0.1, 2.0, ZF, W0 + 0.1, 4.0, ZF + 0.2, 'timber');
  det(W0 + 1.9, 2.0, ZF, W0 + 2.1, 4.0, ZF + 0.2, 'timber');
  det(W0 + 0.94, 2.0, ZF, W0 + 1.06, 4.0, ZF + 0.16, 'timber'); // mullion
  det(W0, 2.95, ZF, W0 + 2, 3.05, ZF + 0.16, 'timber'); // transom
  det(W0 - 0.95, 2.0, ZF, W0 - 0.15, 4.0, ZF + 0.14, 'container_teal'); // shutter, open flat against the wall
  det(W0 - 0.58, 2.2, ZF + 0.14, W0 - 0.5, 3.8, ZF + 0.2, 'plank_dark'); // shutter board
  det(W0 - 0.05, 1.4, ZF, W0 + 2.05, 1.75, ZF + 0.5, 'plank_dark'); // flower box under the window
  det(W0, 1.75, ZF + 0.1, W0 + 2, 2.0, ZF + 0.45, 'leaf_dark');
  for (const fx of [W0 + 0.3, W0 + 0.9, W0 + 1.5]) kit.bit(X + fx, 2.0, Z + ZF + 0.3, 0.2, 0.25, 0.2, 'flower_cream', 1);

  // ------------------------------------------------------------ timber studs and a sill rail on the south face
  for (const sx of [-2.9, -0.95]) det(sx, 0.5, ZF, sx + 0.15, 4, ZF + 0.12, 'timber');
  det(D1 + 0.35, 0.5, ZF, D1 + 0.5, 4, ZF + 0.12, 'timber');
  det(XW, 0.55, ZF, XE, 0.75, ZF + 0.14, 'timber');

  // ------------------------------------------------------------ the two wall lanterns
  // lantern1 hangs on the east jamb of the door; lantern0 hangs beside the hayloft hatch on the west cheek of the hoist
  // gable (the drying rack and its crossbar would hide any lantern west of the door, seen from the south).
  det(D1 + 0.5 - 0.07, 3.2, ZF, D1 + 0.5 + 0.07, 3.3, ZF + 0.5, 'iron'); // arm
  det(D1 + 0.5 - 0.07, 3.55, ZF, D1 + 0.5 + 0.07, 3.65, ZF + 0.12, 'iron');
  kit.lantern(X + D1 + 0.5, 3.0, Z + 1.45);
  kit.anchor('lantern1', X + D1 + 0.5, 3.0, Z + 1.45);
  det(-0.57, 6.75, ZF, -0.43, 6.85, ZF + 0.5, 'iron'); // arm
  det(-0.57, 7.3, ZF, -0.43, 7.4, ZF + 0.12, 'iron');
  kit.lantern(X - 0.5, 6.6, Z + 1.45);
  kit.anchor('lantern0', X - 0.5, 6.6, Z + 1.45);

  // ------------------------------------------------------------ the steep slate roof
  // Profile across z (top block index): 0:5 (south eave, flush with the wall), -1:7, -2:9 (ridge), -3:7, -4:5 (north
  // overhang). Verge columns (x = -5 and 4) are tarred boards with a barge cap. Slate courses alternate light and dark by row; staggered tile joints are thin strips.
  const profile = { 0: 5, '-1': 7, '-2': 9, '-3': 7, '-4': 5 };
    for (let x = SX0 - 1; x <= SX1 + 1; x++) {
    const verge = x === SX0 - 1 || x === SX1 + 1;
    for (const zs of Object.keys(profile)) {
      const z = Number(zs);
      const top = profile[zs];
      for (let y = 5; y <= top; y++) {
        let c = verge ? 'plank_dark' : y % 2 ? 'pigeon_dark' : 'roof_slate'; // slate courses, light and dark
        if (verge && y === top) c = 'roof_slate_cap'; // barge board
        if (!verge && top === 9 && y === 9) c = 'roof_slate_cap'; // ridge cap
        if (!verge && (z === 0 || z === -4)) c = 'roof_slate_cap'; // eave rows
        set(x, y, z, c);
      }
    }
  }
  // staggered tile joints on the south risers (rows y 6-7 at z = 0, row y 8 at z = -1; the ridge cap stays plain), clear of the hoist gable
  for (let y = 6; y <= 8; y++) {
    for (let x = SX0; x <= SX1 + 1; x++) {
      const xp = x + (y % 2 ? 0.5 : 0);
      if (xp > -1.2 && xp < 3.2) continue;
      if (xp < SX0 || xp > SX1 + 1) continue;
      const zp = y <= 7 ? 0.0 : -1.0;
      det(xp - 0.03, y, zp, xp + 0.03, y + 1, zp + 0.06, 'roof_slate_cap');
    }
  }
  // the roof sits on timber purlin ends under the verges
  for (const px of [SX0 - 0.9, SX1 + 1.4]) for (const pz of [-3.7, -2.2, -0.7]) det(px, 4.45, pz, px + 0.5, 5.0, pz + 0.3, 'timber');
  // south eave board and drip edge: 0.4 block out from the wall, with rafter tails
  det(SX0 - 1, 4.45, ZF, SX1 + 2, 5.0, ZF + 0.4, 'timber');
  det(SX0 - 1, 5.0, ZF, SX1 + 2, 5.3, ZF + 0.46, 'roof_slate_cap');
  det(SX0 - 1, 4.45, SZ0 - 1, SX1 + 2, 5.0, SZ0 - 0.85, 'timber');
  for (let x = SX0 - 1; x <= SX1; x += 2) {
    det(x + 0.35, 4.1, ZF, x + 0.65, 4.5, ZF + 0.4, 'timber');
    det(x + 0.35, 4.1, SZ0 - 1, x + 0.65, 4.5, SZ0 - 0.6, 'timber');
  }
  // a stone chimney with an iron cap on the north slope (the tar-pot flue)
  fill(-2, 8, -3, -2, 8, -3, 'pier_stone');
  det(-1.9, 9.0, -2.9, -1.1, 9.55, -2.1, 'pier_stone');
  det(-2.05, 9.55, -3.05, -0.95, 9.8, -1.95, 'iron');

  // ------------------------------------------------------------ the hoist gable (hayloft hatch + hoist beam), over the door
  // x -1..3 (centre cell 1), z -1..0, standing on the south eave. Column tops: -1:7, 0:8, 1:9, 2:8, 3:7. z=0 is the
  // plank face (flush with the wall, z = 1.0), z=-1 the slate behind it.
  const dormTop = { '-1': 7, 0: 8, 1: 9, 2: 8, 3: 7 };
  for (const xs of Object.keys(dormTop)) {
    const x = Number(xs);
    const top = dormTop[xs];
    const side = x === -1 || x === 3;
    for (let y = 6; y <= top; y++) set(x, y, 0, y === top && !side ? 'roof_slate_cap' : 'plank_dark');
    for (let y = 8; y <= top; y++) set(x, y, -1, y === top ? 'roof_slate' : 'plank_dark');
  }
  // the hatch: 3 wide x 2 tall, open, with hay inside
  for (let x = 0; x <= 2; x++) for (let y = 6; y <= 7; y++) {
    set(x, y, 0, 'air');
    set(x, y, -1, 'ink');
  }
  for (const [hx, hy] of [[0, 6], [1, 6], [2, 6], [1, 7]]) set(hx, hy, -1, 'hay');
  det(0.0, 6.0, 0.4, 1.0, 6.5, 1.0, 'hay'); // a bale sitting in the hatch
  // hatch frame and sill
  det(-0.2, 5.95, ZF, 3.2, 6.15, ZF + 0.25, 'timber');
  det(-0.2, 8.0, ZF, 3.2, 8.2, ZF + 0.25, 'timber');
  det(-0.2, 6.15, ZF, 0.0, 8.0, ZF + 0.2, 'timber');
  det(3.0, 6.15, ZF, 3.2, 8.0, ZF + 0.2, 'timber');
  // hatch leaves folded back against the face, with hinges
  det(-0.9, 6.3, ZF, -0.22, 7.9, ZF + 0.14, 'plank');
  det(3.22, 6.3, ZF, 3.9, 7.9, ZF + 0.14, 'plank');
  det(-0.9, 6.6, ZF + 0.14, -0.22, 6.75, ZF + 0.2, 'iron');
  det(3.22, 6.6, ZF + 0.14, 3.9, 6.75, ZF + 0.2, 'iron');
  // a barge board along the east gable edge (the west cheek carries the lantern)
  det(3, 7.0, ZF, 4, 7.35, ZF + 0.2, 'timber');
  // the hoist beam: out of the gable above the hatch, a pulley at its tip, rope, hook and a bundle
  const hb = 1.5; // beam centre x
  det(hb - 0.3, 8.35, ZF, hb + 0.3, 8.85, 4.0, 'timber');
  det(hb - 0.3, 8.0, ZF, hb + 0.3, 8.35, ZF + 0.45, 'timber'); // knee under the beam root
  det(hb - 0.5, 8.05, 3.45, hb + 0.5, 8.45, 4.0, 'iron'); // pulley block
  det(hb - 0.08, 5.75, 3.68, hb + 0.08, 8.05, 3.8, 'rope'); // rope
  det(hb - 0.2, 5.4, 3.55, hb + 0.2, 5.75, 4.0, 'iron'); // hook
  det(hb - 0.4, 4.7, 3.4, hb + 0.4, 5.4, 4.0, 'rope'); // a sling of net
  det(hb - 0.25, 5.0, 3.55, hb + 0.25, 5.2, 3.95, 'container_mustard');

  // ------------------------------------------------------------ nets draped from the eaves over the south face
  const NZ = ZF + 0.12; // the net sheet sits just off the wall
  const mesh = (xa, xb, topY, botFn, phase, z0 = NZ, th = 0.2, color = 'rope') => {
    for (let xi = xa; xi < xb; xi++) {
      const bot = botFn(xi + 0.5);
      for (let yi = Math.max(0, Math.ceil(bot - 1e-6)); yi < topY; yi++) if (((xi + yi + phase) & 1) === 0) det(xi, yi, z0, xi + 1, yi + 1, z0 + th, color);
    }
  };
  // swag A: hangs from the west corner in a long diagonal swoop, clear of the window
  const botA = (x) => 5 - 4.4 * Math.pow(Math.max(0, 1 - (x + 4) / 1.7), 1.2);
  mesh(-4, -2, 5, botA, 0, NZ + 0.14);
  // a string of cork floats along the south eave over the door, on a rope (no net over the door itself)
  det(D0 + 0.3, 4.28, ZF + 0.55, D1 + 0.7, 4.36, ZF + 0.63, 'rope');
  [0.2, 0.9, 1.6, 2.3, 3.0, 3.7].forEach((fx, i) => det(fx - 0.2, 4.0, ZF + 0.43, fx + 0.2, 4.5, ZF + 0.83, i % 2 ? 'crane_orange' : 'container_mustard'));
  // cork floats along the top of swag A, and lead weights on its hem
  [[-3.5, 4.55], [-2.5, 4.6]].forEach(([fx, fy], i) => det(fx - 0.22, fy - 0.2, NZ + 0.22, fx + 0.22, fy + 0.24, NZ + 0.68, i % 2 ? 'crane_orange' : 'container_mustard'));
  for (const wx of [-3.8, -3.3]) {
    const by = Math.max(0.4, botA(wx) - 0.05);
    det(wx - 0.14, by - 0.25, NZ + 0.16, wx + 0.14, by + 0.05, NZ + 0.46, 'iron');
  }
  // east end wall: a net hung from the eave over the end, seen from the east
  for (let zi = -3; zi <= 0; zi++) {
    const bot = 5 - 3.2 * Math.max(0, 1 - (zi + 3 + 0.5) / 4.0) ** 1.1;
    for (let yi = Math.max(0, Math.ceil(bot - 1e-6)); yi < 5; yi++) if ((zi + yi) % 2 === 0) det(XE, yi, zi, XE + 0.22, yi + 1, zi + 1, 'rope');
  }
  det(XE, 4.55, -2.7, XE + 0.5, 5.0, -2.2, 'container_mustard');
  det(XE, 4.55, -0.9, XE + 0.5, 5.0, -0.4, 'crane_orange');

  // ------------------------------------------------------------ the drying rack: two posts, a crossbar, a net over it
  const RZ = 2; // the rack's row (cells z = 2)
  for (const px of [-5, -2]) {
    fill(px, 0, RZ, px, 2, RZ, 'timber');
    set(px, 0, RZ, 'pier_stone'); // stone foot
  }
  fill(-5, 3, RZ, 0, 3, RZ, 'timber'); // crossbar, 6 blocks = the 3-block door + 3; its east end reaches past the post
  set(-4, 2, RZ, 'timber');
  set(-3, 2, RZ, 'timber'); // gussets
  // net draped over the bar: a top sheet along the whole bar, and a heap of net hanging at the west end
  for (let xi = -5; xi < 1; xi++) if ((xi + RZ) % 2 === 0 || xi === -5 || xi === 0) det(xi, 4.0, RZ, xi + 1, 4.2, RZ + 1, 'rope');
  const botF = (x) => 2.9 - 1.6 * Math.sin((Math.PI * (x + 5)) / 3.4);
  mesh(-5, -1, 4, botF, 0, RZ + 1, 0.22);
  const botBk = (x) => 3.3 - 1.1 * Math.sin((Math.PI * (x + 5)) / 3.4);
  mesh(-5, -1, 4, botBk, 1, RZ - 0.22, 0.22);
  // a few loose loops of net over the east end of the bar
  for (const [lx, ly] of [[-0.5, 2.9], [0.5, 3.1]]) det(lx - 0.12, ly, RZ + 1.0, lx + 0.12, 4.0, RZ + 1.22, 'rope');
  // floats on the bar's top edge and weights along the hem
  [[-4.5, 'container_mustard'], [-3.5, 'crane_orange'], [-2.5, 'container_mustard'], [-1.5, 'crane_orange'], [-0.5, 'container_mustard']].forEach(([fx, c], i) => {
    det(fx - 0.2, 4.2, RZ + 0.3, fx + 0.2, 4.6, RZ + 0.7, c);
    if (i < 4) {
      const hy = botF(fx);
      if (fx < -1.9 && i !== 2) det(fx - 0.14, hy - 0.28, RZ + 1.0, fx + 0.14, hy + 0.04, RZ + 1.3, 'iron');
    }
  });
  kit.anchor('rack', X - 2.0, 0, Z + 2.5);
  kit.anchor('netTop', X - 2.0, 4.2, Z + 2.5);

  // ------------------------------------------------------------ the small fish rack, in the front strip
  const FZ = 3.3;
  det(1.5, 0, FZ, 1.75, 2.3, FZ + 0.25, 'timber');
  det(4.75, 0, FZ, 5.0, 2.3, FZ + 0.25, 'timber');
  det(1.4, 2.3, FZ - 0.05, 5.0, 2.55, FZ + 0.3, 'timber');
  [2.0, 2.55, 3.1, 3.65, 4.2].forEach((fx, i) => {
    const top = 2.3 - (i % 2) * 0.1;
    det(fx - 0.02, top - 0.12, FZ + 0.1, fx + 0.02, 2.3, FZ + 0.14, 'rope'); // string
    det(fx - 0.18, top - 0.3, FZ - 0.05, fx + 0.18, top - 0.12, FZ + 0.3, 'cloth'); // tail fin
    det(fx - 0.22, top - 1.05, FZ - 0.07, fx + 0.22, top - 0.3, FZ + 0.32, 'metal'); // body
    det(fx - 0.22, top - 1.4, FZ - 0.07, fx + 0.22, top - 1.05, FZ + 0.32, 'cloth'); // head
    det(fx - 0.12, top - 1.3, FZ + 0.32, fx - 0.04, top - 1.2, FZ + 0.37, 'ink'); // eye
    det(fx - 0.22, top - 0.9, FZ + 0.32, fx + 0.22, top - 0.8, FZ + 0.36, 'cloth_red'); // gill stripe
  });

  // ------------------------------------------------------------ yard: barrel, bench, rope coil, floats
  keg(4.4, 1.75, 0.55);
  keg(4.45, 2.65, 0.45);
  // bench under the window
  det(W0 + 0.05, 0.45, 1.15, W0 + 1.95, 0.65, 1.75, 'plank');
  det(W0 + 0.15, 0, 1.2, W0 + 0.35, 0.45, 1.7, 'timber');
  det(W0 + 1.65, 0, 1.2, W0 + 1.85, 0.45, 1.7, 'timber');
  // coil of rope: a flat square ring, two courses
  for (const [cy0, cy1, r] of [[0, 0.2, 0.45], [0.2, 0.38, 0.36]]) {
    const cx = -4.45;
    const cz = 1.5;
    det(cx - r, cy0, cz - r, cx + r, cy1, cz - r + 0.2, 'rope');
    det(cx - r, cy0, cz + r - 0.2, cx + r, cy1, cz + r, 'rope');
    det(cx - r, cy0, cz - r + 0.2, cx - r + 0.2, cy1, cz + r - 0.2, 'rope');
    det(cx + r - 0.2, cy0, cz - r + 0.2, cx + r, cy1, cz + r - 0.2, 'rope');
  }
  // a pile of floats in the east yard
  [[4.55, 0, 3.4, 'container_mustard'], [4.05, 0, 3.5, 'crane_orange'], [4.3, 0, 3.0, 'container_mustard'], [4.3, 0.5, 3.3, 'crane_orange']].forEach(([fx, fy, fz, c]) => {
    det(fx - 0.22, fy, fz - 0.22, fx + 0.22, fy + 0.45, fz + 0.22, c);
  });

  // ------------------------------------------------------------ east and west ends, north wall
  // east: a side door, and a framed dark loft hatch cut into the verge board (blocks, flush with the footprint edge)
  det(XE, 1.0, -2.3, XE + 0.18, 3.7, -0.7, 'timber');
  det(XE, 1.1, -2.2, XE + 0.22, 3.6, -0.8, 'plank');
  det(XE, 3.0, -1.6, XE + 0.3, 3.3, -1.4, 'iron');
  for (const vx of [SX1 + 1, SX0 - 1]) {
    for (const y of [5, 6]) for (const z of [-2, -1]) set(vx, y, z, 'ink');
    for (const y of [5, 6]) for (const z of [-3]) set(vx, y, z, 'timber');
    for (const z of [-2, -1]) set(vx, 7, z, 'timber');
  }
  // west: knee braces on the wall under the verge
  det(XW - 0.2, 1.0, -2.8, XW, 3.9, -2.55, 'timber');
  det(XW - 0.2, 1.0, -0.55, XW, 3.9, -0.3, 'timber');
  // west and north: studs and a cross brace for relief
  det(XW - 0.2, 3.7, -2.8, XW, 4.0, -0.3, 'timber');
  for (const sx of [-3.4, -1.6, 0.4, 2.2]) det(sx, 0.5, SZ0 - 0.15, sx + 0.18, 4.0, SZ0, 'timber');
  det(-3.4, 0.5, SZ0 - 0.15, 2.38, 0.7, SZ0, 'timber');
  // north: a small shuttered window
  det(-1.0, 1.8, SZ0 - 0.2, 0.2, 3.2, SZ0, 'timber');
  det(-0.85, 1.95, SZ0 - 0.24, 0.05, 3.05, SZ0, 'ink');
  det(-1.0, 1.8, SZ0 - 0.35, -0.45, 3.2, SZ0 - 0.2, 'container_teal');
  det(-0.3, 1.8, SZ0 - 0.35, 0.2, 3.2, SZ0 - 0.2, 'container_teal');

  kit.anchor('door', X + 1.5, 0, Z + 2.0);
}
