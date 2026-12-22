// Ported from the founder-approved look sample (look-samples commit 012bd1c, blocky/islands/lighthouse/buildings/lighthouseA.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// SIGNAL LIGHTHOUSE, OPTION A: the tall slim banded tower (round, cream and navy bands, brass lantern room, slate dome).
// One block = 0.5 m. +z is SOUTH, +x EAST, y = 0 is the first course above the ground (the ground top is y = -1).
// build(kit, at, opts): at = { x, z } is the block EDGE the tower axis stands on (cells at.x-6 .. at.x+5, the same in z).
// opts.parts === false leaves out the movable parts (the island plan calls it so); opts.beam === true also draws the beam.
//
// MEASURED by blocky/islands/lighthouse/checkLandmarks.mjs A (everything solid, details, vane and finial included, parts excluded):
// 12 x 12 blocks (6 x 6 m), 32 blocks (16 m) tall, exactly. Exceptions to the brief: the lantern room is 1.5 m of glass (3 rows), not 3 m,
// and the vane is only the top 1 block; the brief's 13 m gallery height is 11 m (y22), because 16 m cannot hold a 3 m lantern, a dome and a vane.
// Rows: y0 stone plinth (12 wide); y1..20 shaft in five 4-row bands (cream, navy, cream, navy, cream), radius 5.6 -> 4.05
// (11 -> 8 wide); y21 stone corbel; y22 gallery floor (11 wide) with a 24-post brass rail; y23 lantern base; y24..26 lantern
// (octagon, 8 brass posts, lit glass between); y27..30 slate flange and dome in four steps; y31 finial + vane.
// The four lantern gaps are lit glass (beacon blocks, opts.glass === false leaves them open for the lens to show). A maintenance
// ladder climbs the north face to the corbel.
// Six lit windows spiral up the shaft (one every 3 rows, 75 degrees apart). Door on the south, brass, with one lit wall lantern.
//
// ANCHORS (kit.anchor, ABSOLUTE block coordinates; relative to at they are exactly these numbers, add at.x / at.z):
//   lampCentre (0, 25.5, 0)    centre of the lamp and the lens, the beam pivot
//   gallery    (0, 23, 0)      top of the gallery floor, centre
//   doorFront  (0, 1, 5.2)     foot of the door, outside
//   lantern0   (2.5, 3.2, 5.4) wall lantern by the door (kit.lantern)
//   vaneTop    (0, 31.8, 0)    the weather vane arrow
//   railNorth  (0, 23, -5.3)   a gallery rail point (fireworks / gull perch), also railSouth (0, 23, 5.3), railEast (5.3, 23, 0), railWest (-5.3, 23, 0)
//
// MOVABLE PARTS: TOWER_A_PARTS = { height: 16, parts } in METRES, origin = (at.x, ground, at.z).
//   lens   pivot [0, 12.75, 0]   turns about the vertical axis, one turn per 8 s. Two lit lens panels (front +z and back, beacon) and
//                                two dark shutter panels (sides, lamp_off), brass frame and hub. The front panel faces +z at rest.
//   lamp   pivot [0, 12.75, 0]   the 0.7 x 0.8 x 0.7 m lit core (beacon). Does not turn; the scene flares it once per turn.
//   vane   pivot [0, 15.8, 0]    the weather vane arrow on the finial pole; turns about the vertical axis with the wind.
//   beam   BEAM_A() = beamModel(): pivot [0, 12.75, 0], a 40 m cone of 0.5 m beacon boxes along +z (additive 35 percent in the scene).
// towerAModel() returns a fresh deep copy of TOWER_A_PARTS; beamA() a fresh copy of the beam.

import { drawParts, beamModel, copyModel, lensBoxes } from '../landmarkKit.mjs';

// ---------------------------------------------------------------- movable parts (METRES)
const LAMP_Y = 12.75;
export const TOWER_A_PARTS = {
  height: 16,
  parts: {
    lens: { pivot: [0, LAMP_Y, 0], boxes: lensBoxes() },
    lamp: { pivot: [0, LAMP_Y, 0], boxes: [[-0.35, -0.4, -0.35, 0.35, 0.4, 0.35, 'beacon', 1]] },
    vane: {
      pivot: [0, 15.8, 0],
      boxes: [
        [-0.05, 0, -0.45, 0.05, 0.05, 0.4, 'brass'], // arrow shaft
        [-0.1, 0, 0.4, 0.1, 0.05, 0.5, 'signal_red'], // arrow head
        [-0.05, 0.05, -0.45, 0.05, 0.2, -0.3, 'signal_red'], // tail fin
      ],
    },
  },
};
export const towerAModel = () => copyModel(TOWER_A_PARTS);
export const beamA = () => beamModel({ lamp: [0, LAMP_Y, 0] });

// ---------------------------------------------------------------- the static tower
export function build(kit, at, opts = {}) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const D = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  const solid = (x, y, z) => kit.get(ax + x, y, az + z) !== null;

  // brackets under the gallery (eight, at 45 degree steps)
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    D(Math.sin(a) * 4.95 - 0.2, 21.0, Math.cos(a) * 4.95 - 0.2, Math.sin(a) * 4.95 + 0.2, 22.0, Math.cos(a) * 4.95 + 0.2, 'brass');
  }
  // ---- plinth, y0
  kit.cyl(ax, az, 0, 0, 6.05, 'stone');
  kit.cyl(ax, az, 0, 0, 5.0, 'cobble');

  // ---- shaft, y1..20: five 4-row bands, each one step narrower than the one below (12 -> 8 blocks), so every band
  // shows a ledge of the colour under it
  const BAND = ['cream', 'lh_navy', 'cream', 'lh_navy', 'cream'];
  const BAND_R = [5.65, 5.4, 4.95, 4.6, 4.25];
  const bandIx = (y) => Math.floor((y - 1) / 4);
  const bandOf = (y) => BAND[bandIx(y)];
  const radius = (y) => BAND_R[bandIx(y)];
  for (let y = 1; y <= 20; y++) kit.cyl(ax, az, y, y, radius(y), bandOf(y));
  // corbel under the gallery, with eight brackets
  kit.cyl(ax, az, 21, 21, 4.9, 'stone');
  kit.cyl(ax, az, 21, 21, 3.6, 'iron');

  // ---- door on the south: a niche 4 wide, 5 high, door set back, brass frame, stone lintel
  F(-2, 1, 3, 1, 5, 5, 'air');
  F(-1, 1, 3, 0, 4, 3, 'door');
  F(-2, 1, 3, -2, 4, 5, 'cream');
  F(1, 1, 3, 1, 4, 5, 'cream');
  F(-2, 5, 3, 1, 5, 5, 'stone');
  F(-1, 5, 5, 0, 5, 5, 'brass');
  D(-1.0, 1, 3.0, -0.9, 4, 5.0, 'brass'); // door jambs (brass), inside the niche
  D(0.9, 1, 3.0, 1.0, 4, 5.0, 'brass');
  D(-1.0, 4.0, 3.0, 1.0, 4.12, 5.0, 'brass'); // lintel strap
  D(-0.12, 1.9, 3.06, 0.12, 2.3, 3.2, 'brass'); // handle ring (centre seam)
  kit.lantern(ax + 2.5, 3.2, az + 5.4);
  D(2.1, 3.7, 5.0, 2.9, 3.8, 5.8, 'iron'); // lantern bracket arm
  D(-1.3, -0.0, 5.6, 1.3, 0.0, 6.0, 'stone');

  // ---- six lit windows (1 x 2 blocks) spiralling up, each framed in the opposite band colour
  const WINDOWS = [[2, 100], [6, 175], [10, 250], [14, 325], [18, 40], [10, 115]];
  for (const [y, deg] of WINDOWS) {
    const th = (deg * Math.PI) / 180;
    let cx = null;
    for (let rad = radius(y) + 0.6; rad > 2; rad -= 0.1) {
      const x = Math.floor(Math.sin(th) * rad);
      const z = Math.floor(Math.cos(th) * rad);
      if (solid(x, y, z)) {
        cx = [x, z];
        break;
      }
    }
    if (!cx) continue;
    const [x, z] = cx;
    const frame = bandOf(y) === 'cream' ? 'lh_navy' : 'cream';
    const perp = Math.abs(Math.sin(th)) > Math.abs(Math.cos(th)) ? [0, 1] : [1, 0];
    for (const s of [-1, 1]) for (const yy of [y, y + 1]) if (solid(x + s * perp[0], yy, z + s * perp[1])) S(x + s * perp[0], yy, z + s * perp[1], frame);
    for (const yy of [y - 1, y + 2]) for (const s of [-1, 0, 1]) if (solid(x + s * perp[0], yy, z + s * perp[1])) S(x + s * perp[0], yy, z + s * perp[1], frame);
    S(x, y, z, 'window');
    S(x, y + 1, z, 'window');
  }

  // ---- maintenance ladder up the north (back) face, following the setbacks: iron rails, brass rungs
  const edgeN = (y) => {
    for (let z = -9; z < 0; z++) if (solid(0, y, z) && solid(-1, y, z)) return z;
    return null;
  };
  for (let y = 1; y <= 20; y++) {
    const e = edgeN(y);
    if (e === null) continue;
    D(-0.55, y, e - 0.16, -0.4, y + 1, e, 'iron');
    D(0.4, y, e - 0.16, 0.55, y + 1, e, 'iron');
    if (y % 2 === 0) D(-0.4, y + 0.35, e - 0.1, 0.4, y + 0.5, e, 'brass');
  }
  D(-0.6, 20.5, edgeN(20) - 0.3, 0.6, 21.5, edgeN(20) - 0.16, 'brass'); // top bracket under the gallery

  // ---- gallery: navy rim, iron deck, 24 brass posts and a beaded rail
  kit.cyl(ax, az, 22, 22, 5.6, 'lh_navy');
  kit.cyl(ax, az, 22, 22, 4.7, 'iron');
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const px = Math.sin(a) * 5.15;
    const pz = Math.cos(a) * 5.15;
    D(px - 0.07, 23, pz - 0.07, px + 0.07, 24.5, pz + 0.07, 'brass');
  }
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    const px = Math.sin(a) * 5.15;
    const pz = Math.cos(a) * 5.15;
    D(px - 0.11, 24.4, pz - 0.11, px + 0.11, 24.56, pz + 0.11, 'brass');
    D(px - 0.09, 23.7, pz - 0.09, px + 0.09, 23.82, pz + 0.09, 'brass');
  }

  // ---- lantern room: octagon of 6 x 6 cells with the corners cut, 8 brass posts, four open 2-cell gaps
  const oct = [];
  for (let x = -3; x <= 2; x++) for (let z = -3; z <= 2; z++) if (!((x === -3 || x === 2) && (z === -3 || z === 2))) oct.push([x, z]);
  const onRing = ([x, z]) => x === -3 || x === 2 || z === -3 || z === 2;
  const posts = new Set(['-2,-3', '1,-3', '-2,2', '1,2', '-3,-2', '-3,1', '2,-2', '2,1']);
  for (const [x, z] of oct) S(x, 23, z, 'lh_navy');
  const glass = opts.glass === false ? 'air' : 'beacon';
  for (const [x, z] of oct) {
    if (!onRing([x, z])) continue;
    for (let y = 24; y <= 26; y++) S(x, y, z, posts.has(`${x},${z}`) ? 'brass' : glass);
  }
  F(-2, 27, -2, 1, 27, 1, 'iron');
  // inner floor; the lamp itself is the movable part 'lamp', so the room is lit by light only
  F(-2, 23, -2, 1, 23, 1, 'iron');
  kit.light(ax, 25.5, az, 15);
  kit.count('lamp_rooms');
  // slate flange and a four-step dome, then the finial
  for (const [y, r, c] of [[27, 4.2, 'roof_slate_cap'], [28, 3.6, 'roof_slate'], [29, 2.8, 'roof_slate'], [30, 1.8, 'roof_slate']]) kit.cyl(ax, az, y, y, r, c);
  D(-0.3, 31, -0.3, 0.3, 31.5, 0.3, 'brass'); // finial ball
  D(-0.04, 31.4, -0.04, 0.04, 32.0, 0.04, 'brass'); // pole to the top of the 32 rows
  D(-0.45, 30.99, -0.1, 0.45, 31.07, 0.1, 'brass'); // N-S letter bar
  D(-0.1, 30.99, -0.45, 0.1, 31.07, 0.45, 'brass'); // E-W letter bar

  // ---- anchors, absolute block coordinates
  kit.anchor('lampCentre', ax, 25.5, az);
  kit.anchor('gallery', ax, 23, az);
  kit.anchor('doorFront', ax, 1, az + 5.2);
  kit.anchor('lantern0', ax + 2.5, 3.2, az + 5.4);
  kit.anchor('vaneTop', ax, 31.8, az);
  kit.anchor('railNorth', ax, 23, az - 5.3);
  kit.anchor('railSouth', ax, 23, az + 5.3);
  kit.anchor('railEast', ax + 5.3, 23, az);
  kit.anchor('railWest', ax - 5.3, 23, az);

  if (opts.parts !== false) drawParts(kit, at, TOWER_A_PARTS);
  if (opts.beam) drawParts(kit, at, beamA());
}
