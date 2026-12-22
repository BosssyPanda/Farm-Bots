// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/buildings/keeperCottage.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse: the keeper's cottage (brief: 6 x 5 m, 1.5 storeys, stone base, plaster walls, slate roof, chimney with smoke, porch
// lantern, 3 window boxes). Blocks (0.5 m); +z south, +x east, y = 0 the first course above the ground.
//
// FOOTPRINT  12 (x) x 10 (z) blocks, centred on `at` the way every building script is (cells at.x-6 .. at.x+5, at.z-5 .. at.z+4); the
//            roof overhangs the walls by one block on every side, the porch fills the south 2 rows. HEIGHT 12 blocks (6 m) with the chimney
//            (the roof ridge is 11 blocks = 5.5 m, the brief's slate roof 5.5 m).
// ANCHORS (relative to at, ABSOLUTE once added to kit.anchors):  chimney_cottage (centre of the chimney mouth, for the smoke),
//            cottageDoor (foot of the door, outside), cottageHook (the keeper skin's hook beside the door), cottageLantern0/1 (wall lanterns).
// Walls: ground floor y0..5 (stone base y0..1, plaster y2..5), roof y6..10 as a gable along x, gable ends in plaster with a round window.

export function build(kit, at, opts = {}) {
  const X0 = at.x - 6;
  const Z0 = at.z - 5;
  const F = (u0, y0, v0, u1, y1, v1, c) => kit.fill(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c);
  const S = (u, y, v, c) => kit.set(X0 + u, y, Z0 + v, c);
  const D = (u0, y0, v0, u1, y1, v1, c, o) => kit.detail(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c, o);

  // ---- foundation and walls: body u 1..10, v 1..7
  F(1, -1, 1, 10, -1, 7, 'cobble');
  F(1, 0, 1, 10, 1, 7, 'stone');
  for (let u = 1; u <= 10; u++) for (const v of [1, 7]) if ((u + v) % 3 === 0) S(u, 0, v, 'cobble');
  F(1, 2, 1, 10, 5, 7, 'plaster');
  // hollow inside so the lit windows have a back
  F(2, 0, 2, 9, 5, 6, 'air');
  F(2, -1, 2, 9, -1, 6, 'plank');
  // timber frame: corner posts and string courses
  for (const [u, v] of [[1, 1], [10, 1], [1, 7], [10, 7]]) F(u, 2, v, u, 5, v, 'timber');
  for (let u = 1; u <= 10; u++) { S(u, 2, 7, 'timber'); S(u, 2, 1, 'timber'); }
  for (let v = 1; v <= 7; v++) { S(1, 2, v, 'timber'); S(10, 2, v, 'timber'); }
  for (const u of [4, 7]) F(u, 3, 7, u, 4, 7, 'timber');

  // ---- roof: gable along x, ridge y10, one block of overhang all round; the two end columns are dark trim
  const rows = [[6, 0, 8], [7, 1, 7], [8, 2, 6], [9, 3, 5], [10, 4, 4]];
  for (const [y, v0, v1] of rows) {
    for (let u = 0; u <= 11; u++) {
      const edge = u === 0 || u === 11;
      F(u, y, v0, u, y, v1, edge || y === 10 ? 'roof_slate_cap' : 'roof_slate');
    }
  }
  // gable ends: plaster infill under the roof's end columns and a lit round window in each
  for (const u of [1, 10]) {
    for (const [y, v0, v1] of rows) if (y < 10) F(u, y, v0 + 1, u, y, v1 - 1, 'plaster');
    F(u, 7, 3, u, 8, 5, 'plank_dark');
    F(u, 7, 4, u, 8, 4, 'lh_window');
  }
  // roof relief: a dormer on the south slope with its own roof, a skylight on the north, a few darker slates
  F(5, 7, 6, 6, 8, 6, 'plaster');
  F(5, 7, 7, 6, 7, 7, 'plaster');
  F(5, 8, 7, 6, 8, 7, 'lh_window');
  D(4.6, 9.0, 5.7, 7.4, 9.3, 8.0, 'roof_slate_cap');
  D(4.8, 9.3, 6.0, 7.2, 9.6, 7.6, 'roof_slate_cap');
  F(7, 8, 1, 8, 8, 1, 'lh_window');
  for (let u = 2; u <= 9; u += 3) { S(u, 7, 7, 'roof_slate_cap'); S(u + 1, 8, 6, 'roof_slate_cap'); S(u, 7, 1, 'roof_slate_cap'); }

  // ---- chimney at the east end, on the north slope, brick with a cap
  F(8, 6, 3, 9, 11, 4, 'brick');
  D(7.8, 11, 2.8, 10.2, 11.35, 5.2, 'stone');
  kit.anchor('chimney_cottage', X0 + 9, 11.8, Z0 + 4);

  // ---- door and porch (south, two rows deep)
  F(5, 0, 7, 6, 3, 7, 'door');
  F(5, 4, 7, 6, 4, 7, 'timber');
  F(4, 0, 7, 4, 4, 7, 'timber');
  F(7, 0, 7, 7, 4, 7, 'timber');
  F(4, -1, 8, 7, -1, 9, 'wet_plank');
  F(3, -1, 9, 8, -1, 9, 'cobble');
  for (const u of [4, 7]) F(u, 0, 9, u, 3, 9, 'timber');
  for (let u = 3; u <= 8; u++) F(u, 4, 8, u, 4, 9, 'roof_slate');
  D(2.8, 4.9, 7.9, 9.2, 5.0, 10.1, 'roof_slate_cap');
  D(3, 4.0, 9.0, 9, 4.3, 10.0, 'timber');
  kit.lantern(X0 + 5.0, 3.0, Z0 + 8.5);
  kit.anchor('cottageLantern0', X0 + 5.0, 3.0, Z0 + 8.5);
  kit.lantern(X0 + 11.2, 3.6, Z0 + 4.5);
  kit.anchor('cottageLantern1', X0 + 11.2, 3.6, Z0 + 4.5);
  D(10.95, 3.6, 4.35, 11.2, 3.9, 4.65, 'iron');
  kit.anchor('cottageDoor', X0 + 6, 0, Z0 + 10);

  // ---- windows with shutters on the south wall, two with boxes; a third box on the east window
  for (const u of [2, 8]) {
    F(u, 3, 7, u + 1, 4, 7, 'lh_window');
    D(u - 0.5, 3.0, 7.7, u, 4.0, 8.15, 'shutter_blue');
    D(u + 2, 3.0, 7.7, u + 2.5, 4.0, 8.15, 'shutter_blue');
    D(u - 0.1, 2.5, 7.9, u + 2.1, 3.0, 8.5, 'plank_dark');
    D(u, 3.0, 8.0, u + 2, 3.5, 8.4, 'leaf');
    D(u + 0.3, 3.4, 8.1, u + 0.8, 3.7, 8.35, 'flower_cream');
    D(u + 1.2, 3.4, 8.1, u + 1.7, 3.7, 8.35, 'flower_red');
    D(u - 0.15, 2.9, 7.55, u + 2.15, 3.0, 8.0, 'timber');
  }
  F(10, 3, 3, 10, 4, 3, 'lh_window');
  D(10.0, 2.5, 2.9, 11.0, 3.0, 4.2, 'plank_dark');
  D(10.0, 3.0, 3.0, 10.7, 3.4, 4.0, 'leaf');
  F(1, 3, 3, 1, 4, 3, 'lh_window');
  D(0.3, 2.9, 2.9, 1.0, 3.0, 4.2, 'timber');

  // ---- the keeper's skin on a hook beside the door: a brown jumper and a small brass lantern
  D(7.9, 3.2, 8.2, 8.1, 3.4, 8.45, 'brass');
  D(7.65, 2.3, 8.2, 8.35, 3.2, 8.35, 'hair_brown');
  D(7.4, 2.7, 8.2, 7.65, 3.2, 8.35, 'hair_brown');
  D(8.35, 2.7, 8.2, 8.6, 3.2, 8.35, 'hair_brown');
  kit.anchor('cottageHook', X0 + 8, 3.0, Z0 + 8);

  // ---- a woodstack against the west wall, under the eave
  for (let y = 0; y < 3; y++) F(0, y, 3, 0, y, 5, y % 2 ? 'log_end' : 'log');
  D(-0.1, 3.0, 2.9, 1.1, 3.2, 5.1, 'plank_dark');
  kit.count('cottages');
  return { footprint: [12, 10], height: 12 };
}
