// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/buildings/boathouseJetty.js). Changes: D0, D25. To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse: the boathouse and its jetty (brief: shed 5 x 4 m, 4 m tall, plank_dark; jetty 7 m long out over the cloud sea with a hoist
// crane and a hanging skiff 3 m long). Blocks (0.5 m); +z south, +x east, y = 0 the first course above the ground.
//
// FOOTPRINT  shed 10 (x) x 8 (z) blocks centred on `at` (cells at.x-5 .. at.x+4, at.z-4 .. at.z+3), 9 blocks to the ridge (4.5 m with the roof, the walls
//            are 4 m); the jetty continues east from the shed: x at.x+5 .. at.x+18 (14 blocks = 7 m), z at.z-1 .. at.z+2 (4 blocks wide), deck at y -1,
//            on posts that reach 10 blocks down; the hoist stands on its end (x at.x+17), 11 blocks tall; the skiff hangs under the jib.
// ANCHORS (ABSOLUTE once added): boathouseDoor (the water-side doors, foot), jettyEnd (the end of the deck), skiff (the skiff's centre at rest),
//            hoistHook (the hook), boathouseLantern0/1.
// The doors are on the east, the water side; the skiff is drawn in blocks (rest pose); it can be lifted out later.

export function build(kit, at, opts = {}) {
  const X0 = at.x - 5;
  const Z0 = at.z - 4;
  const F = (u0, y0, v0, u1, y1, v1, c) => kit.fill(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c);
  const S = (u, y, v, c) => kit.set(X0 + u, y, Z0 + v, c);
  const D = (u0, y0, v0, u1, y1, v1, c, o) => kit.detail(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c, o);

  // ---- shed: stone sill, plank_dark walls, hollow, gable along z (ridge north-south) so the east side carries the doors. 8 blocks (4 m) tall in all
  F(0, -1, 0, 9, -1, 7, 'cobble');
  F(0, 0, 0, 9, 0, 7, 'stone');
  F(0, 1, 0, 9, 4, 7, 'plank_dark');
  F(1, 0, 1, 8, 4, 6, 'air');
  F(1, -1, 1, 8, -1, 6, 'wet_plank');
  for (const u of [0, 9]) for (const v of [0, 7]) F(u, 1, v, u, 4, v, 'timber');
  for (const v of [2, 5]) F(0, 1, v, 0, 4, v, 'timber');
  for (const u of [3, 6]) { F(u, 1, 0, u, 4, 0, 'timber'); F(u, 1, 7, u, 4, 7, 'timber'); }
  // roof: gable with ridge along z; eave y5 with a block of overhang, then two steps in to the ridge at y7
  const rows = [[5, -1, 10], [6, 1, 8], [7, 3, 6]];
  for (const [y, u0, u1] of rows) for (let v = -1; v <= 8; v++) F(u0, y, v, u1, y, v, y === 7 || v === -1 || v === 8 ? 'roof_slate_cap' : 'roof_terra');
  // gable infill at the north and south ends (dark planks) between the wall top and the roof edge, a small lit round vent in each
  for (const v of [0, 7]) { F(1, 5, v, 8, 5, v, 'plank_dark'); F(3, 6, v, 6, 6, v, 'plank_dark'); F(4, 6, v, 5, 6, v, 'lh_window'); }
  D(3.8, 5.9, 7.85, 6.2, 6.1, 8.2, 'timber');
  for (let v = 1; v <= 6; v += 2) { S(1, 6, v, 'roof_slate_cap'); S(8, 6, v, 'roof_slate_cap'); S(2, 5, v + 1, 'roof_slate_cap'); }
  D(4.2, 7.0, 2.5, 5.8, 7.6, 5.5, 'iron'); // ridge vent
  D(4.0, 7.6, 2.3, 6.0, 7.8, 5.7, 'roof_slate_cap');

  // ---- water-side doors (east wall u 9): two leaves with timber battens and iron straps, a lit lantern each side
  F(9, 1, 2, 9, 4, 5, 'door');
  F(9, 1, 3, 9, 4, 4, 'plank');
  D(9.9, 1.0, 2.0, 10.2, 4.0, 2.4, 'timber');
  D(9.9, 1.0, 3.8, 10.2, 4.0, 4.2, 'timber');
  D(9.9, 1.0, 5.6, 10.2, 4.0, 6.0, 'timber');
  for (const y of [1.8, 3.2]) D(9.95, y, 2.0, 10.15, y + 0.25, 6.0, 'iron');
  D(9.9, 4.0, 1.8, 10.3, 4.4, 6.2, 'iron');
  kit.lantern(X0 + 10.6, 3.6, Z0 + 1.2);
  kit.lantern(X0 + 10.6, 3.6, Z0 + 6.8);
  kit.anchor('boathouseLantern0', X0 + 10.6, 3.6, Z0 + 1.2);
  kit.anchor('boathouseLantern1', X0 + 10.6, 3.6, Z0 + 6.8);
  kit.anchor('boathouseDoor', X0 + 11, 0, Z0 + 4);
  // side windows (lit) and a small door on the south wall, a plank sill under each window
  F(2, 2, 7, 3, 3, 7, 'lh_window');
  D(1.6, 1.7, 7.4, 3.4, 2.0, 8.2, 'plank');
  F(6, 2, 7, 7, 3, 7, 'lh_window');
  D(5.6, 1.7, 7.4, 7.4, 2.0, 8.2, 'plank');
  F(4, 1, 7, 5, 3, 7, 'door');
  D(3.7, 1.0, 7.6, 5.3, 3.4, 8.0, 'timber');

  // ---- a stone slipway apron and the landing between shed and jetty
  F(10, -1, 2, 11, -1, 5, 'wet_plank');

  // ---- the jetty: u 10..23 (x at.x+5 .. at.x+18), z v 3..6 (4 wide), deck at y -1, posts down 10, cross braces
  const J0 = 10;
  const J1 = 23;
  for (let u = J0; u <= J1; u++) for (let v = 3; v <= 6; v++) S(u, -1, v, (u + v) % 2 ? 'wet_plank' : 'plank_dark');
  for (let u = J0; u <= J1; u += 3) {
    for (const v of [3, 6]) {
      F(u, -9, v, u, -2, v, 'timber');
      D(u - 0.05, -6.5, v - 0.1, u + 1.05, -6.3, v + 1.1, 'iron');
    }
    D(u + 0.3, -9, 3.5, u + 0.7, -2, 6.5, 'plank_dark'); // cross brace in the plane x = u
  }
  // rail posts and a rope rail on both sides
  for (let u = J0 + 1; u <= J1; u += 3) for (const v of [3, 6]) {
    D(u + 0.3, 0, v + 0.3, u + 0.7, 2.2, v + 0.7, 'timber');
    D(u + 0.2, 2.2, v + 0.2, u + 0.8, 2.4, v + 0.8, 'brass');
  }
  for (const v of [3, 6]) D(J0 + 1.3, 1.7, v + 0.4, J1 + 0.7, 1.85, v + 0.6, 'rope');
  // bollards and a lantern post at the end
  F(J0 + 4, 0, 4, J0 + 4, 0, 4, 'iron');
  D(J0 + 4.1, 0, 4.1, J0 + 4.9, 1.0, 4.9, 'brass');
  kit.anchor('jettyEnd', X0 + J1 + 1, -1, Z0 + 4.5);

  // ---- the hoist: a post at the end, a jib over the water, a rope, a pulley block; the skiff hangs 3 m long (6 blocks), 1.5 m wide
  const hx = J1 - 1;
  F(hx, 0, 6, hx, 10, 6, 'timber');
  D(hx - 0.1, 10, 5.9, hx + 1.1, 10.4, 7.1, 'iron');
  D(hx - 0.2, 0, 5.8, hx + 1.2, 0.4, 7.2, 'iron');
  D(hx + 0.4, 9.2, 6.4, hx + 3.8, 9.7, 6.6, 'timber'); // jib, out over the water, east
  D(hx + 0.4, 6.8, 6.4, hx + 0.6, 9.2, 6.6, 'timber'); // strut
  D(hx + 0.4, 7.0, 6.4, hx + 2.8, 9.2, 6.6, 'timber');
  D(hx + 3.7, 9.0, 6.35, hx + 4.1, 9.8, 6.65, 'iron'); // pulley
  D(hx + 3.85, 4.9, 6.45, hx + 3.95, 9.0, 6.55, 'rope');
  kit.anchor('hoistHook', X0 + hx + 3.9, 4.9, Z0 + 6.5);
  // the skiff, hanging from two ropes, stern to the shore: hull courses stepped, a thwart, an oar
  const sx = hx + 1.2;
  const sy = 1.2;
  const sz = 5.4;
  // D25: with opts.moving the skiff and its two slings are not baked: they go to opts.moving.skiff as { pivot, boxes } (absolute blocks)
  // so the world can bob it under the hook.
  const skiff = opts.moving ? { pivot: [X0 + hx + 3.9, 0, Z0 + 6.5], boxes: [] } : null;
  const SD = (u0, y0, v0, u1, y1, v1, c, o) => (skiff ? skiff.boxes.push([X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c, o && o.emissive ? 1 : 0]) : D(u0, y0, v0, u1, y1, v1, c, o));
  SD(sx, sy, sz, sx + 6.0, sy + 0.4, sz + 2.0, 'plank_dark');
  SD(sx - 0.3, sy + 0.4, sz - 0.2, sx + 6.4, sy + 0.9, sz + 2.2, 'plank_dark');
  SD(sx - 0.5, sy + 0.9, sz - 0.3, sx + 6.7, sy + 1.2, sz + 2.3, 'signal_red');
  SD(sx + 0.3, sy + 0.5, sz + 0.2, sx + 6.0, sy + 0.9, sz + 1.8, 'wet_plank');
  SD(sx + 2.8, sy + 0.9, sz + 0.1, sx + 3.2, sy + 1.05, sz + 1.9, 'plank');
  SD(sx + 6.7, sy + 0.9, sz + 0.6, sx + 7.2, sy + 1.4, sz + 1.6, 'signal_red'); // the lifted bow
  SD(sx + 1.0, sy + 1.0, sz + 0.3, sx + 4.8, sy + 1.12, sz + 0.45, 'timber'); // an oar along the side
  SD(sx + 1.0, sy + 1.2, sz + 0.9, sx + 1.4, sy + 2.2, sz + 1.3, 'iron'); // rowlock post / sling ring
  SD(hx + 3.9 - 0.05, 2.6, 6.4, hx + 3.9 + 0.05, 4.9, 6.6, 'rope');
  SD(sx + 1.2, 2.4, 6.05, sx + 1.3, 4.2, 6.9, 'rope');
  SD(sx + 4.6, 2.4, 6.05, sx + 4.7, 4.2, 6.9, 'rope');
  if (skiff) opts.moving.skiff = skiff;
  kit.anchor('skiff', X0 + sx + 3.3, sy + 0.5, Z0 + sz + 1);
  kit.count('boathouses');
  return { footprint: [10, 8], height: 14, jetty: [14, 4] };
}
