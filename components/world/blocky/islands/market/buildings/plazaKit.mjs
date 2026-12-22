// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/plazaKit.js). Changes: D0. D19 (unused names removed for lint, no change in behaviour). To re-sync: copy the file again and re-apply the named changes.
// Plaza furniture for Market Town. One block = half a metre; y = 0 is the first course above the ground; +z is SOUTH, +x EAST.
// Every function takes (kit, at, opts = {}) and builds around at = { x, z }, the block its footprint is centred on:
//   lampPost      1 x 1, 6 blocks tall (iron post, lit lantern on top)
//   treePlanter   3 x 3 stone planter with a pollarded lime, 10 blocks tall in all (opts.blossom: pink crown)
//   fountain      6 x 6 stone pool (corners clipped), water inside, 3-tier brass column
//   archBridge    4 wide (x) by 9 long (z) stone arch bridge over an east-west canal 3 blocks wide (z); opts.canal=false leaves the canal to the caller
//   binSilo       8 x 4, 6 tall: eight open wooden bins with blank number plates
//   ledgerPost    1 x 1, 7 tall timber post, brass cap, a hook (opts.hook: 'e' (default) or 'w')

// ---------------------------------------------------------------- lamp post
// Flagstone foot, a thin iron post with a collar, a small platform and a lit lantern on top (the Home Farm way:
// kit.lantern does the glow and the light). Returns the lantern centre [x, y, z].
export function lampPost(kit, at) {
  return lampPostAt(kit, at.x, at.z);
}
function lampPostAt(kit, x, z) {
  const cx = x + 0.5;
  const cz = z + 0.5;
  kit.set(x, 0, z, 'flagstone');
  kit.detail(cx - 0.4, 1, cz - 0.4, cx + 0.4, 1.5, cz + 0.4, 'iron'); // stepped foot
  kit.detail(cx - 0.28, 1.5, cz - 0.28, cx + 0.28, 1.8, cz + 0.28, 'iron');
  kit.detail(cx - 0.14, 1.8, cz - 0.14, cx + 0.14, 4.85, cz + 0.14, 'iron'); // the post
  kit.detail(cx - 0.24, 3.0, cz - 0.24, cx + 0.24, 3.2, cz + 0.24, 'brass'); // collar
  kit.detail(cx - 0.4, 4.85, cz - 0.4, cx + 0.4, 5.05, cz + 0.4, 'iron'); // lantern table
  // two small scroll brackets to the east and west, with a hanging pennant ring
  kit.detail(cx + 0.14, 4.35, cz - 0.06, cx + 0.5, 4.5, cz + 0.06, 'iron');
  kit.detail(cx - 0.5, 4.35, cz - 0.06, cx - 0.14, 4.5, cz + 0.06, 'iron');
  kit.detail(cx + 0.44, 4.1, cz - 0.06, cx + 0.5, 4.5, cz + 0.06, 'iron');
  kit.detail(cx - 0.5, 4.1, cz - 0.06, cx - 0.44, 4.5, cz + 0.06, 'iron');
  kit.lantern(cx, 5.5, cz);
  kit.detail(cx - 0.08, 6.15, cz - 0.08, cx + 0.08, 6.4, cz + 0.08, 'brass'); // finial
  kit.anchor('lampLantern', cx, 5.5, cz);
  kit.count('plaza lamp posts');
  return [cx, 5.5, cz];
}

// ---------------------------------------------------------------- tree planter
// A 3 x 3 stone planter (walls half a block thick, 1.5 tall, flagstone coping), soil and flowers inside, and a
// pollarded lime: 1-block trunk from y 1 to 5 with four fist-like pollard stubs, a round crown 6 wide and 10 blocks
// above the ground at its top. A few leaf cubes hang loose under the crown.
export function treePlanter(kit, at, opts = {}) {
  const { x, z } = at;
  const cx = x + 0.5;
  const cz = z + 0.5;
  const crown = opts.blossom ? 'blossom' : 'leaf';
  // walls (four slabs that never overlap) and coping
  kit.detail(x - 1, 0, z - 1, x + 2, 1.5, z - 0.5, 'stone');
  kit.detail(x - 1, 0, z + 1.5, x + 2, 1.5, z + 2, 'stone');
  kit.detail(x - 1, 0, z - 0.5, x - 0.5, 1.5, z + 1.5, 'stone');
  kit.detail(x + 1.5, 0, z - 0.5, x + 2, 1.5, z + 1.5, 'stone');
  kit.detail(x - 1.12, 1.5, z - 1.12, x + 2.12, 1.7, z - 0.4, 'flagstone');
  kit.detail(x - 1.12, 1.5, z + 1.4, x + 2.12, 1.7, z + 2.12, 'flagstone');
  kit.detail(x - 1.12, 1.5, z - 0.4, x - 0.4, 1.7, z + 1.4, 'flagstone');
  kit.detail(x + 1.4, 1.5, z - 0.4, x + 2.12, 1.7, z + 1.4, 'flagstone');
  // soil, a ring of low flowers
  kit.detail(x - 0.5, 0, z - 0.5, x + 1.5, 1.2, z + 1.5, 'soil');
  const fl = ['flower_red', 'flower_yellow', 'flower_cream', 'flower_pink'];
  [[-0.2, -0.2], [1.2, -0.2], [-0.2, 1.2], [1.2, 1.2], [0.5, -0.25], [0.5, 1.25], [-0.25, 0.5], [1.25, 0.5]].forEach(([a, c], n) => {
    kit.bit(x + a + 0.5, 1.2, z + c + 0.5, 0.26, 0.3, 0.26, fl[n % 4], 1.1);
  });
  // trunk: one block, boards pattern, planted in the soil
  for (let y = 1; y <= 4; y++) kit.set(x, y, z, 'log');
  // pollard: four short stubs under a knuckle, then the crown
  kit.detail(cx - 1.0, 4.0, cz - 0.4, cx - 0.5, 5.0, cz + 0.4, 'log');
  kit.detail(cx + 0.5, 4.0, cz - 0.4, cx + 1.0, 5.0, cz + 0.4, 'log');
  kit.detail(cx - 0.4, 4.0, cz - 1.0, cx + 0.4, 5.0, cz - 0.5, 'log');
  kit.detail(cx - 0.4, 4.0, cz + 0.5, cx + 0.4, 5.0, cz + 1.0, 'log');
  kit.fill(x, 5, z, x, 5, z, 'log');
  // crown: a round mass 6 wide, with four knuckles on the rim for a lumpy silhouette; light on top, dark underneath
  kit.blob(cx, 7.3, cz, 3, crown, { ry: 2.8, add: true });
  for (const [dx, dz, dy] of [[-2.4, 0.9, 6.4], [2.3, -1.2, 6.2], [0.8, 2.4, 6.6], [-1.0, -2.4, 6.3]]) kit.blob(cx + dx, dy, cz + dz, 1.3, crown, { add: true });
  const base = opts.blossom ? 'flower_pink' : 'leaf_dark';
  const mid = opts.blossom ? 'blossom' : 'leaf';
  const hi = opts.blossom ? 'blossom' : 'leaf_light';
  for (let yy = 4; yy <= 10; yy++)
    for (let zz = z - 4; zz <= z + 4; zz++)
      for (let xx = x - 4; xx <= x + 4; xx++) {
        if (kit.get(xx, yy, zz) !== crown) continue;
        const h = Math.abs((xx * 7 + zz * 13 + yy * 5) % 5);
        if (yy <= 5) kit.set(xx, yy, zz, base);
        else if (yy === 6) kit.set(xx, yy, zz, h < 3 ? base : mid);
        else if (yy >= 9 && h < 3) kit.set(xx, yy, zz, hi);
        else if (yy === 8 && h === 0) kit.set(xx, yy, zz, hi);
      }
  // a few loose leaf cubes under the crown, and a bird-bath of petals if blossom
  kit.bit(cx - 1.6, 3.6, cz + 1.9, 0.4, 0.4, 0.4, opts.blossom ? 'blossom' : 'leaf', 1.5);
  kit.bit(cx + 1.9, 3.2, cz + 1.2, 0.35, 0.35, 0.35, opts.blossom ? 'flower_pink' : 'leaf_light', 1.5);
  kit.anchor('crown', cx, 7.2, cz);
  kit.count(opts.blossom ? 'blossom lime' : 'lime');
}

// ---------------------------------------------------------------- fountain
// A 6 x 6 stone pool (cells at.x-3 .. at.x+2, at.z-3 .. at.z+2; the corner cells are clipped), water one block deep,
// a stone plinth 2 x 2 and a three-tier brass column. Anchors: fountainJet (top of the column) and fountainSpout0..3
// (the rims of the middle tier).
export function fountain(kit, at) {
  const { x, z } = at;
  // pool floor and water: 6 x 6 cells, ring of wall cells one block high, 4 x 4 of water inside (surface at y 1)
  for (let v = -3; v <= 2; v++)
    for (let u = -3; u <= 2; u++) {
      const edge = u === -3 || u === 2 || v === -3 || v === 2;
      kit.set(x + u, -1, z + v, 'cobble');
      kit.set(x + u, 0, z + v, edge ? 'stone' : 'water');
    }
  // wall second course (half a block thick on the inside, so the ring reads as a rim), in four slabs
  kit.detail(x - 3, 1, z - 3, x + 3, 1.6, z - 2, 'stone');
  kit.detail(x - 3, 1, z + 2, x + 3, 1.6, z + 3, 'stone');
  kit.detail(x - 3, 1, z - 2, x - 2, 1.6, z + 2, 'stone');
  kit.detail(x + 2, 1, z - 2, x + 3, 1.6, z + 2, 'stone');
  // flagstone coping on the slabs
  kit.detail(x - 3.12, 1.6, z - 3.12, x + 3.12, 1.85, z - 1.9, 'flagstone');
  kit.detail(x - 3.12, 1.6, z + 1.9, x + 3.12, 1.85, z + 3.12, 'flagstone');
  kit.detail(x - 3.12, 1.6, z - 1.9, x - 1.9, 1.85, z + 1.9, 'flagstone');
  kit.detail(x + 1.9, 1.6, z - 1.9, x + 3.12, 1.85, z + 1.9, 'flagstone');
  // corner pillars with a brass ball
  for (const [u, v] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) {
    kit.detail(x + u + 0.12, 1.85, z + v + 0.12, x + u + 0.88, 2.5, z + v + 0.88, 'stone');
    kit.detail(x + u + 0.05, 2.5, z + v + 0.05, x + u + 0.95, 2.7, z + v + 0.95, 'flagstone');
    kit.detail(x + u + 0.3, 2.7, z + v + 0.3, x + u + 0.7, 3.1, z + v + 0.7, 'brass');
  }
  // plinth: 2 x 2, stepped
  kit.fill(x - 1, 0, z - 1, x, 1, z, 'stone');
  kit.detail(x - 1.2, 2, z - 1.2, x + 1.2, 2.3, z + 1.2, 'flagstone');
  kit.detail(x - 0.9, 2.3, z - 0.9, x + 0.9, 2.6, z + 0.9, 'stone');
  // brass column and its three tiers (wide bowl, middle bowl, small cup)
  kit.detail(x - 0.2, 2.6, z - 0.2, x + 0.2, 8.0, z + 0.2, 'brass');
  // tier 1: lower bowl, 3 wide
  kit.detail(x - 1.5, 3.5, z - 1.5, x + 1.5, 3.75, z + 1.5, 'brass');
  kit.detail(x - 1.5, 3.75, z - 1.5, x + 1.5, 4.1, z - 1.3, 'brass');
  kit.detail(x - 1.5, 3.75, z + 1.3, x + 1.5, 4.1, z + 1.5, 'brass');
  kit.detail(x - 1.5, 3.75, z - 1.3, x - 1.3, 4.1, z + 1.3, 'brass');
  kit.detail(x + 1.3, 3.75, z - 1.3, x + 1.5, 4.1, z + 1.3, 'brass');
  kit.detail(x - 1.3, 3.75, z - 1.3, x + 1.3, 3.9, z + 1.3, 'water');
  // tier 2: middle bowl, 2 wide
  kit.detail(x - 1.0, 5.0, z - 1.0, x + 1.0, 5.25, z + 1.0, 'brass');
  kit.detail(x - 1.0, 5.25, z - 1.0, x + 1.0, 5.55, z - 0.8, 'brass');
  kit.detail(x - 1.0, 5.25, z + 0.8, x + 1.0, 5.55, z + 1.0, 'brass');
  kit.detail(x - 1.0, 5.25, z - 0.8, x - 0.8, 5.55, z + 0.8, 'brass');
  kit.detail(x + 0.8, 5.25, z - 0.8, x + 1.0, 5.55, z + 0.8, 'brass');
  kit.detail(x - 0.8, 5.25, z - 0.8, x + 0.8, 5.4, z + 0.8, 'water');
  // tier 3: the cup and finial
  kit.detail(x - 0.55, 6.5, z - 0.55, x + 0.55, 6.75, z + 0.55, 'brass');
  kit.detail(x - 0.55, 6.75, z - 0.55, x + 0.55, 7.0, z - 0.4, 'brass');
  kit.detail(x - 0.55, 6.75, z + 0.4, x + 0.55, 7.0, z + 0.55, 'brass');
  kit.detail(x - 0.55, 6.75, z - 0.4, x - 0.4, 7.0, z + 0.4, 'brass');
  kit.detail(x + 0.4, 6.75, z - 0.4, x + 0.55, 7.0, z + 0.4, 'brass');
  kit.detail(x - 0.3, 8.0, z - 0.3, x + 0.3, 8.4, z + 0.3, 'brass');
  kit.anchor('fountainJet', x, 8.4, z);
  kit.anchor('fountainSpout0', x, 5.4, z - 1.0);
  kit.anchor('fountainSpout1', x + 1.0, 5.4, z);
  kit.anchor('fountainSpout2', x, 5.4, z + 1.0);
  kit.anchor('fountainSpout3', x - 1.0, 5.4, z);
  // four brass spouts on the rim, facing the middle
  kit.detail(x - 0.2, 1.1, z - 3.12, x + 0.2, 1.5, z - 3.0, 'brass');
  kit.detail(x - 0.2, 1.1, z + 3.0, x + 0.2, 1.5, z + 3.12, 'brass');
  kit.detail(x - 3.12, 1.1, z - 0.2, x - 3.0, 1.5, z + 0.2, 'brass');
  kit.detail(x + 3.0, 1.1, z - 0.2, x + 3.12, 1.5, z + 0.2, 'brass');
  kit.count('fountain');
}

// ---------------------------------------------------------------- arch bridge
// Canal: 3 blocks wide, one block deep, running east-west through at.z - 1 .. at.z + 1. The bridge is 4 wide
// (at.x - 2 .. at.x + 1) and 11 long (at.z - 5 .. at.z + 5). The deck climbs from the banks in single steps to a level
// top over an arched channel cut through the middle (3 wide, up to 3 tall in the centre, 2 at the sides), with low
// parapets (half a block thick) and brass-capped end piers. opts.canal = false leaves the canal to the caller.
// Anchor: bridgeCrown (middle of the deck, deck level).
export function archBridge(kit, at, opts = {}) {
  const { x, z } = at;
  const canal = opts.canal !== false;
  const reach = opts.canalHalfLength ?? 7;
  if (canal) {
    for (let xx = x - reach; xx <= x + reach - 1; xx++) {
      for (let zz = z - 1; zz <= z + 1; zz++) {
        kit.set(xx, -2, zz, 'stone');
        kit.set(xx, -1, zz, 'water');
      }
      // kerb stones along both banks
      kit.set(xx, -1, z - 2, 'flagstone');
      kit.set(xx, -1, z + 2, 'flagstone');
    }
  }
  // deck: top cell height by distance d from the canal centre line
  const top = [4, 4, 3, 2, 1, 0];
  for (let dz = -5; dz <= 5; dz++) {
    const d = Math.abs(dz);
    for (let xx = x - 2; xx <= x + 1; xx++) {
      const zz = z + dz;
      for (let y = 0; y <= top[d]; y++) {
        // the arch opening: centre d = 0 clears y 0..2, the flanks d = 1 clear y 0..1
        if ((d === 0 && y <= 2) || (d === 1 && y <= 1)) continue;
        const rim = y === top[d];
        // voussoirs: the stones that frame the opening are the light flagstone, the body is darker with cobble courses
        const ring = (d === 0 && y === 3) || (d === 1 && y === 2) || (d === 2 && y <= 1);
        kit.set(xx, y, zz, rim ? 'flagstone' : ring ? 'flagstone' : y % 2 === 0 ? 'cobble' : 'stone');
      }
    }
  }
  // keystone and arch brass studs, on both faces of the bridge
  for (const fx of [x - 2.06, x + 2.0]) {
    kit.detail(fx, 2.55, z + 0.3, fx + 0.06, 3.0, z + 0.7, 'brass');
    kit.detail(fx, 0.9, z - 1.0, fx + 0.06, 1.1, z - 0.8, 'brass');
    kit.detail(fx, 0.9, z + 1.8, fx + 0.06, 1.1, z + 2.0, 'brass');
  }
  // parapets: half-block walls along both long edges, stepping with the deck, with a flagstone coping
  for (let dz = -4; dz <= 4; dz++) {
    const d = Math.abs(dz);
    const yb = top[d] + 1;
    for (const [a0, a1] of [[x - 2, x - 1.5], [x + 1.5, x + 2]]) {
      kit.detail(a0, yb, z + dz, a1, yb + 0.8, z + dz + 1, 'stone');
      kit.detail(a0, yb + 0.8, z + dz, a1, yb + 1, z + dz + 1, 'flagstone');
    }
  }
  // end piers beyond the last step (d = 5): 1 block square columns a little taller than the parapet, brass ball on top
  for (const px of [x - 2, x + 1])
    for (const pz of [z - 5, z + 5]) {
      kit.detail(px + 0.05, 1, pz + 0.05, px + 0.95, 2.7, pz + 0.95, 'stone');
      kit.detail(px - 0.05, 2.7, pz - 0.05, px + 1.05, 2.9, pz + 1.05, 'flagstone');
      kit.detail(px + 0.3, 2.9, pz + 0.3, px + 0.7, 3.3, pz + 0.7, 'brass');
    }
  kit.anchor('bridgeCrown', x, 5, z + 0.5);
  kit.count('arch bridge');
}

// ---------------------------------------------------------------- bin silo
// Footprint 8 x 4: cells at.x-4 .. at.x+3, at.z-2 .. at.z+1. Eight open bins side by side (one block wide, three deep),
// a plank back wall 6 tall with battens and a hoist beam, front boards with a blank brass-framed number plate each,
// a flagstone apron. Some bins are heaped with hay, wheat or gold; a few cubes spill over the front.
// Anchors bin0..bin7 = plate centres (front faces).
export function binSilo(kit, at) {
  const { x, z } = at;
  const x0 = x - 4;
  const z0 = z - 2;
  // [colour, layers]  (each layer is half a block high; the top layer is narrower)
  const heaps = [['hay', 5], ['wheat', 6], [null, 0], ['hay', 4], ['brass', 5], ['hay', 7], [null, 0], ['wheat', 4]];
  for (let i = 0; i < 8; i++) {
    for (let v = 0; v < 3; v++) kit.set(x0 + i, 0, z0 + v, 'plank_dark');
    kit.set(x0 + i, 0, z0 + 3, 'flagstone');
  }
  // back wall: planks 6 tall, a top beam, vertical battens every two cells, a mid rail
  for (let i = 0; i < 8; i++) for (let y = 1; y < 6; y++) kit.set(x0 + i, y, z0, 'plank');
  kit.detail(x0 - 0.2, 5.8, z0 - 0.2, x0 + 8.2, 6.2, z0 + 0.7, 'timber');
  for (let k = 0; k <= 8; k += 2) kit.detail(x0 + k - 0.15, 1, z0 - 0.15, x0 + k + 0.15, 5.8, z0 + 0.55, 'timber');
  kit.detail(x0, 3.4, z0 + 1.0, x0 + 8, 3.6, z0 + 1.1, 'timber');
  // hoist: a beam out over the middle, with a rope, a pulley and a hook
  kit.detail(x0 + 3.85, 5.0, z0 + 1, x0 + 4.15, 5.3, z0 + 3.9, 'timber');
  kit.detail(x0 + 3.85, 4.0, z0 + 1, x0 + 4.15, 5.0, z0 + 1.3, 'timber');
  kit.detail(x0 + 3.9, 3.4, z0 + 3.5, x0 + 4.1, 5.0, z0 + 3.6, 'rope');
  kit.detail(x0 + 3.8, 3.1, z0 + 3.4, x0 + 4.2, 3.4, z0 + 3.7, 'iron');
  // dividers: light planks, taller posts at the front
  for (let k = 0; k <= 8; k++) {
    kit.detail(x0 + k - 0.12, 1, z0 + 1, x0 + k + 0.12, 3.2, z0 + 3.0, 'plank_dark');
    kit.detail(x0 + k - 0.18, 1, z0 + 2.85, x0 + k + 0.18, 3.8, z0 + 3.2, 'timber');
    kit.detail(x0 + k - 0.22, 3.8, z0 + 2.8, x0 + k + 0.22, 3.95, z0 + 3.25, 'plank_dark');
  }
  for (let i = 0; i < 8; i++) {
    const bx = x0 + i;
    // front board and a top rail
    kit.detail(bx + 0.18, 1, z0 + 3.0, bx + 0.82, 1.9, z0 + 3.2, i % 2 ? 'plank' : 'plank_dark');
    kit.detail(bx + 0.14, 1.9, z0 + 2.98, bx + 0.86, 2.05, z0 + 3.22, 'timber');
    // blank plate: brass frame, chalk face
    kit.detail(bx + 0.24, 1.12, z0 + 3.2, bx + 0.76, 1.8, z0 + 3.25, 'brass');
    kit.detail(bx + 0.3, 1.2, z0 + 3.25, bx + 0.7, 1.72, z0 + 3.32, 'chalk_green');
    kit.anchor(`bin${i}`, bx + 0.5, 1.46, z0 + 3.32);
    // contents: stepped heap, widest at the bottom, with loose top cubes
    const [col, n] = heaps[i];
    if (!col) continue;
    for (let l = 0; l < n; l++) {
      const inset = 0.2 + Math.max(0, l - 2) * 0.05;
      kit.detail(bx + inset, 1 + l * 0.5, z0 + 1.1 + (l > 3 ? 0.4 : 0), bx + 1 - inset, 1.5 + l * 0.5, z0 + 2.95 - (l > 3 ? 0.4 : 0), col);
    }
    const yt = 1 + n * 0.5;
    kit.detail(bx + 0.3, yt, z0 + 1.7, bx + 0.5, yt + 0.2, z0 + 1.9, col);
    kit.detail(bx + 0.55, yt, z0 + 2.1, bx + 0.7, yt + 0.15, z0 + 2.3, col);
  }
  // spills on the flagstone apron
  [[0, 0.25, 'brass'], [4, 0.6, 'brass'], [5, 0.2, 'wheat'], [1, 0.55, 'wheat']].forEach(([i, o, c], n) => {
    kit.detail(x0 + i + o, 1, z0 + 3.4 + n * 0.1, x0 + i + o + 0.28, 1.25, z0 + 3.68 + n * 0.1, c);
  });
  // a scoop leaning at the east end
  kit.detail(x0 + 8.35, 1, z0 + 3.3, x0 + 8.5, 4.0, z0 + 3.45, 'plank');
  kit.detail(x0 + 8.2, 1, z0 + 3.2, x0 + 8.65, 1.6, z0 + 3.55, 'iron');
  kit.count('bin silo');
}

// ---------------------------------------------------------------- ledger post
// A timber post 7 blocks tall on a flagstone foot, iron bands, a brass cap, and a brass hook on a short arm
// (east by default, opts.hook = 'w' for west) for a line of pennants. Anchor 'hook' = the eye of the hook.
export function ledgerPost(kit, at, opts = {}) {
  const { x, z } = at;
  const cx = x + 0.5;
  const cz = z + 0.5;
  const dir = opts.hook === 'w' ? -1 : 1;
  kit.set(x, 0, z, 'flagstone');
  kit.detail(cx - 0.35, 1, cz - 0.35, cx + 0.35, 1.5, cz + 0.35, 'plank_dark');
  kit.detail(cx - 0.25, 1.5, cz - 0.25, cx + 0.25, 6.3, cz + 0.25, 'timber');
  for (const y of [2.2, 4.2]) kit.detail(cx - 0.3, y, cz - 0.3, cx + 0.3, y + 0.2, cz + 0.3, 'iron');
  // diagonal brace down from the arm
  const ax0 = dir > 0 ? cx + 0.25 : cx - 1.0;
  kit.detail(ax0, 5.7, cz - 0.1, ax0 + 0.75, 5.95, cz + 0.1, 'timber');
  kit.detail(dir > 0 ? cx + 0.25 : cx - 0.65, 5.2, cz - 0.1, dir > 0 ? cx + 0.6 : cx - 0.25, 5.7, cz + 0.1, 'timber');
  // arm and hook
  const hx = cx + dir * 1.0;
  kit.detail(Math.min(cx, hx) - 0.05, 5.95, cz - 0.1, Math.max(cx, hx) + 0.05, 6.15, cz + 0.1, 'brass');
  kit.detail(hx - 0.08, 5.45, cz - 0.08, hx + 0.08, 5.95, cz + 0.08, 'brass');
  kit.detail(hx - dir * 0.2 - 0.08, 5.3, cz - 0.08, hx + 0.08 + (dir > 0 ? 0 : 0), 5.45, cz + 0.08, 'brass');
  // cap
  kit.detail(cx - 0.4, 6.3, cz - 0.4, cx + 0.4, 6.5, cz + 0.4, 'brass');
  kit.detail(cx - 0.2, 6.5, cz - 0.2, cx + 0.2, 7.0, cz + 0.2, 'brass');
  kit.anchor('hook', hx, 5.6, cz);
  kit.count('ledger posts');
}

// ---------------------------------------------------------------- picture layout
export function build(kit, at) {
  const { x, z } = at;
  lampPost(kit, { x: x - 22, z: z - 10 });
  treePlanter(kit, { x: x - 16, z: z - 10 });
  treePlanter(kit, { x: x - 9, z: z - 10 }, { blossom: true });
  fountain(kit, { x, z: z - 10 });
  ledgerPost(kit, { x: x + 8, z: z - 10 });
  ledgerPost(kit, { x: x + 14, z: z - 10 }, { hook: 'w' });
  archBridge(kit, { x: x - 12, z: z + 8 });
  binSilo(kit, { x: x + 8, z: z + 8 });
}
