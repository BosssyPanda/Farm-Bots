// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/lodge.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Astronomer's lodge (Observatory, island 09): two storeys, indigo gable roof with the ridge running east-west, a chimney on the
// west gable, a porch with a hanging lantern on the SOUTH face (the camera side), and the Star Gazer coat on a stand beside the porch.
// FOOTPRINT 12 x 10 blocks (x 12, z 10), HEIGHT 14 blocks (chimney cap included). at = the block the footprint is centred on:
// cells at.x - 6 .. at.x + 5, at.z - 5 .. at.z + 4. Porch, steps and coat stand are INSIDE this footprint (the south wall is z = at.z + 1
// so the steps end on z = at.z + 4); the body is 10 x 7 blocks and the roof overhangs one block each way (12 x 9).
// ANCHORS (kit.anchor, ABSOLUTE blocks; relative to at in brackets):
//   lodge_chimney     [ 3.0, 14, -1 ]   top of the chimney, smoke starts here
//   lodge_porchLantern[ 0.5, 3.4, 3.4 ] the hanging lantern
//   lodge_coat        [ 4.5, 4.0, 3.5 ] the Star Gazer coat (the skin shown on a stand)
//   lodge_ridge       [ 0, 13, -1 ]    middle of the ridge, an owl perches here (y = top of the roof)
//   lodge_door        [ 0, 0, 3 ]
// No movable parts.

const W = 12;
const D = 10;

export function build(kit, at) {
  const X0 = at.x - 5;
  const X1 = at.x + 4;
  const Z0 = at.z - 5; // north wall
  const Z1 = at.z + 1; // south wall (the porch and steps take z at.z + 2 .. at.z + 4)
  const ZM = (Z0 + Z1) / 2;
  const wallColour = 'plaster_blue';

  // foundation and walls (the house body is 12 x 8 blocks, the porch takes the last 2 rows of the footprint)
  kit.fill(X0, 0, Z0, X1, 0, Z1, 'cobble');
  for (let y = 1; y <= 3; y++) kit.walls(X0, y, Z0, X1, y, Z1, wallColour);
  kit.walls(X0, 4, Z0, X1, 4, Z1, 'timber'); // the storey band
  for (let y = 5; y <= 7; y++) kit.walls(X0, y, Z0, X1, y, Z1, wallColour);
  kit.fill(X0 + 1, 4, Z0 + 1, X1 - 1, 4, Z1 - 1, 'plank_dark'); // floor between the storeys
  // corner quoins in cream
  for (const [cx, cz] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) kit.fill(cx, 1, cz, cx, 3, cz, 'cream'), kit.fill(cx, 5, cz, cx, 7, cz, 'cream');

  // gable triangles on the east and west ends, then the roof layers y 8..12 (spans of the ridge-to-eave 12, 10, 8, 6, 4)
  for (let k = 0; k < 5; k++) {
    const y = 8 + k;
    const zA = Z0 + k;
    const zB = Z1 - k;
    if (zB - zA >= 1) {
      for (const x of [X0, X1]) kit.fill(x, y, zA + 0, x, y, zB, 'plaster');
    }
    // roof layer: overhangs one block on every side
    kit.fill(X0 - 1, y, Z0 - 1 + k, X1 + 1, y, Z0 - 1 + k, k % 2 ? 'indigo' : 'indigo');
    kit.fill(X0 - 1, y, Z1 + 1 - k, X1 + 1, y, Z1 + 1 - k, 'indigo');
    // underside fill so there is no gap seen from the gable ends
    if (Z1 - k >= Z0 + k) kit.fill(X0 + 1, y, Z0 + k, X1 - 1, y, Z1 - k, 'indigo');
  }
  // ridge: a lighter cap line on the top course
  kit.fill(X0 - 1, 12, Z0 + 3, X1 + 1, 12, Z1 - 3, 'roof_slate_cap');
  // roof relief: lighter courses (every 3rd block on the southern slope is the pale shade), gable barge boards
  for (let k = 1; k < 5; k++) for (let x = X0 - 1 + (k % 2); x <= X1 + 1; x += 3) kit.set(x, 8 + k, Z1 + 1 - k, 'roof_slate');
  for (let k = 1; k < 5; k++) for (let x = X0 - 1 + (k % 2); x <= X1 + 1; x += 3) kit.set(x, 8 + k, Z0 - 1 + k, 'roof_slate');

  // chimney on the west gable: 2 x 2 from the first floor to the cap, one block inside the west wall
  const chx = X0 + 1;
  const chz = Math.floor(ZM) - 0;
  kit.fill(chx, 5, chz - 1, chx + 1, 12, chz, 'brick');
  kit.fill(chx, 13, chz - 1, chx + 1, 13, chz, 'brick');
  kit.detail(chx - 0.15, 13.7, chz - 1.15, chx + 2.15, 14, chz + 1.15, 'iron');
  kit.anchor('lodge_chimney', chx + 1, 14, chz);

  // windows. Ground storey: two on the south face either side of the door, one on each gable end, two on the north.
  const win = (x, y, z, w = 1, h = 2, face = 's') => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const xx = face === 'e' || face === 'w' ? x : x + i;
      const zz = face === 'e' || face === 'w' ? z + i : z;
      kit.set(xx, y + j, zz, 'window');
    }
    // frame, sill and shutters
    if (face === 's') {
      kit.detail(x - 0.1, y - 0.2, z + 0.9, x + w + 0.1, y, z + 1.3, 'cream');
      kit.detail(x - 0.5, y, z + 1, x - 0.1, y + h, z + 1.15, 'indigo');
      kit.detail(x + w + 0.1, y, z + 1, x + w + 0.5, y + h, z + 1.15, 'indigo');
    } else if (face === 'n') {
      kit.detail(x - 0.1, y - 0.2, z - 0.3, x + w + 0.1, y, z + 0.1, 'cream');
    } else {
      const xs = face === 'e' ? x + 1 : x - 0.3;
      kit.detail(xs, y - 0.2, z - 0.1, xs + 0.3, y, z + w + 0.1, 'cream');
    }
  };
  const doorX = at.x - 1; // two blocks wide: at.x - 1, at.x
  win(X0 + 2, 1, Z1, 2, 2);
  win(X1 - 3, 1, Z1, 2, 2);
  win(X0 + 2, 5, Z1, 2, 2);
  win(doorX, 5, Z1, 2, 2);
  win(X1 - 3, 5, Z1, 2, 2);
  win(X0 + 3, 1, Z0, 2, 2, 'n');
  win(X1 - 4, 1, Z0, 2, 2, 'n');
  win(X0 + 3, 5, Z0, 2, 2, 'n');
  win(X1 - 4, 5, Z0, 2, 2, 'n');
  win(X1, 2, Math.floor(ZM) - 1, 2, 2, 'e'); // east gable, ground
  win(X0, 2, Math.floor(ZM) - 3, 2, 2, 'w'); // west gable, ground
  kit.set(X1, 9, Math.floor(ZM), 'window'); // east gable attic round window
  kit.set(X1, 10, Math.floor(ZM), 'window');
  kit.set(X1, 9, Math.floor(ZM) - 1, 'window');
  kit.set(X1, 10, Math.floor(ZM) - 1, 'window');

  // door and porch: the door is 2 wide x 3 high in the south wall, the porch roof 6 wide x 2 deep on two posts
  kit.fill(doorX, 1, Z1, doorX + 1, 3, Z1, 'door');
  kit.detail(doorX - 0.25, 1, Z1 + 1, doorX, 3.6, Z1 + 1.2, 'cream');
  kit.detail(doorX + 2, 1, Z1 + 1, doorX + 2.25, 3.6, Z1 + 1.2, 'cream');
  kit.detail(doorX - 0.25, 3.6, Z1 + 1, doorX + 2.25, 3.9, Z1 + 1.25, 'cream');
  kit.detail(doorX + 1.35, 1.7, Z1 + 1.2, doorX + 1.6, 2.0, Z1 + 1.45, 'brass');
  // porch deck, steps
  kit.fill(doorX - 2, 0, Z1 + 1, doorX + 3, 0, Z1 + 2, 'plank_dark');
  kit.fill(doorX - 1, 0, Z1 + 3, doorX + 2, 0, Z1 + 3, 'cobble');
  // porch roof (slanted: two steps) on two posts
  for (const px of [doorX - 1.85, doorX + 3.55]) kit.detail(px, 1, Z1 + 2.5, px + 0.3, 5, Z1 + 2.8, 'timber');
  kit.detail(doorX - 2.3, 4.9, Z1 + 0.9, doorX + 4.3, 5.35, Z1 + 3.2, 'indigo');
  kit.detail(doorX - 2.1, 5.35, Z1 + 0.9, doorX + 4.1, 5.7, Z1 + 2.4, 'indigo');
  kit.detail(doorX - 2.3, 4.7, Z1 + 3.0, doorX + 4.3, 4.95, Z1 + 3.2, 'cream');
  // the porch lantern hangs from the porch roof in front of the door
  kit.detail(doorX + 0.9, 3.95, Z1 + 2.1, doorX + 1.1, 4.9, Z1 + 2.3, 'iron');
  kit.lantern(doorX + 1, 3.45, Z1 + 2.2);
  kit.anchor('lodge_porchLantern', doorX + 1, 3.45, Z1 + 2.2);
  kit.anchor('lodge_door', doorX + 1, 0, Z1 + 3);

  // the Star Gazer coat on a stand, on the east end of the porch deck
  const sx = X1 - 1.5;
  const sz = Z1 + 2.5;
  kit.fill(X1 - 2, 0, Z1 + 1, X1, 0, Z1 + 3, 'plank_dark');
  kit.detail(sx - 0.1, 0.9, sz - 0.1, sx + 0.1, 5.2, sz + 0.1, 'timber'); // pole
  kit.detail(sx - 0.7, 0.9, sz - 0.5, sx + 0.7, 1.15, sz + 0.5, 'timber'); // foot
  kit.detail(sx - 1.0, 4.35, sz - 0.12, sx + 1.0, 4.6, sz + 0.12, 'timber'); // shoulders bar
  kit.detail(sx - 0.8, 1.7, sz - 0.3, sx + 0.8, 4.35, sz + 0.3, 'indigo'); // the coat
  kit.detail(sx - 1.1, 2.9, sz - 0.25, sx - 0.8, 4.3, sz + 0.25, 'indigo'); // sleeves
  kit.detail(sx + 0.8, 2.9, sz - 0.25, sx + 1.1, 4.3, sz + 0.25, 'indigo');
  kit.detail(sx - 0.45, 4.2, sz + 0.28, sx + 0.45, 4.5, sz + 0.4, 'cream'); // collar
  for (const [px, py] of [[-0.45, 2.1], [0.3, 2.7], [-0.2, 3.4], [0.5, 3.9], [-0.55, 3.1]]) kit.detail(sx + px - 0.07, py - 0.07, sz + 0.3, sx + px + 0.07, py + 0.07, sz + 0.37, 'starlight', { emissive: 1 });
  kit.detail(sx - 0.45, 4.6, sz - 0.3, sx + 0.45, 5.0, sz + 0.3, 'indigo'); // pointed hat on the pole
  kit.detail(sx - 0.2, 5.0, sz - 0.2, sx + 0.2, 5.5, sz + 0.2, 'indigo');
  kit.anchor('lodge_coat', sx, 4, sz);
  kit.anchor('lodge_ridge', at.x, 13, at.z - 1.5);

  // walls with relief: a timber half-frame on the upper south face (posts and a diagonal), flower box under the east window
  for (let x = X0 + 1; x <= X1 - 1; x += 3) kit.detail(x + 0.4, 5, Z1 + 1, x + 0.65, 8, Z1 + 1.2, 'timber');
  kit.detail(X0 - 0.15, 4, Z0 - 0.15, X1 + 1.15, 4.7, Z0 + 0.1, 'timber');
  kit.detail(X0 - 0.15, 4, Z1 + 1.0, X1 + 1.15, 4.7, Z1 + 1.2, 'timber');
  // flower box under the left ground window
  kit.detail(X0 + 1.8, 0.75, Z1 + 1, X0 + 4.2, 1.2, Z1 + 1.5, 'plank_dark');
  for (let i = 0; i < 5; i++) kit.bit(X0 + 2.1 + i * 0.45, 1.2, Z1 + 1.25, 0.28, 0.4, 0.28, i % 2 ? 'flower_pink' : 'flower_cream', 0.6);
  // a small brass telescope on a tripod on the upper-floor sill of the north face is out of sight; the roof carries a vane instead
  kit.detail(at.x + 1.9, 12.9, at.z - 1.6, at.x + 2.1, 13.9, at.z - 1.4, 'iron');
  kit.count('lodge');
}
