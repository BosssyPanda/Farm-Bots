// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/buildings/outbuildings.js). Changes: D0, D25. To re-sync: copy the file again and re-apply the named changes.
// Signal Lighthouse: the radio mast with its flag line, the foghorn shed and the lamp workshop (brief section 3). Blocks (0.5 m); +z south,
// +x east, y = 0 the first course above the ground. Each function is build(kit, at, opts) with `at` the block the footprint is centred on
// (a w x d footprint covers at.x - floor(w/2) .. at.x + w - 1 - floor(w/2), the same in z).
//
//   mast(kit, at)      FOOTPRINT 4 x 4 blocks (the lattice base), 18 tall to the strobes (9 m); the 6 signal flags (2 x 2 blocks, 1 x 1 m) stream from the
//                      east face of the mast and reach 4 blocks past the footprint. ANCHORS mastStrobe0, mastStrobe1 (the two teal strobes), mastLantern.
//   foghorn(kit, at)   FOOTPRINT 8 x 8, 8 tall (4 m) with the brass horn bell on the roof (1.5 m, on the south-east corner, it rises 3 blocks above
//                      the 8: height measured 11). ANCHORS foghornBell (the horn's mouth, for the mist ring), foghornLantern.
//   workshop(kit, at)  FOOTPRINT 10 x 8, 9 tall (4.5 m): navy walls, a wide south window with the 12 spare lamps on racks, a lantern. ANCHORS workshopLantern, workshopDoor.

export function mast(kit, at, opts = {}) {
  const X0 = at.x - 2;
  const Z0 = at.z - 2;
  const D = (u0, y0, v0, u1, y1, v1, c, o) => kit.detail(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c, o);
  const F = (u0, y0, v0, u1, y1, v1, c) => kit.fill(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c);
  // plinth: a cobble pad with a hut base
  F(0, 0, 0, 3, 1, 3, 'cobble');
  F(1, 2, 1, 2, 2, 2, 'stone');
  // four tapering legs (thin iron boxes) and cross braces every three blocks
  const H = 17;
  const half = (y) => 1.55 - (y / H) * 0.95; // leg offset from the axis: 1.55 at the foot, 0.6 at the top
  const cx = 2;
  const cz = 2;
  for (let y = 2; y < H; y++) {
    const h0 = half(y);
    const h1 = half(y + 1);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x0 = cx + sx * h0;
      const z0 = cz + sz * h0;
      const x1 = cx + sx * h1;
      const z1 = cz + sz * h1;
      D(Math.min(x0, x1) - 0.14, y, Math.min(z0, z1) - 0.14, Math.max(x0, x1) + 0.14, y + 1, Math.max(z0, z1) + 0.14, 'iron');
    }
  }
  for (let y = 3; y < H; y += 3) {
    const h = half(y);
    D(cx - h, y, cz - h - 0.06, cx + h, y + 0.2, cz - h + 0.06, 'metal'); // four rungs
    D(cx - h, y, cz + h - 0.06, cx + h, y + 0.2, cz + h + 0.06, 'metal');
    D(cx - h - 0.06, y, cz - h, cx - h + 0.06, y + 0.2, cz + h, 'metal');
    D(cx + h - 0.06, y, cz - h, cx + h + 0.06, y + 0.2, cz + h, 'metal');
    // a diagonal brace on the south face
    const hn = half(y + 3);
    D(cx - h, y, cz + h - 0.05, cx - hn + (hn - h) * 0 , y + 3, cz + h + 0.05, 'metal');
  }
  // top: a platform, an antenna whip, the two teal strobes
  D(cx - 0.9, H, cz - 0.9, cx + 0.9, H + 0.25, cz + 0.9, 'iron');
  D(cx - 0.06, H + 0.25, cz - 0.06, cx + 0.06, H + 1.6, cz + 0.06, 'metal');
  for (const [sx, k] of [[-0.55, 0], [0.55, 1]]) {
    D(cx + sx - 0.22, H + 0.25, cz - 0.22, cx + sx + 0.22, H + 0.75, cz + 0.22, 'teal_glow', { emissive: 1 });
    D(cx + sx - 0.28, H + 0.75, cz - 0.28, cx + sx + 0.28, H + 0.9, cz + 0.28, 'iron');
    kit.anchor(`mastStrobe${k}`, X0 + cx + sx, H + 0.5, Z0 + cz);
    kit.glows.push([X0 + cx + sx, H + 0.5, Z0 + cz]);
  }
  kit.light(X0 + cx, H, Z0 + cz, 9);
  // the flag line: a halyard down the east face and six flags 2 x 2 blocks streaming east, alternating colours
  const flags = ['cloth_red', 'cloth', 'cloth_blue', 'cloth', 'cloth_red', 'cloth_blue'];
  D(cx + 1.0, 2.2, cz + 0.8, cx + 1.06, H - 0.4, cz + 0.86, 'rope');
  // D25: with opts.moving the six flags are not baked: each goes to opts.moving.flags as { pivot, boxes } (absolute blocks, the pivot on the
  // halyard side) so the world can flutter it.
  flags.forEach((c, i) => {
    const y = H - 2.8 - i * 2.1;
    const hh = half(y);
    const flutter = (i % 2) * 0.35;
    const x0 = cx + hh + 0.1;
    const flag = opts.moving ? { pivot: [X0 + x0, y, Z0 + cz + 0.75], boxes: [] } : null;
    const FD = (u0, y0, v0, u1, y1, v1, colour) => (flag ? flag.boxes.push([X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, colour, 0]) : D(u0, y0, v0, u1, y1, v1, colour));
    FD(x0, y, cz + 0.7 + flutter * 0.2, x0 + 2.0, y + 1.0, cz + 0.8 + flutter * 0.2, c); // upper half, flat
    FD(x0 + 0.4, y - 1.0, cz + 0.7 + flutter, x0 + 2.0, y, cz + 0.8 + flutter, c); // lower half, caught by the wind
    if (i === 2) FD(x0 + 0.5, y - 0.6, cz + 0.62 + flutter, x0 + 1.3, y - 0.1, cz + 0.66 + flutter, 'white'); // a stripe
    if (flag) opts.moving.flags.push(flag);
  });
  kit.lantern(X0 + 0.9, 3.4, Z0 + 4.15);
  kit.anchor('mastLantern', X0 + 0.9, 3.4, Z0 + 4.15);
  D(X0 - X0 + 0.7, 2.9, 3.9, 1.1, 3.0, 4.4, 'iron');
  kit.count('masts');
  return { footprint: [4, 4], height: 18 };
}

export function foghorn(kit, at) {
  const X0 = at.x - 4;
  const Z0 = at.z - 4;
  const F = (u0, y0, v0, u1, y1, v1, c) => kit.fill(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c);
  const S = (u, y, v, c) => kit.set(X0 + u, y, Z0 + v, c);
  const D = (u0, y0, v0, u1, y1, v1, c, o) => kit.detail(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c, o);
  F(0, -1, 0, 7, -1, 7, 'cobble');
  F(0, 0, 0, 7, 1, 7, 'stone');
  F(0, 2, 0, 7, 6, 7, 'brick');
  F(1, 0, 1, 6, 6, 6, 'air');
  F(1, -1, 1, 6, -1, 6, 'plank');
  for (const [u, v] of [[0, 0], [7, 0], [0, 7], [7, 7]]) F(u, 2, v, u, 6, v, 'stone');
  for (let u = 1; u <= 6; u++) { S(u, 4, 7, u % 2 ? 'brick' : 'stone'); S(u, 4, 0, u % 2 ? 'brick' : 'stone'); }
  // roof: a mono-pitch of slate falling to the north, y7 high at the south: 3 rows
  for (let v = 0; v <= 7; v++) { const y = 7 - (v >= 5 ? 0 : v >= 3 ? 0 : 0); F(0, y, v, 7, y, v, v % 2 ? 'roof_slate' : 'roof_slate_cap'); }
  F(0, 7, 0, 7, 7, 7, 'roof_slate');
  D(-0.3, 7.0, -0.3, 7.3, 7.25, 7.3, 'roof_slate_cap');
  // door on the south: iron-studded, with a lit window beside it
  F(2, 0, 7, 3, 3, 7, 'door');
  D(1.7, 0, 7.5, 3.3, 3.4, 7.9, 'timber');
  F(5, 3, 7, 5, 4, 7, 'lh_window');
  D(4.7, 2.8, 7.4, 5.3, 3.0, 8.0, 'plank');
  kit.lantern(X0 + 4.0, 3.9, Z0 + 8.4);
  D(X0 - X0 + 3.8, 3.9, 8.0, 4.2, 4.6, 8.3, 'iron');
  kit.anchor('foghornLantern', X0 + 4.0, 3.9, Z0 + 8.4);
  // the horn bell: a brass trumpet on a bracket at the south-east corner of the roof, mouth pointing south-east; 1.5 m long
  D(5.0, 7.25, 4.5, 6.4, 7.5, 6.5, 'iron'); // base plate
  D(5.4, 7.5, 5.0, 6.0, 8.3, 5.6, 'brass');
  D(5.2, 8.3, 5.2, 6.2, 9.0, 6.2, 'brass');
  D(5.0, 9.0, 5.4, 6.4, 9.8, 7.0, 'brass');
  D(4.6, 9.5, 5.9, 6.8, 10.5, 7.8, 'brass');
  D(4.9, 9.8, 6.9, 6.5, 10.2, 7.9, 'iron'); // the dark mouth
  kit.anchor('foghornBell', X0 + 5.8, 10.0, Z0 + 7.9);
  kit.count('foghorn sheds');
  return { footprint: [8, 8], height: 11 };
}

export function workshop(kit, at) {
  const X0 = at.x - 5;
  const Z0 = at.z - 4;
  const F = (u0, y0, v0, u1, y1, v1, c) => kit.fill(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c);
  const S = (u, y, v, c) => kit.set(X0 + u, y, Z0 + v, c);
  const D = (u0, y0, v0, u1, y1, v1, c, o) => kit.detail(X0 + u0, y0, Z0 + v0, X0 + u1, y1, Z0 + v1, c, o);
  F(0, -1, 0, 9, -1, 7, 'cobble');
  F(0, 0, 0, 9, 0, 7, 'stone');
  F(0, 1, 0, 9, 5, 7, 'lh_navy');
  F(1, 0, 1, 8, 5, 6, 'air');
  F(1, -1, 1, 8, -1, 6, 'plank');
  for (const [u, v] of [[0, 0], [9, 0], [0, 7], [9, 7]]) F(u, 1, v, u, 5, v, 'cream');
  for (let u = 1; u <= 8; u++) { S(u, 1, 7, 'cream'); S(u, 5, 7, 'cream'); S(u, 5, 0, 'cream'); }
  // gable roof along x, ridge y8 (9 tall), overhang one block: rows y6..y8
  const rows = [[6, 0, 7, -1, 8], [7, 1, 6, 0, 9], [8, 2, 5, 1, 9]];
  for (const [y, v0, v1] of [[6, -1, 8], [7, 0, 7], [8, 1, 6]]) for (let u = -1; u <= 10; u++) F(u, y, v0, u, y, v1, u === -1 || u === 10 || y === 8 ? 'roof_slate_cap' : 'roof_slate');
  void rows;
  for (const u of [0, 9]) { F(u, 6, 0, u, 6, 7, 'navy'.length ? 'lh_navy' : 'lh_navy'); F(u, 7, 1, u, 7, 6, 'lh_navy'); }
  D(3.0, 8.2, 3.0, 4.2, 9.0, 4.2, 'brick'); // chimney stub
  // the wide south window with 12 spare lamps on three racks of four
  F(2, 2, 7, 7, 4, 7, 'lh_window');
  D(1.7, 1.6, 7.45, 7.3, 2.0, 8.3, 'plank_dark'); // sill shelf
  for (const x of [1.7, 3.2, 4.7, 6.2, 7.3]) D(x, 2.0, 7.45, x + 0.3, 4.6, 7.8, 'cream'); // mullions
  D(1.7, 4.3, 7.45, 7.6, 4.6, 7.8, 'cream');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const lx = 2.3 + c * 1.25;
    const ly = 2.1 + r * 0.8;
    D(lx, ly, 7.3, lx + 0.7, ly + 0.55, 7.65, c % 2 ? 'beacon' : 'lamp_off', c % 2 ? { emissive: 1 } : {});
    D(lx - 0.05, ly - 0.05, 7.25, lx + 0.75, ly, 7.7, 'brass');
  }
  kit.light(X0 + 4.5, 3.5, Z0 + 9, 13);
  // door on the south-east, lantern over it
  F(8, 1, 7, 8, 3, 7, 'door');
  D(7.7, 1.0, 7.5, 8.9, 3.4, 7.9, 'cream');
  kit.lantern(X0 + 8.5, 4.2, Z0 + 8.4);
  D(8.3, 4.2, 7.9, 8.7, 4.7, 8.2, 'iron');
  kit.anchor('workshopLantern', X0 + 8.5, 4.2, Z0 + 8.4);
  kit.anchor('workshopDoor', X0 + 8.5, 0, Z0 + 9);
  // side: a lamp-case stack and a tall lamp on a stand outside the east wall
  D(10.1, 0, 2.5, 11.4, 1.4, 3.8, 'crate_dark');
  D(10.0, 1.4, 2.4, 11.5, 1.55, 3.9, 'brass');
  D(10.4, 1.55, 2.8, 11.1, 2.3, 3.5, 'beacon', { emissive: 1 });
  kit.count('workshops');
  return { footprint: [10, 8], height: 9 };
}
