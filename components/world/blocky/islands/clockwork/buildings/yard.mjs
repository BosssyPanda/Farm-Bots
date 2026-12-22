// Ported as written from the founder-approved look sample (look-samples commit b452884, blocky/islands/clockwork/buildings/yard.js, option B only). Changes: D0, CW6 (the sample's copper block is named copper_cw: Windmill Works owns copper). To re-sync: copy the file again and re-apply the named changes.
// Clockwork Workshop: three small buildings. Each export is build-style: fn(kit, at), at = footprint centre block
// (a w x d footprint covers at.x - floor(w/2) .. at.x + w - 1 - floor(w/2), same in z). Heights are y 0.. (blocks, 0.5 m).
//   lodge     12 x 10 (6 x 5 m), 16 high: two storeys, slate roof, brick chimney, porch lantern, pegboard, Mechanic kit on a mannequin.
//             ANCHORS: lodgeChimney (cap, y 16), lodgeDoor, lodgePorch
//   depot     16 x 10 (8 x 5 m), 12 high: open front (south), shelves of gears and wheels, a 5 m crane arm on the east end.
//             ANCHORS: depotCrane (arm tip, y 11)
//   crusher   10 x 8 (5 x 4 m), 9 high: hopper, toothed jaws, chute and the aggregation crate beside it (the crate is part of the 10 x 8).
//             ANCHORS: crusherJaws (mouth centre), crusherCrate

import { wrap, gearXY } from '../kitUtil.mjs';

const cells = (at, w, d) => ({ x0: at.x - Math.floor(w / 2), z0: at.z - Math.floor(d / 2) });

export function lodge(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cells(at, 12, 10);
  const x1 = x0 + 11;
  const z1 = z0 + 9;
  const F = (a, b, c, d, e, f, n) => kit.fill(a, b, c, d, e, f, n);
  F(x0, 0, z0, x1, 0, z1, 'stone');
  kit.walls(x0, 1, z0, x1, 10, z1, 'plaster');
  F(x0 + 1, 0, z0 + 1, x1 - 1, 0, z1 - 1, 'plank_dark');
  // timber frame: corner posts, a floor band at y 5, and plank base course
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) F(x, 1, z, x, 10, z, 'timber');
  for (let x = x0; x <= x1; x++) for (const z of [z0, z1]) { kit.set(x, 5, z, 'timber'); kit.set(x, 1, z, 'plank_dark'); }
  for (let z = z0; z <= z1; z++) for (const x of [x0, x1]) { kit.set(x, 5, z, 'timber'); kit.set(x, 1, z, 'plank_dark'); }
  for (const x of [x0 + 4, x0 + 7]) F(x, 1, z1, x, 10, z1, 'timber');
  F(x0 + 5, 6, z1, x0 + 6, 6, z1, 'timber');
  // south face: door (2 x 4) with a step and porch, windows lit, blue shutters
  F(x0 + 5, 1, z1, x0 + 6, 4, z1, 'door');
  F(x0 + 5, 5, z1, x0 + 6, 5, z1, 'timber');
  for (const wx of [x0 + 2, x0 + 8]) {
    F(wx, 2, z1, wx + 1, 3, z1, 'window');
    kit.detail(wx - 0.5, 2, z1 + 1, wx, 3.9, z1 + 1.12, 'shutter_blue');
    kit.detail(wx + 2, 2, z1 + 1, wx + 2.5, 3.9, z1 + 1.12, 'shutter_blue');
    kit.detail(wx - 0.1, 1.55, z1 + 1, wx + 2.1, 1.8, z1 + 1.4, 'stone');
  }
  for (const wx of [x0 + 2, x0 + 5, x0 + 8]) {
    F(wx, 7, z1, wx + 1, 8, z1, 'window');
    kit.detail(wx - 0.5, 7, z1 + 1, wx, 8.9, z1 + 1.12, 'shutter_blue');
    kit.detail(wx + 2, 7, z1 + 1, wx + 2.5, 8.9, z1 + 1.12, 'shutter_blue');
    kit.detail(wx - 0.1, 6.55, z1 + 1, wx + 2.1, 6.8, z1 + 1.45, 'plank_dark');
    kit.detail(wx + 0.1, 6.8, z1 + 1.1, wx + 0.9, 7.0, z1 + 1.35, 'flower_red'); // window box
  }
  // porch: slab, two posts, a shallow roof, lantern
  F(x0 + 3, 0, z1 + 1, x0 + 8, 0, z1 + 2, 'plank');
  for (const px of [x0 + 3, x0 + 8]) F(px, 1, z1 + 2, px, 5, z1 + 2, 'timber');
  F(x0 + 3, 6, z1 + 1, x0 + 8, 6, z1 + 2, 'roof_slate');
  kit.detail(x0 + 2.8, 6.95, z1 + 0.8, x0 + 9.2, 7.2, z1 + 2.2, 'roof_slate_cap');
  kit.lantern(x0 + 5.5, 4.9, z1 + 1.6);
  // pegboard on the west face: plank panel with tools
  F(x0, 2, z0 + 2, x0, 4, z0 + 7, 'plank');
  kit.detail(x0 - 0.3, 1.8, z0 + 1.8, x0, 4.2, z0 + 7.2, 'plank_dark');
  for (const [z, h, c] of [[2.5, 1.2, 'steel'], [3.6, 0.8, 'brass'], [4.6, 1.3, 'steel'], [5.6, 0.7, 'copper_cw'], [6.4, 1.0, 'steel']]) {
    kit.detail(x0 - 0.25, 3.8 - h, z0 + z, x0 - 0.05, 3.8, z0 + z + 0.3, c);
  }
  // east face windows
  for (const z of [z0 + 3, z0 + 6]) { F(x1, 2, z, x1, 3, z, 'window'); F(x1, 7, z, x1, 8, z, 'window'); }
  // north face: small windows and a hatch
  for (const x of [x0 + 3, x0 + 8]) F(x, 7, z0, x + 1, 8, z0, 'window');
  F(x0 + 5, 7, z0, x0 + 6, 9, z0, 'door');
  // roof: gable along x, five layers, caps
  for (let i = 0; i < 5; i++) F(x0, 11 + i, z0 + i, x1, 11 + i, z1 - i, i === 4 ? 'roof_slate_cap' : 'roof_slate');
  F(x0 + 1, 11, z0 + 1, x1 - 1, 15, z1 - 1, 'air');
  for (let i = 0; i < 5; i++) { F(x0, 11 + i, z0 + i, x1, 11 + i, z0 + i, 'roof_slate'); F(x0, 11 + i, z1 - i, x1, 11 + i, z1 - i, 'roof_slate'); }
  F(x0, 15, z0 + 4, x1, 15, z0 + 5, 'roof_slate_cap');
  // gable ends: plaster triangles with a round attic window
  for (const x of [x0, x1]) for (let i = 0; i < 4; i++) F(x, 11 + i, z0 + 1 + i, x, 11 + i, z1 - 1 - i, 'plaster');
  F(x1, 12, z0 + 4, x1, 12, z0 + 5, 'window');
  F(x0, 12, z0 + 4, x0, 12, z0 + 5, 'window');
  // eaves lip
  kit.detail(x0 - 0.2, 10.75, z0 - 0.2, x1 + 1.2, 11.0, z0 + 0.1, 'roof_slate_cap');
  kit.detail(x0 - 0.2, 10.75, z1 + 0.9, x1 + 1.2, 11.0, z1 + 1.2, 'roof_slate_cap');
  // dormer on the south slope with a lit window
  F(x0 + 5, 11, z1 - 1, x0 + 6, 12, z1 - 1, 'plaster');
  F(x0 + 5, 12, z1 - 1, x0 + 6, 12, z1 - 1, 'window');
  F(x0 + 5, 13, z1 - 1, x0 + 6, 13, z1 - 1, 'roof_slate_cap');
  // chimney, brick, east end, rising to y 15 (cap detail stays inside 16)
  F(x1 - 2, 6, z0 + 2, x1 - 1, 14, z0 + 3, 'brick');
  F(x1 - 2, 15, z0 + 2, x1 - 1, 15, z0 + 3, 'stone');
  kit.anchor('lodgeChimney', x1 - 1, 16, z0 + 3);
  // the mannequin on the porch: stand, steel-blue overalls, red scarf, cap
  const mx = x0 + 1.5;
  kit.detail(mx - 0.4, 0, z1 + 1.1, mx + 0.4, 0.2, z1 + 1.9, 'plank_dark');
  kit.detail(mx - 0.08, 0.2, z1 + 1.4, mx + 0.08, 1.2, z1 + 1.6, 'plank_dark');
  kit.detail(mx - 0.45, 1.2, z1 + 1.25, mx + 0.45, 2.7, z1 + 1.75, 'steel_blue');
  kit.detail(mx - 0.2, 2.7, z1 + 1.35, mx + 0.2, 2.95, z1 + 1.65, 'cloth_red');
  kit.detail(mx - 0.25, 2.95, z1 + 1.3, mx + 0.25, 3.45, z1 + 1.7, 'skin_a');
  kit.detail(mx - 0.3, 3.45, z1 + 1.25, mx + 0.3, 3.7, z1 + 1.75, 'hat');
  kit.detail(mx - 0.18, 1.6, z1 + 1.75, mx + 0.18, 2.1, z1 + 1.8, 'brass');
  kit.anchor('lodgeDoor', x0 + 6, 0, z1 + 1);
  kit.anchor('lodgePorch', x0 + 5.5, 0, z1 + 2);
  kit.count('lodge');
}

export function depot(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cells(at, 16, 10);
  const x1 = x0 + 15;
  const z1 = z0 + 9;
  const F = (a, b, c, d, e, f, n) => kit.fill(a, b, c, d, e, f, n);
  F(x0, 0, z0, x1, 0, z1, 'plank_dark');
  F(x0, 0, z0, x1, 0, z0, 'stone');
  // back and side walls: plank over a stone base
  F(x0, 1, z0, x1, 9, z0, 'plank_dark');
  F(x0, 1, z0, x0, 9, z1, 'plank_dark');
  F(x1, 1, z0, x1, 9, z1, 'plank_dark');
  F(x0, 1, z0, x1, 1, z0, 'stone');
  for (const x of [x0 + 4, x0 + 8, x0 + 12]) F(x, 1, z0 + 1, x, 9, z0 + 1, 'timber');
  // front posts (south), open between them, with a beam and a hanging sign board (no words)
  for (const x of [x0, x0 + 5, x0 + 10, x1]) F(x, 1, z1, x, 8, z1, 'timber');
  F(x0, 9, z1, x1, 9, z1, 'timber');
  // mono-pitch roof: high at the back (y 10) falling to the front (y 8): 10 deep, layers of slate, overhang detail
  for (let z = z0; z <= z1; z++) {
    const y = 10 - Math.floor(((z - z0) * 2) / 9);
    F(x0, y, z, x1, y, z, y === 10 ? 'roof_slate_cap' : 'roof_slate');
    F(x0, y - 1, z, x0, y - 1, z, 'timber');
    F(x1, y - 1, z, x1, y - 1, z, 'timber');
  }
  kit.detail(x0 - 0.3, 9.6, z1 + 0.4, x1 + 1.3, 9.85, z1 + 1.1, 'roof_slate_cap');
  // shelves along the back: three levels, parts on them
  for (const y of [2, 5, 8]) F(x0 + 1, y, z0 + 1, x1 - 1, y, z0 + 2, 'plank');
  for (const x of [x0 + 1, x0 + 5, x0 + 9, x0 + 13]) F(x, 1, z0 + 1, x, 8, z0 + 2, 'timber');
  const gearCols = ['brass', 'iron', 'copper_cw', 'steel'];
  for (let i = 0; i < 3; i++) {
    gearXY(kit, x0 + 3 + i * 4, 4, z0 + 2, 1.4, gearCols[i % 4], { teeth: 6, spokes: 0, hubName: 'iron' });
    gearXY(kit, x0 + 3 + i * 4, 7, z0 + 2, 1.2, gearCols[(i + 1) % 4], { teeth: 6, spokes: 0, hubName: 'iron', ringW: 1.0 });
  }
  for (let i = 0; i < 4; i++) { // wheels standing on the lowest shelf
    kit.detail(x0 + 1.6 + i * 3.6, 3, z0 + 1.2, x0 + 2.8 + i * 3.6, 4.2, z0 + 2.4, 'iron');
    kit.detail(x0 + 1.95 + i * 3.6, 3.35, z0 + 2.4, x0 + 2.45 + i * 3.6, 3.85, z0 + 2.55, 'brass');
  }
  for (let i = 0; i < 4; i++) kit.detail(x0 + 1.6 + i * 3.6, 6, z0 + 1.2, x0 + 3.0 + i * 3.6, 7.0, z0 + 2.3, i % 2 ? 'copper_cw' : 'steel_blue');
  // lit hanging work lamp inside and a lantern at each end
  kit.lantern(x0 + 8, 6.9, z0 + 6);
  kit.lantern(x1 + 0.5, 7, z1);
  // the crane arm: a post by the east end, a jib 5 m (10 blocks) out over the front, hook
  F(x1 + 1, 0, z1 - 1, x1 + 2, 10, z1, 'iron');
  F(x1 + 1, 11, z1 - 1, x1 + 2, 11, z1, 'brass');
  kit.detail(x1 - 8.2, 10.3, z1 - 0.6, x1 + 1.2, 11.0, z1 - 0.4, 'steel_blue'); // the arm toward the west, over the front
  kit.detail(x1 - 8.2, 10.0, z1 - 0.7, x1 + 1.2, 10.3, z1 - 0.3, 'iron');
  for (let x = x1 - 7; x < x1; x += 2) kit.line(x, 10, z1 - 1, x + 1, 10, z1 - 1, 'iron');
  kit.detail(x1 - 8.1, 7.0, z1 - 0.55, x1 - 7.9, 10.3, z1 - 0.45, 'rope');
  kit.detail(x1 - 8.4, 6.2, z1 - 0.7, x1 - 7.6, 7.0, z1 - 0.3, 'brass');
  kit.anchor('depotCrane', x1 - 8, 11, z1);
  kit.detail(x1 + 0.3, 0, z1 + 1.1, x1 + 3, 0.9, z1 + 2.4, 'crate'); // a crate under the crane
  kit.count('depot');
}

export function crusher(rawKit, at) {
  const kit = wrap(rawKit);
  const { x0, z0 } = cells(at, 10, 8);
  const x1 = x0 + 9;
  const z1 = z0 + 7;
  const F = (a, b, c, d, e, f, n) => kit.fill(a, b, c, d, e, f, n);
  // the machine: 6 x 8 iron block on the west, crate bay on the east (x 7..9)
  F(x0, 0, z0, x0 + 5, 0, z1, 'iron');
  F(x0, 1, z0, x0 + 5, 5, z1, 'iron');
  F(x0 + 1, 1, z0 + 1, x0 + 4, 5, z1 - 1, 'air');
  // side plates and frame in steel blue with rivets
  F(x0, 1, z0, x0, 5, z1, 'steel_blue');
  F(x0 + 5, 1, z0, x0 + 5, 5, z1, 'steel_blue');
  F(x0, 5, z0, x0 + 5, 5, z0, 'steel_blue');
  F(x0, 1, z0, x0 + 5, 2, z0, 'steel_blue');
  F(x0 + 1, 1, z1, x0 + 4, 5, z1, 'air'); // the open jaw mouth (south)
  // the jaws: two toothed plates leaning in, steel, with teeth
  for (let y = 1; y <= 4; y++) {
    F(x0 + 1, y, z1 - 1, x0 + 1 + (y > 2 ? 1 : 0), y, z1 - 1, 'steel');
    F(x0 + 4 - (y > 2 ? 1 : 0), y, z1 - 1, x0 + 4, y, z1 - 1, 'steel');
  }
  for (let y = 1; y <= 4; y += 1) { kit.detail(x0 + 1, y + 0.15, z1 + 0.3, x0 + 1.3, y + 0.6, z1 + 0.75, 'iron'); kit.detail(x0 + 4.7, y + 0.15, z1 + 0.3, x0 + 5.0, y + 0.6, z1 + 0.75, 'iron'); }
  kit.detail(x0 + 1.3, 1.0, z1 - 0.1, x0 + 4.7, 4.7, z1 + 0.02, 'ink'); // dark mouth
  // hopper on top: a tapered tray, y 6..8, copper
  F(x0, 6, z0, x0 + 5, 6, z0 + 5, 'copper_cw');
  F(x0, 7, z0, x0 + 5, 8, z0 + 5, 'copper_cw');
  F(x0 + 1, 7, z0 + 1, x0 + 4, 8, z0 + 4, 'air');
  F(x0 + 1, 7, z0 + 1, x0 + 4, 7, z0 + 4, 'iron');
  F(x0 + 1, 8, z0 + 1, x0 + 2, 8, z0 + 3, 'brass'); // scrap heaped in
  F(x0 + 3, 8, z0 + 2, x0 + 4, 8, z0 + 4, 'steel');
  // flywheel on the north side (gear, vertical, 3 wide)
  gearXY(kit, x0 + 2.5, 3.5, z0, 2.4, 'brass', { teeth: 8, hubName: 'iron', spokes: 4 });
  // the aggregation crate: 3 x 3, open top, brass-corner
  F(x0 + 7, 0, z0 + 3, x1, 2, z0 + 7, 'crate');
  F(x0 + 8, 1, z0 + 4, x1 - 0, 2, z0 + 6, 'air');
  F(x0 + 8, 1, z0 + 4, x1, 1, z0 + 6, 'crate_dark');
  for (const [x, z] of [[x0 + 7, z0 + 3], [x1, z0 + 3], [x0 + 7, z0 + 7], [x1, z0 + 7]]) F(x, 0, z, x, 2, z, 'brass');
  F(x0 + 8, 2, z0 + 4, x0 + 9, 2, z0 + 4, 'steel'); // a couple of gears on top, saved
  kit.detail(x0 + 8.3, 2.0, z0 + 5.1, x0 + 9.4, 2.7, z0 + 6.0, 'copper_cw');
  // a chute from the mouth to the crate
  F(x0 + 6, 1, z0 + 5, x0 + 6, 2, z0 + 6, 'iron');
  kit.detail(x0 + 5.2, 1.4, z0 + 4.6, x0 + 7.0, 1.7, z0 + 6.4, 'steel');
  kit.lantern(x0 + 6.5, 4.2, z0 + 1.5);
  F(x0 + 6, 0, z0 + 1, x0 + 6, 3, z0 + 1, 'iron');
  kit.anchor('crusherJaws', x0 + 3, 2.5, z1 + 0.5);
  kit.anchor('crusherCrate', x0 + 8.5, 2, z0 + 5.5);
  kit.count('crusher');
}
