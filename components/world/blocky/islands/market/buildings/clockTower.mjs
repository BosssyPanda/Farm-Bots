// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/buildings/clockTower.js). Changes: D0, D11. To re-sync: copy the file again and re-apply the named changes.
// The Market Town clock tower: the landmark. A stone base with an arched door, a plaster shaft with corner quoins and
// narrow lit windows, a balcony ring, a brass-rimmed clock face on the south side, a cornice, an open bell chamber
// with four arches and a brass bell, a slate roof with four lit gablets, four corner pinnacles, and a verdigris spire.
// 10 x 10 blocks, 27 blocks tall (the spire tip is at y = 27). One block is half a metre.
//
// Rings, as offsets from `at` (cell x = at.x + u):  base -5..4, shaft and belfry -4..3.
// The clock hands are NOT built: the scene animates them from the anchor clockCentre.
// Anchors (set at the bottom of build()): clockCentre, bell (the pivot), spire (the tip), perch1..perch4.

// D11: the bell model lives in ../bellModel.mjs.
import { BELL } from '../bellModel.mjs';
export { BELL };

export function build(kit, at) {
  const ax = at.x;
  const az = at.z;

  const BASE = [-5, 4];
  const SHAFT = [-4, 3];

  // One cell on a wall. dir: S (+z), N (-z), E (+x), W (-x). u runs along the wall (offset from the centre edge),
  // d is the depth counted inward from the outside plane of that ring (d = 0 is the outermost layer).
  const put = (dir, [lo, hi], u, y, d, name) => {
    if (dir === 'S') kit.set(ax + u, y, az + hi - d, name);
    else if (dir === 'N') kit.set(ax + u, y, az + lo + d, name);
    else if (dir === 'E') kit.set(ax + hi - d, y, az + u, name);
    else kit.set(ax + lo + d, y, az + u, name);
  };
  const DIRS = ['S', 'E', 'N', 'W'];
  // A free box on a wall: u0..u1 along the wall, y0..y1, and p0..p1 measured OUT from the ring's outside plane.
  const dbox = (dir, [lo, hi], u0, u1, y0, y1, p0, p1, colour, opts) => {
    if (dir === 'S') kit.detail(ax + u0, y0, az + hi + 1 + p0, ax + u1, y1, az + hi + 1 + p1, colour, opts);
    else if (dir === 'N') kit.detail(ax + u0, y0, az + lo - p1, ax + u1, y1, az + lo - p0, colour, opts);
    else if (dir === 'E') kit.detail(ax + hi + 1 + p0, y0, az + u0, ax + hi + 1 + p1, y1, az + u1, colour, opts);
    else kit.detail(ax + lo - p1, y0, az + u0, ax + lo - p0, y1, az + u1, colour, opts);
  };
  const corners = [[ax - 5, az - 5], [ax + 4, az - 5], [ax - 5, az + 4], [ax + 4, az + 4]];

  // ------------------------------------------------------------------ base: y 0..3, 10 x 10, stone
  kit.fill(ax - 5, 0, az - 5, ax + 4, 3, az + 4, 'stone');
  for (let u = -5; u <= 4; u++)
    for (const dir of DIRS) {
      put(dir, BASE, u, 0, 0, 'cobble'); // dark plinth course
      put(dir, BASE, u, 3, 0, 'flagstone'); // pale ledge course (pigeons sit here)
    }
  // big pale corner quoins, long and short in turn
  for (const dir of DIRS)
    for (let y = 0; y <= 2; y++) {
      put(dir, BASE, -5, y, 0, 'flagstone');
      put(dir, BASE, 4, y, 0, 'flagstone');
      if (y % 2 === 0) {
        put(dir, BASE, -4, y, 0, 'flagstone');
        put(dir, BASE, 3, y, 0, 'flagstone');
      }
    }
  // blind arched panels on the three closed sides: recessed one block, a lit slit in each
  for (const dir of ['E', 'N', 'W']) {
    for (const u of [-3, -2, 1, 2]) {
      put(dir, BASE, u, 1, 0, 'air');
      put(dir, BASE, u, 1, 1, 'rock');
      put(dir, BASE, u, 0, 0, 'flagstone'); // sill
    }
    for (const u of [-2, 1]) {
      put(dir, BASE, u, 2, 0, 'air');
      put(dir, BASE, u, 2, 1, 'window');
    }
  }

  // ---- the arched door on the south side: a 4 wide opening one block deep, stepping in to 2 wide at the top
  for (const u of [-2, -1, 0, 1]) for (const y of [0, 1]) put('S', BASE, u, y, 0, 'air');
  for (const u of [-1, 0]) put('S', BASE, u, 2, 0, 'air');
  for (const u of [-2, -1, 0, 1]) for (const y of [0, 1]) put('S', BASE, u, y, 1, 'plank');
  for (const u of [-1, 0]) put('S', BASE, u, 2, 1, 'window'); // a lit fanlight
  put('S', BASE, -2, 2, 1, 'flagstone');
  put('S', BASE, 1, 2, 1, 'flagstone');
  // pale arch ring flush around the opening, brass keystone, a stepped threshold
  for (const y of [0, 1]) for (const u of [-3, 2]) put('S', BASE, u, y, 0, 'flagstone');
  for (const u of [-3, -2, 1, 2]) put('S', BASE, u, 2, 0, 'flagstone');
  for (const u of [-2, 1]) put('S', BASE, u, 3, 0, 'flagstone');
  for (const u of [-1, 0]) put('S', BASE, u, 3, 0, 'brass');
  for (const u of [-2, -1, 0, 1]) put('S', BASE, u, 0, 0, 'flagstone');
  // door furniture: centre rail, two straps, two handles
  dbox('S', BASE, -0.07, 0.07, 0.15, 2, -1.0, -0.88, 'timber');
  dbox('S', BASE, -2, 1, 0.35, 0.55, -1.0, -0.88, 'iron');
  dbox('S', BASE, -2, 1, 1.3, 1.5, -1.0, -0.88, 'iron');
  dbox('S', BASE, -0.55, -0.3, 0.8, 1.2, -1.0, -0.8, 'brass');
  dbox('S', BASE, 0.3, 0.55, 0.8, 1.2, -1.0, -0.8, 'brass');
  kit.count('door');

  // ------------------------------------------------------------------ shaft: y 4..18, 8 x 8, plaster
  kit.fill(ax - 4, 4, az - 4, ax + 3, 18, az + 3, 'plaster_blue');
  // pale quoins up the corners, long and short in turn
  for (const dir of DIRS)
    for (let y = 4; y <= 18; y++) {
      put(dir, SHAFT, -4, y, 0, 'plaster');
      put(dir, SHAFT, 3, y, 0, 'plaster');
      if (y % 2 === 0) {
        put(dir, SHAFT, -3, y, 0, 'plaster');
        put(dir, SHAFT, 2, y, 0, 'plaster');
      }
    }
  // string course under the balcony corbels
  for (const dir of DIRS) for (let u = -3; u <= 2; u++) put(dir, SHAFT, u, 9, 0, 'stone');

  // narrow lit windows, 1 x 3, glass flush, with a proud dark timber frame, a stone sill and a lintel: two per side
  for (const dir of DIRS)
    for (const u of [-2, 1]) {
      for (let y = 6; y <= 8; y++) put(dir, SHAFT, u, y, 0, 'window');
      put(dir, SHAFT, u, 5, 0, 'stone');
      dbox(dir, SHAFT, u - 0.14, u, 5.5, 9.0, 0, 0.14, 'timber');
      dbox(dir, SHAFT, u + 1, u + 1.14, 5.5, 9.0, 0, 0.14, 'timber');
      dbox(dir, SHAFT, u - 0.14, u + 1.14, 8.8, 9.1, 0, 0.18, 'timber');
      dbox(dir, SHAFT, u, u + 1, 7.4, 7.6, 0, 0.1, 'timber');
      dbox(dir, SHAFT, u - 0.2, u + 1.2, 5.5, 5.75, 0, 0.25, 'flagstone');
    }
  kit.count('window', 8);

  // upper storey on the three sides without the clock: one tall lit window, 2 x 4, in a pale frame under a brass lintel
  for (const dir of ['E', 'N', 'W']) {
    for (const u of [-1, 0]) {
      for (let y = 13; y <= 16; y++) {
        put(dir, SHAFT, u, y, 0, 'air');
        put(dir, SHAFT, u, y, 1, 'window');
      }
      put(dir, SHAFT, u, 17, 0, 'flagstone');
      put(dir, SHAFT, u, 12, 0, 'stone');
    }
    for (const u of [-2, 1]) for (let y = 13; y <= 17; y++) put(dir, SHAFT, u, y, 0, 'stone');
    put(dir, SHAFT, -1, 17, 0, 'brass');
    put(dir, SHAFT, 0, 17, 0, 'brass');
    dbox(dir, SHAFT, -0.07, 0.07, 13, 17, -1.0, -0.8, 'timber');
    dbox(dir, SHAFT, -1, 1, 14.9, 15.15, -1.0, -0.85, 'timber');
  }
  kit.count('window', 3);

  // hanging banners under the balcony: teal east, saffron north, plum west (the south wall has door and lantern)
  const banner = (dir, colour) => {
    dbox(dir, SHAFT, -0.95, 0.95, 8.0, 9.9, 0.02, 0.14, colour);
    dbox(dir, SHAFT, -0.6, 0.6, 7.4, 8.0, 0.02, 0.14, colour);
    dbox(dir, SHAFT, -0.25, 0.25, 7.0, 7.4, 0.02, 0.14, colour);
    dbox(dir, SHAFT, -1.1, 1.1, 9.9, 10.0, 0.0, 0.18, 'brass'); // the pole
  };
  banner('E', 'awning_teal');
  banner('N', 'awning_saffron');
  banner('W', 'awning_plum');

  // a hanging lantern over the door, on an iron arm out of the shaft wall
  {
    const lz = az + 4.45;
    dbox('S', SHAFT, -0.09, 0.09, 6.5, 6.68, 0, 0.5, 'iron'); // the arm
    kit.detail(ax - 0.04, 6.1, lz - 0.04, ax + 0.04, 6.5, lz + 0.04, 'iron'); // chain
    kit.lantern(ax, 5.55, lz);
  }

  // ------------------------------------------------------------------ balcony ring: corbels y 10, slab y 11, rail y 12
  for (let u = -5; u <= 4; u++)
    for (const dir of DIRS) {
      put(dir, BASE, u, 11, 0, 'stone');
      if (u % 2 === 0) put(dir, BASE, u, 10, 0, 'plank_dark'); // corbels
    }
  for (const [cx, cz] of corners) {
    kit.set(cx, 12, cz, 'flagstone');
    kit.detail(cx + 0.1, 13, cz + 0.1, cx + 0.9, 13.25, cz + 0.9, 'brass'); // brass cap
  }
  // a thin timber rail with a baluster in every cell; the south side is the clock; a gap on the west for the pigeons
  const railCell = (dir, k) => {
    dbox(dir, BASE, k, k + 1, 12.55, 12.8, -0.28, -0.05, 'plank_dark');
    dbox(dir, BASE, k + 0.4, k + 0.6, 12, 12.55, -0.23, -0.1, 'plank_dark');
  };
  for (let k = -4; k <= 3; k++) {
    railCell('N', k);
    railCell('E', k);
    if (k !== -1 && k !== 0) railCell('W', k);
    if (k < -3 || k > 2) railCell('S', k);
  }

  // ------------------------------------------------------------------ the clock: y 12..19 on the south side
  // Rim ring (brass), 8 x 8 minus the corners; face 6 x 6 in white. Both sit on the outside plane of the base ring.
  const CZ = az + 4;
  for (let u = -3; u <= 2; u++) {
    kit.set(ax + u, 12, CZ, 'brass');
    kit.set(ax + u, 19, CZ, 'brass');
  }
  for (let y = 13; y <= 18; y++) {
    kit.set(ax - 4, y, CZ, 'brass');
    kit.set(ax + 3, y, CZ, 'brass');
    for (let u = -3; u <= 2; u++) kit.set(ax + u, y, CZ, 'white');
  }
  // hour marks: 12 small dark squares on a circle, bigger at 12, 3, 6, 9, slightly proud of the face
  const fy = 16; // the face centre height
  const fz = az + 5; // the face plane
  for (let h = 0; h < 12; h++) {
    const a = (h * Math.PI) / 6;
    const r = 2.45;
    const px = ax + Math.sin(a) * r;
    const py = fy + Math.cos(a) * r;
    const s = h % 3 === 0 ? 0.32 : 0.22;
    kit.detail(px - s, py - s, fz, px + s, py + s, fz + 0.1, 'ink');
  }
  kit.light(ax, fy, az + 6, 12);
  kit.count('clock');

  // ------------------------------------------------------------------ cornice y 19 (10 x 10 slab), dentils y 18
  kit.fill(ax - 5, 19, az - 5, ax + 4, 19, az + 4, 'stone');
  for (let u = -5; u <= 4; u++)
    for (const dir of DIRS) {
      put(dir, BASE, u, 19, 0, 'flagstone');
      if (u % 2 !== 0 && !(dir === 'S' && u >= -4 && u <= 3)) put(dir, BASE, u, 18, 0, 'stone'); // dentils (not on the clock)
    }
  // the clock rim's top row is the cornice's south middle
  for (let u = -3; u <= 2; u++) kit.set(ax + u, 19, CZ, 'brass');
  kit.set(ax - 4, 19, CZ, 'flagstone');
  kit.set(ax + 3, 19, CZ, 'flagstone');

  // ------------------------------------------------------------------ bell chamber: y 20..22, 8 x 8 with 4 arches
  // single-block corner piers, openings 6 wide (y 20, 21) stepping in to 4 wide at y 22. A one-block ledge runs round it.
  kit.fill(ax - 3, 19, az - 3, ax + 2, 19, az + 2, 'plank_dark'); // the belfry floor
  for (let y = 20; y <= 22; y++) kit.walls(ax - 4, y, az - 4, ax + 3, y, az + 3, 'plaster');
  for (const dir of DIRS) {
    for (let y = 20; y <= 22; y++) {
      put(dir, SHAFT, -4, y, 0, 'flagstone');
      put(dir, SHAFT, 3, y, 0, 'flagstone');
    }
    // 6 wide below, 4 wide at the top (the stepped arch)
    for (const u of [-3, -2, -1, 0, 1, 2]) for (const y of [20, 21]) put(dir, SHAFT, u, y, 0, 'air');
    for (const u of [-2, -1, 0, 1]) put(dir, SHAFT, u, 22, 0, 'air');
    // arch shoulders and a brass keystone
    put(dir, SHAFT, -3, 22, 0, 'flagstone');
    put(dir, SHAFT, 2, 22, 0, 'flagstone');
    dbox(dir, SHAFT, -0.3, 0.3, 22.65, 23.0, -0.05, 0.1, 'brass');
  }
  // The bell hangs just inside the south arch (the game camera looks in from the south, so it must sit near that wall).
  const bz = az + 2.4;
  kit.detail(ax - 3, 22.5, bz - 0.3, ax + 3, 22.9, bz + 0.3, 'timber'); // the yoke, east-west
  // the lantern that sweeps the beam at night hangs in the north-east corner of the chamber
  kit.detail(ax + 1.9, 22.0, az - 2.54, ax + 2.0, 23.0, az - 2.46, 'iron');
  kit.lantern(ax + 1.95, 21.55, az - 2.5);
  // The bell itself is NOT baked into the island mesh: it is the model BELL at the top of this file (blocks, relative to the anchor `bell`),
  // built by the scene so it can swing when it is rung.
  kit.count('bell');

  // four pinnacles on the ledge corners, tall enough to frame the roof
  for (const [cx, cz] of corners) {
    kit.set(cx, 20, cz, 'stone');
    kit.set(cx, 21, cz, 'flagstone');
    kit.set(cx, 22, cz, 'stone');
    kit.detail(cx + 0.12, 23, cz + 0.12, cx + 0.88, 23.5, cz + 0.88, 'verdigris');
    kit.detail(cx + 0.28, 23.5, cz + 0.28, cx + 0.72, 24.0, cz + 0.72, 'verdigris');
    kit.detail(cx + 0.38, 24.0, cz + 0.38, cx + 0.62, 24.7, cz + 0.62, 'brass');
  }
  // a little pennant on each pinnacle, streaming toward the tower
  [['awning_plum', ax - 5, az - 5], ['awning_saffron', ax + 4, az - 5], ['awning_teal', ax - 5, az + 4], ['awning_teal', ax + 4, az + 4]].forEach(([c, cx, cz]) => {
    const east = cx > ax;
    const x0 = east ? cx + 0.38 - 0.9 : cx + 0.62;
    kit.detail(x0, 24.1, cz + 0.45, x0 + 0.9, 24.65, cz + 0.55, c);
  });

  // ------------------------------------------------------------------ roof and spire
  // y 23: eave 8 x 8, dark cap ring; y 24: 6 x 6 slate; y 25: 4 x 4 verdigris; then a half-block cap and the finial
  kit.fill(ax - 4, 23, az - 4, ax + 3, 23, az + 3, 'roof_slate');
  for (const dir of DIRS) for (let u = -4; u <= 3; u++) put(dir, SHAFT, u, 23, 0, 'roof_slate_cap');
  kit.fill(ax - 3, 24, az - 3, ax + 2, 24, az + 2, 'roof_slate');
  kit.fill(ax - 2, 24, az - 2, ax + 1, 24, az + 1, 'verdigris');
  kit.fill(ax - 2, 25, az - 2, ax + 1, 25, az + 1, 'verdigris');
  // a lit gablet in the eave on every side: plaster pediment with a window
  for (const dir of DIRS) {
    for (const u of [-2, 1]) put(dir, SHAFT, u, 23, 0, 'plaster');
    for (const u of [-1, 0]) put(dir, SHAFT, u, 23, 0, 'window');
    for (const u of [-1, 0]) put(dir, SHAFT, u, 24, 0, 'roof_slate_cap');
    dbox(dir, SHAFT, -1.1, 1.1, 24.0, 24.12, 0.0, 0.2, 'brass');
  }
  // the spire head and brass finial (all below y = 27)
  kit.detail(ax - 1.6, 26, az - 1.6, ax + 1.6, 26.3, az + 1.6, 'verdigris');
  kit.detail(ax - 1.1, 26.3, az - 1.1, ax + 1.1, 26.6, az + 1.1, 'verdigris');
  kit.detail(ax - 0.45, 26.6, az - 0.45, ax + 0.45, 26.85, az + 0.45, 'brass');
  kit.detail(ax - 0.18, 26.85, az - 0.18, ax + 0.18, 27, az + 0.18, 'brass');
  kit.count('spire');

  // ------------------------------------------------------------------ anchors
  kit.anchor('clockCentre', ax, fy, az + 6);
  kit.anchor('bell', ax, 22.5, bz);
  kit.anchor('spire', ax, 27, az);
  kit.anchor('perch1', ax + 4.5, 4, az);
  kit.anchor('perch2', ax - 4.5, 12, az);
  kit.anchor('perch3', ax + 4.5, 20, az - 1);
  kit.anchor('perch4', ax + 3.5, 24, az - 2.5);
}
