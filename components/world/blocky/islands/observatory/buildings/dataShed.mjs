// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/dataShed.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Data shed (Observatory, island 09): a long low shed of grey metal panels under a dark slate gable roof (ridge east-west), six server
// racks seen through the south windows, a vent on the ridge, a steel door with a status light, two wall lanterns. The rack lights
// blink at random: the scene (index.js) puts blinking glows on the rackLight anchors; the shed draws the racks and a fixed pattern of
// dim LEDs as blocks so it also reads without the animation.
// FOOTPRINT 20 x 12 blocks (x 20, z 12), HEIGHT 11 blocks (the vent's top). at = the centre block: cells at.x - 10 .. at.x + 9, at.z - 6 .. at.z + 5.
// ANCHORS (ABSOLUTE blocks; relative to at in brackets):
//   dataShed_door [ 0, 0, 6 ]     dataShed_lanternL / R   the two lanterns
//   dataShed_rackLight0..N  [x, y, z] each blinking light (the scene animates these; 24 of them, 4 per rack)
//   dataShed_vent [ 4, 11, 0 ]    top of the vent
// No movable parts (the blinking is a glow per anchor).

export function build(kit, at) {
  const X0 = at.x - 10;
  const X1 = at.x + 9;
  const Z0 = at.z - 6;
  const Z1 = at.z + 5;
  // plinth and walls
  kit.fill(X0, 0, Z0, X1, 0, Z1, 'stone');
  for (let y = 1; y <= 5; y++) kit.walls(X0, y, Z0, X1, y, Z1, 'metal');
  kit.fill(X0, 1, Z0, X1, 1, Z0, 'pier_stone');
  kit.fill(X0, 1, Z1, X1, 1, Z1, 'pier_stone');
  // corner posts and an eave band
  for (const [cx, cz] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) kit.fill(cx, 1, cz, cx, 5, cz, 'iron');
  kit.fill(X0, 5, Z1, X1, 5, Z1, 'iron');
  kit.fill(X0, 5, Z0, X1, 5, Z0, 'iron');
  // roof: 12, 10, 8, 6 wide on y 6..9, flat dark cap on the ridge
  for (let k = 0; k < 4; k++) {
    const y = 6 + k;
    for (const z of [Z0 + k, Z1 - k]) kit.fill(X0 - 0, y, z, X1, y, z, 'shed_roof_indigo');
    if (Z1 - k - 1 >= Z0 + k + 1) kit.fill(X0 + 1, y, Z0 + k + 1, X1 - 1, y, Z1 - k - 1, 'shed_cap_indigo');
    for (const x of [X0, X1]) kit.fill(x, y, Z0 + k, x, y, Z1 - k, 'metal');
  }
  kit.fill(X0, 9, Z0 + 4, X1, 9, Z1 - 4, 'shed_cap_indigo');
  // light courses on the south slope for relief
  for (let k = 0; k < 4; k++) for (let x = X0 + (k % 2) * 2; x <= X1; x += 4) kit.set(x, 6 + k, Z1 - k, 'pier_stone');
  // ridge vent 2 x 2 x 2 with a cap
  const vx = at.x + 3;
  kit.fill(vx, 10, at.z - 1, vx + 1, 10, at.z, 'iron');
  kit.detail(vx - 0.2, 10.8, at.z - 1.2, vx + 2.2, 11, at.z + 1.2, 'metal');
  kit.anchor('dataShed_vent', vx + 1, 11, at.z);

  // windows on the south wall: four, each 3 blocks wide x 3 high at y 2..4, a rack behind each
  const racks = [];
  const wx = [X0 + 2, X0 + 6, X0 + 10, X0 + 14];
  for (const x of wx) {
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) kit.set(x + i, 2 + j, Z1, 'board_navy');
    // two racks behind the pane (iron blocks pushed 2 deep) with LEDs on the pane side
    for (const rx of [x, x + 2]) {
      kit.fill(rx, 1, Z1 - 3, rx, 4, Z1 - 1, 'iron');
      kit.detail(rx + 0.15, 1.2, Z1 - 0.1, rx + 0.85, 4.8, Z1 + 0.2, 'iron');
      for (const [ly, c] of [[1.8, 'aurora'], [2.7, 'starlight'], [3.5, 'aurora'], [4.2, 'violet_glow']]) {
        kit.detail(rx + 0.3, ly, Z1 + 0.15, rx + 0.55, ly + 0.2, Z1 + 0.3, c, { emissive: 0.7 });
        racks.push([rx + 0.42, ly + 0.1, Z1 + 0.4]);
      }
    }
    kit.detail(x - 0.35, 1.7, Z1 + 1, x + 3.35, 2, Z1 + 1.35, 'cream');
    kit.detail(x - 0.3, 5, Z1 + 1, x + 3.3, 5.3, Z1 + 1.25, 'iron');
  }
  // north wall: two plain windows and a vent grille for relief
  for (const x of [X0 + 4, X0 + 14]) for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) kit.set(x + i, 2 + j, Z0, 'board_navy');
  for (let i = 0; i < 4; i++) kit.detail(at.x - 1.5 + i * 0.8, 3, Z0 - 0.2, at.x - 1.1 + i * 0.8, 4.6, Z0, 'iron');
  // door in the south wall, 3 wide x 4 high, status light above, steps
  const dx = at.x + 5;
  kit.fill(dx, 1, Z1, dx + 2, 4, Z1, 'iron');
  kit.fill(dx + 1, 1, Z1, dx + 1, 4, Z1, 'metal');
  kit.detail(dx - 0.3, 1, Z1 + 1, dx, 4.4, Z1 + 1.25, 'cream');
  kit.detail(dx + 3, 1, Z1 + 1, dx + 3.3, 4.4, Z1 + 1.25, 'cream');
  kit.detail(dx - 0.3, 4.4, Z1 + 1, dx + 3.3, 4.8, Z1 + 1.25, 'cream');
  kit.detail(dx + 1.2, 4.9, Z1 + 1, dx + 1.8, 5.5, Z1 + 1.3, 'aurora', { emissive: 1 });
  kit.fill(dx - 1, 0, Z1 + 1, dx + 3, 0, Z1 + 1, 'cobble');
  kit.lantern(dx - 0.9, 3.5, Z1 + 1.4);
  kit.lantern(dx + 3.9, 3.5, Z1 + 1.4);
  kit.anchor('dataShed_door', dx + 1.5, 0, Z1 + 2);
  kit.anchor('dataShed_lanternL', dx - 0.9, 3.5, Z1 + 1.4);
  kit.anchor('dataShed_lanternR', dx + 3.9, 3.5, Z1 + 1.4);
  racks.forEach((p, i) => kit.anchor(`dataShed_rackLight${i}`, p[0], p[1], p[2]));
  // a cable run from the shed west wall: three cable drums outside the west end
  for (let i = 0; i < 2; i++) {
    kit.detail(X0 - 1.6, 0, Z0 + 2 + i * 2.3, X0 - 0.2, 1.4, Z0 + 3.6 + i * 2.3, 'plank_dark');
    kit.detail(X0 - 1.4, 1.4, Z0 + 2.2 + i * 2.3, X0 - 0.4, 1.7, Z0 + 3.4 + i * 2.3, 'rope');
  }
  kit.count('data shed');
}
