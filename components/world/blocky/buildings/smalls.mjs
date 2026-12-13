// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/smalls.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Small farm pieces for Home Farm: the watermill hut, the chicken coop with its run, the well, lamp posts
// and fence runs. One block = half a metre; y is up, the ground surface is y = 0; south is +z, east is +x.
// Each piece is centred on the block (x, z) it is given unless its comment says otherwise.

// ---------------------------------------------------------------- water wheel geometry
const WHEEL_R = 3.2;
const WHEEL_Y = 3.4;

// One of the wheel's 8 segments, in wheel-local coordinates: centre at the origin, wheel in the x-y plane,
// z from -0.6 to 0.6. The spoke points straight up; the paddle sits on the rim above it; the two rim chords
// (front face and back face) run from this segment's half-way angle to the next one's, so 8 segments turned by
// 45 degrees each close into an octagonal rim.
export function wheelSegment() {
  const half = WHEEL_R * Math.sin(Math.PI / 8) + 0.08; // chord half-length, a hair long so corners meet
  const chordTop = WHEEL_R * Math.cos(Math.PI / 8);
  return [
    [-0.15, 0.45, -0.3, 0.15, chordTop - 0.3, 0.3, 'timber'],
    [-half, chordTop - 0.38, -0.6, half, chordTop, -0.3, 'plank_dark'],
    [-half, chordTop - 0.38, 0.3, half, chordTop, 0.6, 'plank_dark'],
    [-0.14, chordTop - 0.6, -0.6, 0.14, WHEEL_R + 0.25, 0.6, 'plank'],
  ];
}

// Places a wheel-local box turned by `angle` about the wheel axis (z) at world centre (cx, cy, cz).
// Quarter turns stay exact boxes; the diagonal ones are drawn as a short run of small cubes along the
// box's long axis (preview only: the game spins real segment meshes).
function placeTurnedBox(kit, box, angle, cx, cy, cz) {
  const [x0, y0, z0, x1, y1, z1, color] = box;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rot = (px, py) => [px * c - py * s, px * s + py * c];
  const quarter = Math.abs(Math.round(angle / (Math.PI / 2)) * (Math.PI / 2) - angle) < 1e-6;
  if (quarter) {
    const [ax, ay] = rot(x0, y0);
    const [bx, by] = rot(x1, y1);
    kit.detail(cx + ax, cy + ay, cz + z0, cx + bx, cy + by, cz + z1, color);
    return;
  }
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  const wx = x1 - x0;
  const wy = y1 - y0;
  const along = wx >= wy ? [1, 0] : [0, 1];
  const len = Math.max(wx, wy);
  const thick = Math.min(wx, wy);
  const side = Math.max(0.35, thick * 1.3);
  const n = Math.max(1, Math.ceil(len / (side * 0.75)));
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : -len / 2 + side / 2 + ((len - side) * i) / (n - 1);
    const [px, py] = rot(mx + along[0] * t, my + along[1] * t);
    kit.detail(cx + px - side / 2, cy + py - side / 2, cz + z0, cx + px + side / 2, cy + py + side / 2, cz + z1, color);
  }
}

// ---------------------------------------------------------------- shared roof
// A stepped gable roof, ridge running east-west, over walls spanning blocks [x0..x1] x [z0..z1] whose top
// course is y = top. One block of overhang on every side; the gable ends are filled with `gable`.
function gableRoof(kit, x0, x1, z0, z1, top, gable) {
  const width = z1 - z0 + 1;
  const layers = Math.ceil(width / 2) + 1;
  for (let i = 0; i < layers; i++) {
    const y = top + 1 + i;
    const a = z0 - 1 + i; // north slope block
    const b = z1 + 1 - i; // south slope block
    if (a > b) break;
    for (let x = x0 - 1; x <= x1 + 1; x++) {
      const capRow = a + 1 >= b;
      const name = capRow ? 'roof_terra_cap' : 'roof_terra';
      kit.set(x, y, a, name);
      kit.set(x, y, b, name);
      if (!capRow) {
        kit.set(x, y, a + 1, 'roof_terra');
        kit.set(x, y, b - 1, 'roof_terra');
      }
    }
    for (let z = a + 2; z <= b - 2; z++) {
      kit.set(x0, y, z, gable);
      kit.set(x1, y, z, gable);
    }
  }
}

// ---------------------------------------------------------------- mill hut
// 7 x 7 blocks. Cobble plinth (2 courses), plank walls with timber corner posts, terracotta gable roof.
// Door on the west wall, window with shutters and a flower box on the east wall, wheel on the south wall.
export function millHut(kit, x, z, opts = {}) {
  const X0 = x - 3;
  const X1 = x + 3;
  const Z0 = z - 3;
  const Z1 = z + 3;
  kit.fill(X0, 0, Z0, X1, 1, Z1, 'cobble');
  kit.walls(X0, 2, Z0, X1, 6, Z1, 'plank');
  for (const [cx, cz] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) kit.fill(cx, 2, cz, cx, 6, cz, 'timber');
  gableRoof(kit, X0, X1, Z0, Z1, 6, 'plank');
  // timber sill beam where the stone plinth meets the boards, one notch proud
  kit.detail(X0 - 0.15, 1.85, Z0 - 0.15, X1 + 1.15, 2.15, Z1 + 1.15, 'timber');
  // loft window in the east gable
  kit.set(X1, 7, z, 'window');
  kit.detail(X1 + 1, 6.8, z - 0.25, X1 + 1.2, 8.25, z, 'cream');
  kit.detail(X1 + 1, 6.8, z + 1, X1 + 1.2, 8.25, z + 1.25, 'cream');
  kit.detail(X1 + 1, 6.75, z - 0.3, X1 + 1.3, 7, z + 1.3, 'cream');
  // weather vane on the east end of the ridge
  kit.detail(X1 + 0.4, 12, z + 0.4, X1 + 0.65, 13.6, z + 0.65, 'iron');
  kit.detail(X1 - 0.3, 13.1, z + 0.4, X1 + 1.3, 13.35, z + 0.65, 'iron');
  kit.detail(X1 + 1.0, 12.95, z + 0.35, X1 + 1.45, 13.5, z + 0.7, 'iron');

  // west door: 2 wide x 4 high, framed, three stone steps up from the lawn
  kit.fill(X0, 2, z - 1, X0, 5, z, 'door');
  kit.detail(X0 - 0.2, 2, z - 1.3, X0, 6.3, z - 1, 'timber');
  kit.detail(X0 - 0.2, 2, z + 1, X0, 6.3, z + 1.3, 'timber');
  kit.detail(X0 - 0.25, 6, z - 1.3, X0, 6.35, z + 1.3, 'timber');
  kit.detail(X0 - 2, 0, z - 1.2, X0, 0.67, z + 1.2, 'stone');
  kit.detail(X0 - 1.35, 0.67, z - 1.2, X0, 1.33, z + 1.2, 'stone');
  kit.detail(X0 - 0.7, 1.33, z - 1.2, X0, 2, z + 1.2, 'stone');

  // lantern on a bracket beside the door
  kit.detail(X0 - 1.1, 6.15, z + 1.75, X0, 6.4, z + 2.0, 'timber');
  kit.lantern(X0 - 0.85, 5.5, z + 1.87);

  // flour sacks by the steps
  kit.detail(X0 - 1.3, 0, z + 1.6, X0 - 0.4, 0.9, z + 2.4, 'cloth');
  kit.detail(X0 - 2.3, 0, z + 1.8, X0 - 1.4, 0.75, z + 2.6, 'cloth');

  // east window: 2 wide x 2 high, lit, cream frame, green shutters, flower box
  const fx = X1 + 1;
  kit.fill(X1, 3, z - 1, X1, 4, z, 'window');
  kit.detail(fx, 2.8, z - 1.25, fx + 0.2, 5.25, z - 1, 'cream');
  kit.detail(fx, 2.8, z + 1, fx + 0.2, 5.25, z + 1.25, 'cream');
  kit.detail(fx, 5, z - 1.25, fx + 0.25, 5.3, z + 1.25, 'cream');
  kit.detail(fx, 2.75, z - 1.35, fx + 0.35, 3, z + 1.35, 'cream');
  kit.detail(fx, 3, z - 2.05, fx + 0.15, 5, z - 1.3, 'shutter_green');
  kit.detail(fx, 3, z + 1.3, fx + 0.15, 5, z + 2.05, 'shutter_green');
  kit.detail(fx, 2.2, z - 1.1, fx + 0.5, 2.75, z + 1.1, 'plank_dark');
  for (let i = 0; i < 4; i++) kit.bit(fx + 0.25, 2.75, z - 0.75 + i * 0.5, 0.35, 0.35, 0.35, i % 2 ? 'flower_yellow' : 'flower_red', 0.5);

  // water race under the wheel: two blocks of water with a low cobble kerb
  if (opts.race !== false) {
    for (let bx = X0; bx <= X1 + 1; bx++) {
      kit.set(bx, -1, Z1 + 1, 'water');
      kit.set(bx, -1, Z1 + 2, 'water');
      kit.set(bx, -2, Z1 + 1, 'stone');
      kit.set(bx, -2, Z1 + 2, 'stone');
    }
    for (let bx = X0 - 1; bx <= X1 + 2; bx++) kit.set(bx, 0, Z1 + 3, 'cobble');
    for (const bx of [X0 - 1, X1 + 2]) {
      kit.set(bx, 0, Z1 + 1, 'cobble');
      kit.set(bx, 0, Z1 + 2, 'cobble');
    }
  }

  // wheel: axle stub from the south wall to the hub; anchor at the wheel centre
  const wx = x + 0.5;
  const wz = Z1 + 2;
  kit.detail(wx - 0.25, WHEEL_Y - 0.25, Z1 + 1, wx + 0.25, WHEEL_Y + 0.25, wz + 0.9, 'timber');
  kit.anchor('wheel', wx, WHEEL_Y, wz);
  if (opts.preview !== false) {
    kit.detail(wx - 0.5, WHEEL_Y - 0.5, wz - 0.7, wx + 0.5, WHEEL_Y + 0.5, wz + 0.7, 'iron');
    const seg = wheelSegment();
    for (let k = 0; k < 8; k++) for (const box of seg) placeTurnedBox(kit, box, (k * Math.PI) / 4, wx, WHEEL_Y, wz);
  }
  kit.count('mill hut');
  kit.count('water wheel');
}

// ---------------------------------------------------------------- fence run
// A straight fence between two ground points along x or along z (coordinates may be fractions). Timber posts
// every 3 blocks, two plank rails. opts.gate = [a, b] leaves a gap between those coordinates (along the
// run's axis) with taller gate posts. opts.height sets the post height (default 2.2).
export function fenceRun(kit, x0, z0, x1, z1, opts = {}) {
  const alongX = Math.abs(z1 - z0) < Math.abs(x1 - x0);
  const a = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
  const b = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
  const line = alongX ? z0 : x0;
  const h = opts.height ?? 2.2;
  const gate = opts.gate ? [Math.min(...opts.gate), Math.max(...opts.gate)] : null;
  const box = (p0, y0, q0, p1, y1, q1, color) => {
    if (alongX) kit.detail(p0, y0, q0, p1, y1, q1, color);
    else kit.detail(q0, y0, p0, q1, y1, p1, color);
  };
  const posts = [];
  for (let p = a; p < b - 0.75; p += 3) posts.push(p);
  posts.push(b);
  let stops = posts;
  if (gate) {
    stops = posts.filter((p) => p < gate[0] - 0.6 || p > gate[1] + 0.6);
    stops.push(gate[0], gate[1]);
    stops.sort((p, q) => p - q);
  }
  for (const p of stops) {
    const isGate = gate && (p === gate[0] || p === gate[1]);
    const ph = isGate ? h + 0.6 : h;
    box(p - 0.25, 0, line - 0.25, p + 0.25, ph, line + 0.25, 'timber');
    if (isGate) box(p - 0.35, ph, line - 0.35, p + 0.35, ph + 0.25, line + 0.35, 'timber');
  }
  for (let i = 0; i + 1 < stops.length; i++) {
    const p = stops[i];
    const q = stops[i + 1];
    if (gate && p === gate[0] && q === gate[1]) continue;
    for (const ry of [h * 0.36, h * 0.74]) box(p, ry, line - 0.13, q, ry + 0.3, line + 0.13, 'plank');
  }
  kit.count('fence runs');
}

// ---------------------------------------------------------------- coop
// 6 x 4 blocks on 2-block stilts, door in the south wall with a cleated ramp, three nest-box hatches on the
// east side, and a fenced run (8 x 6 blocks inside) to the south. Returns { yard: [x0, z0, x1, z1] }.
export function coop(kit, x, z) {
  const X0 = x - 3;
  const X1 = x + 2;
  const Z0 = z - 2;
  const Z1 = z + 1;
  // stilts
  for (const px of [X0 + 0.3, X1 + 0.7])
    for (const pz of [Z0 + 0.3, Z1 + 0.7]) kit.detail(px - 0.25, 0, pz - 0.25, px + 0.25, 2, pz + 0.25, 'timber');
  kit.fill(X0, 2, Z0, X1, 2, Z1, 'plank_dark');
  kit.walls(X0, 3, Z0, X1, 5, Z1, 'plank');
  for (const [cx, cz] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) kit.fill(cx, 3, cz, cx, 5, cz, 'timber');
  gableRoof(kit, X0, X1, Z0, Z1, 5, 'plank');

  // pop door + ramp down to the south
  const dx = x - 1;
  kit.fill(dx, 3, Z1, dx, 4, Z1, 'door');
  kit.detail(dx - 0.2, 3, Z1 + 1, dx, 5.2, Z1 + 1.15, 'cream');
  kit.detail(dx + 1, 3, Z1 + 1, dx + 1.2, 5.2, Z1 + 1.15, 'cream');
  kit.detail(dx - 0.2, 5, Z1 + 1, dx + 1.2, 5.25, Z1 + 1.2, 'cream');
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const zz = Z1 + 1 + (i * 4) / steps;
    const top = 3 - (i * 3) / steps;
    kit.detail(dx, top - 0.25, zz, dx + 1, top, zz + 4 / steps + 0.02, 'plank');
  }
  kit.anchor('coopDoor', dx + 0.5, 0, Z1 + 5.3);

  // nest boxes on the east side, three hatches
  kit.fill(X1 + 1, 3, Z0, X1 + 1, 3, Z1, 'plank_dark');
  kit.detail(X1 + 1, 4, Z0 - 0.15, X1 + 2.25, 4.3, Z1 + 1.15, 'roof_terra_cap');
  for (let i = 0; i < 3; i++) {
    const c = Z0 + 0.67 + i * 1.33;
    kit.detail(X1 + 2, 3.15, c - 0.45, X1 + 2.15, 3.85, c + 0.45, 'shutter_blue');
  }

  // run: inner rectangle in blocks, bare dirt, low fence with a gate on the south side
  const yard = [x - 4, Z1 + 1, x + 3, Z1 + 6];
  for (let bz = yard[1]; bz <= yard[3]; bz++) for (let bx = yard[0]; bx <= yard[2]; bx++) kit.set(bx, -1, bz, 'dirt');
  const fx0 = yard[0];
  const fx1 = yard[2] + 1;
  const fz0 = yard[1];
  const fz1 = yard[3] + 1;
  fenceRun(kit, fx0, fz0, fx0, fz1, { height: 2 });
  fenceRun(kit, fx1, fz0, fx1, fz1, { height: 2 });
  fenceRun(kit, fx0, fz1, fx1, fz1, { height: 2, gate: [x - 1, x + 1] });
  fenceRun(kit, fx0, fz0, X0, fz0, { height: 2 });
  fenceRun(kit, X1 + 1, fz0, fx1, fz0, { height: 2 });

  // three hens and a feed trough
  const hens = [[x + 1.6, Z1 + 3.2, 1], [x + 2.4, Z1 + 4.6, -1], [x - 2.6, Z1 + 4.2, 1]];
  for (const [hx, hz, f] of hens) {
    kit.detail(hx - 0.35, 0, hz - 0.25, hx + 0.35, 0.55, hz + 0.25, 'white');
    kit.detail(hx + f * 0.25 - 0.15, 0.45, hz - 0.15, hx + f * 0.25 + 0.15, 0.8, hz + 0.15, 'white');
    kit.detail(hx + f * 0.25 - 0.13, 0.8, hz - 0.13, hx + f * 0.25 + 0.13, 0.95, hz + 0.13, 'flower_red');
  }
  kit.detail(x - 3.6, 0, Z1 + 2, x - 2.4, 0.45, Z1 + 3.5, 'plank_dark');
  kit.detail(x - 3.45, 0.45, Z1 + 2.15, x - 2.55, 0.55, Z1 + 3.35, 'wheat');
  kit.count('coop');
  return { yard };
}

// ---------------------------------------------------------------- well
// A round stone well (6 blocks across), water inside, two posts, a small terracotta roof, a winch with a
// crank, and a bucket on a rope. Centred on the corner between blocks, at (x, z).
export function well(kit, x, z) {
  kit.cyl(x, z, 0, 0, 2.6, 'cobble', { hollow: true });
  kit.cyl(x, z, 1, 1, 2.6, 'stone', { hollow: true });
  kit.fill(x - 1, -1, z - 1, x, 0, z, 'water');
  for (const px of [x - 2.5, x + 2.5]) kit.detail(px - 0.25, 2, z - 0.25, px + 0.25, 5, z + 0.25, 'timber');
  for (let bx = x - 3; bx <= x + 2; bx++) {
    kit.set(bx, 5, z - 2, 'roof_terra');
    kit.set(bx, 5, z + 1, 'roof_terra');
    kit.set(bx, 6, z - 1, 'roof_terra_cap');
    kit.set(bx, 6, z, 'roof_terra_cap');
  }
  for (const bx of [x - 3, x + 2]) {
    kit.set(bx, 5, z - 1, 'plank');
    kit.set(bx, 5, z, 'plank');
  }
  // winch, crank, rope, bucket
  kit.detail(x - 2.25, 3.6, z - 0.2, x + 2.25, 4.0, z + 0.2, 'timber');
  kit.detail(x - 0.45, 3.5, z - 0.3, x + 0.45, 4.1, z + 0.3, 'rope');
  kit.detail(x + 2.75, 3.68, z - 0.13, x + 3.25, 3.93, z + 0.13, 'iron');
  kit.detail(x + 3.0, 3.25, z - 0.13, x + 3.25, 3.93, z + 0.13, 'iron');
  kit.detail(x - 0.13, 3.0, z - 0.13, x + 0.13, 3.5, z + 0.13, 'rope');
  kit.detail(x - 0.45, 2.1, z - 0.45, x + 0.45, 2.75, z + 0.45, 'plank');
  kit.detail(x - 0.5, 2.75, z - 0.5, x + 0.5, 3.0, z + 0.5, 'iron');
  // a spare bucket on the ground and a few flowers by the south side
  kit.detail(x + 2.7, 0, z + 1.9, x + 3.5, 0.6, z + 2.7, 'plank');
  kit.detail(x + 2.65, 0.6, z + 1.85, x + 3.55, 0.85, z + 2.75, 'iron');
  const f = ['flower_pink', 'flower_cream', 'flower_pink'];
  for (let i = 0; i < 3; i++) kit.bit(x - 1.4 + i * 0.9, 0, z + 3.3, 0.35, 0.45, 0.35, f[i], 0.6);
  kit.count('well');
}

// ---------------------------------------------------------------- lamp post
// Cobble foot, a 5-block timber post, a short arm, and a hanging lantern. dir picks the arm's side
// ('e', 'w', 's', 'n'; default 'e'). Returns the lantern's centre [x, y, z].
export function lampPost(kit, x, z, dir = 'e') {
  const [ux, uz] = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[dir] || [1, 0];
  const cx = x + 0.5;
  const cz = z + 0.5;
  kit.set(x, 0, z, 'cobble');
  kit.detail(cx - 0.2, 1, cz - 0.2, cx + 0.2, 6, cz + 0.2, 'timber');
  kit.detail(cx - 0.3, 6, cz - 0.3, cx + 0.3, 6.25, cz + 0.3, 'timber');
  const reach = 1.5;
  const ax0 = Math.min(cx, cx + ux * reach) - (ux ? 0 : 0.15);
  const ax1 = Math.max(cx, cx + ux * reach) + (ux ? 0 : 0.15);
  const az0 = Math.min(cz, cz + uz * reach) - (uz ? 0 : 0.15);
  const az1 = Math.max(cz, cz + uz * reach) + (uz ? 0 : 0.15);
  kit.detail(ax0, 5.55, az0, ax1, 5.85, az1, 'timber');
  // knee brace: two small steps under the arm
  kit.detail(cx + ux * 0.2 - 0.15, 5.25, cz + uz * 0.2 - 0.15, cx + ux * 0.5 + 0.15, 5.55, cz + uz * 0.5 + 0.15, 'timber');
  const lx = cx + ux * (reach - 0.25);
  const lz = cz + uz * (reach - 0.25);
  kit.detail(lx - 0.125, 5.1, lz - 0.125, lx + 0.125, 5.55, lz + 0.125, 'iron');
  const ly = 5.1 - 0.65;
  kit.lantern(lx, ly, lz);
  kit.count('lamp posts');
  return [lx, ly, lz];
}

// ---------------------------------------------------------------- picture layout
export function build(kit, at) {
  const { x, z } = at;
  millHut(kit, x - 11, z - 7);
  coop(kit, x + 9, z - 9);
  well(kit, x, z + 5);
  lampPost(kit, x - 1, z - 8, 'w');
  lampPost(kit, x - 7, z + 9, 'e');
  lampPost(kit, x + 13, z + 1, 'e');
  fenceRun(kit, x - 18, z + 11, x + 8, z + 11, { gate: [x - 6, x - 3] });
  fenceRun(kit, x - 18, z + 2, x - 18, z + 11);
}
