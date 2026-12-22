// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/boilerHouse.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop: the Boiler house (5 x 5 m = 10 x 10 blocks, brick body, copper dome to 7 m = 14 blocks) and the water tank
// (3 x 3 m = 6 x 6 blocks on 5 m = 10 block stilts, 16 blocks to the lid). Two exports: build(kit, at) draws the boiler house; tank(kit, at)
// draws the tank; the plan calls both. at = footprint centre block (a 10 x 10 footprint covers at.x-5..at.x+4, same in z).
// BOILER HOUSE FOOTPRINT 10 x 10, height 14 (the finial). ANCHORS (absolute): steam (dome vent, y 14), door (south door foot),
//   gauge (the brass pressure gauge, south face), pipeOut (east side where the copper pipe leaves, y 4)
// TANK FOOTPRINT 6 x 6, height 16. ANCHORS: tankTop (lid centre, y 16), tankPipe (bottom outlet, y 9 under the tank), tankFoot (ground)

import { wrap } from '../kitUtil.mjs';

export function build(rawKit, at) {
  const kit = wrap(rawKit);
  const x0 = at.x - 5;
  const z0 = at.z - 5;
  const x1 = x0 + 9;
  const z1 = z0 + 9;
  const cx = x0 + 5; // block-edge centre
  const cz = z0 + 5;
  const F = (a, b, c, d, e, f, n) => kit.fill(a, b, c, d, e, f, n);

  // the dome first (a full ellipsoid), then the brick body over its lower half
  kit.blob(cx, 8, cz, 4.9, 'copper_cw', { ry: 5.6 });
  F(x0, 0, z0, x1, 0, z1, 'stone');
  F(x0, 1, z0, x1, 7, z1, 'brick');
  F(x0, 1, z0, x1, 1, z1, 'stone'); // plinth course
  // the dome sits on an iron ring with brass rivets; below y 8 the blob is gone
  for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) for (let y = 8; y <= 14; y++) {
    // keep only the dome ellipsoid (clear stray cells beyond the footprint)
    if (x < x0 || x > x1 || z < z0 || z > z1) if (kit.get(x, y, z) === 'copper_cw' && y < 8) kit.set(x, y, z, 'air');
  }
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
    const edge = x === x0 || x === x1 || z === z0 || z === z1;
    if (edge) kit.set(x, 7, z, 'iron'); // the iron ring under the dome
    else if (kit.get(x, 8, z) === null) kit.set(x, 8, z, 'copper_cw');
    if (edge && (x + z) % 2 === 0) kit.detail(x + 0.35, 7.55, z + 0.35, x + 0.65, 7.8, z + 0.65, 'brass');
  }
  // dome seams: three iron bands over the dome and a brass cap with a vent pipe
  for (const y of [10, 12]) {
    for (let z = z0 - 1; z <= z1 + 1; z++) for (let x = x0 - 1; x <= x1 + 1; x++) {
      if (kit.get(x, y, z) !== 'copper_cw') continue;
      const dx = Math.abs(x + 0.5 - cx);
      const dz = Math.abs(z + 0.5 - cz);
      if (dx < 0.6 || dz < 0.6) kit.set(x, y, z, 'brass');
    }
  }
  kit.fill(cx - 1, 13, cz - 1, cx, 13, cz, 'brass');
  kit.detail(cx - 0.3, 13.85, cz - 0.3, cx + 0.3, 14.0, cz + 0.3, 'iron');
  // the height stays 14 blocks: the vent is a flat cap, not a stack
  kit.anchor('steam', cx, 14, cz);

  // south face: arched iron door (2 x 4), a brass gauge, two lit portholes, a pipe run, a step
  F(cx - 1, 1, z1, cx, 4, z1, 'door');
  F(cx - 1, 5, z1, cx, 5, z1, 'iron');
  kit.detail(cx - 1.4, 1, z1 + 1, cx + 1.4, 1.5, z1 + 1.8, 'stone'); // step
  kit.detail(cx - 1.2, 0.5, z1 + 1.0, cx + 1.2, 5.45, z1 + 1.12, 'iron');
  for (const px of [x0 + 1, x1 - 1]) { F(px, 3, z1, px, 4, z1, 'window'); kit.detail(px - 0.1, 2.8, z1 + 1, px + 1.1, 3.0, z1 + 1.15, 'iron'); }
  // pressure gauge: brass disc above the door
  F(cx - 1, 6, z1, cx, 6, z1, 'brass');
  kit.detail(cx - 0.45, 6.0, z1 + 1.0, cx + 0.45, 6.9, z1 + 1.2, 'cream');
  kit.detail(cx - 0.05, 6.1, z1 + 1.2, cx + 0.05, 6.8, z1 + 1.3, 'ink');
  kit.anchor('gauge', cx, 6.4, z1 + 1.3);
  // copper pipe from the east side up the wall and out toward the tank; flange rings
  F(x1 + 1, 0, z0 + 3, x1 + 1, 3, z0 + 3, 'copper_cw');
  F(x1 + 1, 4, z0 + 3, x1 + 3, 4, z0 + 3, 'copper_cw');
  for (const y of [1, 3]) kit.detail(x1 + 0.9, y, z0 + 2.85, x1 + 2.1, y + 0.3, z0 + 4.15, 'brass');
  kit.anchor('pipeOut', x1 + 3.5, 4.5, z0 + 3.5);
  // west face: big brass-framed round gauge window (lit) and a coal chute
  F(x0, 3, cz - 1, x0, 5, cz, 'window');
  kit.detail(x0 - 0.15, 2.8, cz - 1.2, x0, 5.2, cz + 1.2, 'brass');
  F(x0, 3, cz - 1, x0, 5, cz, 'window');
  // north: small iron chimney pipe running up past the dome with a cap and a soot band
  F(cx + 3, 8, z0 + 1, cx + 3, 12, z0 + 1, 'iron');
  kit.detail(cx + 2.7, 12.9, z0 + 0.7, cx + 4.3, 13.2, z0 + 2.3, 'iron');
  kit.anchor('flue', cx + 3.5, 13.3, z0 + 1.5);
  // east/north rivets along the dome base are already on the ring; add coal pile and a bucket by the door
  kit.detail(x0 + 0.5, 0, z1 + 1.2, x0 + 2.8, 0.9, z1 + 2.6, 'iron');
  kit.detail(x0 + 0.9, 0.9, z1 + 1.5, x0 + 2.4, 1.2, z1 + 2.3, 'ink');
  kit.anchor('door', cx, 0, z1 + 1);
  kit.count('boiler house');
}

export function tank(rawKit, at) {
  const kit = wrap(rawKit);
  const x0 = at.x - 3;
  const z0 = at.z - 3;
  const F = (a, b, c, d, e, f, n) => kit.fill(a, b, c, d, e, f, n);
  const cx = x0 + 3;
  const cz = z0 + 3;
  // four stilt legs (1 block, y 0..9) with cross braces, then the tank on top: y 10..15 steel_blue with iron hoops, lid y 16 flat
  for (const [lx, lz] of [[x0, z0], [x0 + 5, z0], [x0, z0 + 5], [x0 + 5, z0 + 5]]) F(lx, 0, lz, lx, 9, lz, 'iron');
  for (const y of [3, 6]) {
    kit.detail(x0 + 0.3, y, z0 + 0.3, x0 + 5.7, y + 0.3, z0 + 0.6, 'iron');
    kit.detail(x0 + 0.3, y, z0 + 5.4, x0 + 5.7, y + 0.3, z0 + 5.7, 'iron');
    kit.detail(x0 + 0.3, y, z0 + 0.3, x0 + 0.6, y + 0.3, z0 + 5.7, 'iron');
    kit.detail(x0 + 5.4, y, z0 + 0.3, x0 + 5.7, y + 0.3, z0 + 5.7, 'iron');
  }
  kit.line(x0, 0, z0, x0 + 5, 6, z0, 'iron');
  kit.line(x0 + 5, 0, z0, x0, 6, z0, 'iron');
  kit.line(x0, 0, z0 + 5, x0 + 5, 6, z0 + 5, 'iron');
  kit.line(x0 + 5, 0, z0 + 5, x0, 6, z0 + 5, 'iron');
  F(x0, 10, z0, x0 + 5, 14, z0 + 5, 'steel_blue');
  // round it: clip the corners
  for (const [x, z] of [[x0, z0], [x0 + 5, z0], [x0, z0 + 5], [x0 + 5, z0 + 5]]) F(x, 10, z, x, 15, z, 'air');
  for (const [x, z] of [[x0, z0], [x0 + 5, z0], [x0, z0 + 5], [x0 + 5, z0 + 5]]) F(x, 9, z, x, 9, z, 'iron');
  F(x0 + 1, 9, z0 + 1, x0 + 4, 9, z0 + 4, 'iron'); // belly plate
  for (const y of [11, 13]) {
    kit.detail(x0 - 0.1, y, z0 + 0.9, x0 + 6.1, y + 0.4, z0 + 5.1, 'iron');
    kit.detail(x0 + 0.9, y, z0 - 0.1, x0 + 5.1, y + 0.4, z0 + 6.1, 'iron');
  }
  F(x0 + 1, 15, z0 + 1, x0 + 4, 15, z0 + 4, 'steel_blue'); // lid, flush with the 16-block height
  F(x0 + 2, 15, z0 + 2, x0 + 3, 15, z0 + 3, 'brass'); // hatch
  // rivet dots on the south face, a level gauge (glass strip, lit) and a ladder up the east leg
  for (let y = 10; y <= 14; y++) for (const x of [x0 + 1, x0 + 4]) kit.detail(x + 0.4, y + 0.4, z0 + 6.0, x + 0.6, y + 0.6, z0 + 6.12, 'steel');
  kit.detail(cx - 0.2, 10.4, z0 + 6.0, cx + 0.2, 14.5, z0 + 6.12, 'window', { emissive: 1 });
  kit.detail(cx - 0.3, 10.3, z0 + 6.0, cx + 0.3, 10.4, z0 + 6.2, 'brass');
  kit.detail(cx - 0.3, 14.5, z0 + 6.0, cx + 0.3, 14.6, z0 + 6.2, 'brass');
  for (let y = 1; y < 14; y += 1) kit.detail(x0 + 6.15, y, z0 + 4.4, x0 + 6.8, y + 0.15, z0 + 4.6, 'iron');
  kit.detail(x0 + 6.15, 0, z0 + 4.3, x0 + 6.3, 14.2, z0 + 4.7, 'iron');
  kit.detail(x0 + 6.65, 0, z0 + 4.3, x0 + 6.8, 14.2, z0 + 4.7, 'iron');
  // outlet pipe: from the belly down through the stilts' centre to the ground, copper, with a valve wheel
  F(cx - 1, 0, cz - 1, cx - 1, 8, cz - 1, 'copper_cw');
  kit.detail(cx - 1.35, 4, cz - 1.35, cx - 0.65, 4.3, cz - 0.65, 'brass');
  kit.anchor('tankTop', cx, 16, cz);
  kit.anchor('tankPipe', cx - 0.5, 0.5, cz - 0.5);
  kit.anchor('tankFoot', cx, 0, cz);
  kit.count('water tank');
}
