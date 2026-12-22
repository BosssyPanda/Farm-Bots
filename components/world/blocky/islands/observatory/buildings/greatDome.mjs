// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/greatDome.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// OBSERVATORY, OPTION A: the Great Dome with the turning slit (night, aurora).
// One block = 0.5 m. +z is SOUTH, +x EAST, y = 0 is the first course above the ground (top of block y = -1).
// build(kit, at, opts): at = { x, z } is the block the footprint is centred on; the 20 x 20 footprint covers cells at.x-10 .. at.x+9
// (the continuous range at.x-10 .. at.x+10), the same in z. opts.parts === false leaves out every movable part (the island plan calls it so).
//
// STATIC (blocks): indigo plinth y0..2 (r 10) with a pier_stone ledge ring and 16 starlight pips; white drum y3..10 (r 9) with an indigo
// skirting and cap course, 8 metal pilasters, 6 lit windows (recessed, framed) at 0, 45, 135, 180, 225, 315 degrees (0 = east, 90 = south),
// a service door with lantern on the north; the main door at the back of a 4-wide alcove on the south with 6 steps up (6 x 0.25 m treads,
// details) between two plinth cheeks with lanterns; indigo cornice y11 and a floor cap y12 (navy, with a ring of glowing aurora blocks
// where the dome meets the drum) so the dome seems to float on a line of light. Ledge rail posts, four with lantern globes.
// The dome itself is NOT in blocks: it is the part `dome` (a 1-block shell, 8 metal ribs, indigo-navy liner).
//
// MEASURED (blocky/islands/observatory/buildingsCheck.mjs): see that script; static + details + bits = 20 x 20 blocks, 25 high, exactly
// (finial star top = 25.0 blocks = 12.5 m), parts included, in rest pose. The barrel tip (+ hood) stays inside the 5 m half footprint.
//
// ANCHORS, ABSOLUTE block coordinates (kit.anchor). Relative to at they are the numbers below (add at.x, at.z):
//   domeCentre   (0, 13, 0)        the dome's turning axis meets the springline here
//   slitRim      (0, 14, 9.5)      where the slit starts at the south rim (rest pose), outer face
//   trunnion     (0, 17, 5.6)     the telescope's tilt axis
//   muzzleRest   (0, 22.9, 9.0)   the barrel tip at rest (60 degrees up, toward the south); the tube pokes ~0.5 m out of the shell
//   finialTop    (0, 25, -2.5)     top of the starlight lantern on the dome
//   door         (0, 5, 5.5)       main door, outer face (south), centre of the leaf
//   stepsFoot    (0, 0, 10)        foot of the stairs, south edge of the footprint
//   lantern0..3  the 4 steps/alcove lanterns; win0..win5 the 6 window centres (outer face)
//
// MOVABLE PARTS: DOME_PARTS = { height: 12.5, parts }, METRES, model origin = centre of the footprint on the ground. Every box is
// [x0, y0, z0, x1, y1, z1, colour, emissive?] relative to the part pivot, on a 0.05 m lattice or coarser; boxes in one part never overlap.
//   dome   pivot [0, 6.5, 0]       the dome shell + liner + ribs + finial. TURN it about the vertical through the pivot (1 turn per 60 s).
//                                  Rest pose: slit facing south (+z). The slit is 1.5 m wide (plus a 0.25 m glowing aurora strip each side),
//                                  from the second course up over the top to 0.5 m beyond the zenith.
//   yoke   pivot [0, 6.5, 2.8]    pier + fork on the dome floor. YAW it (about the vertical through its pivot) when the telescope swings
//                                  round; stays inside the dome. The trunnion is 2.6 m above the pivot.
//   scope  pivot [0, 8.5, 2.8]    the 4 m barrel (z from -0.6 to 3.4), local +z = forward. PITCH about local x (rest 60 degrees up, 0 =
//                                  level). Child of yoke: rotate it with the yoke's yaw. Slews 20 degrees per 6 s.
//   beam   pivot [0, 8.5, 2.8]    same frame as scope: a 1 m starlight beam from the muzzle (z 3.4..4.4). Hidden at rest; stretch it along local
//                                  z (about z = 3.4) to 120 for the 60 m win-moment beam. Child of scope.
// REST_POSES says how the picture draws them. domeModel() returns a fresh deep copy.

import { Raster, splitDetails, drawParts, modelBounds } from './landmarkKit.mjs';

const DOME_Y = 13; // block y of the springline
const SCOPE_PITCH = 60;
const SCOPE_Z = 2.8; // metres: the yoke stands south of the centre so the barrel clears the shell

// ---------------------------------------------------------------- the dome shell (a lattice of 0.25 m cubes; the shell itself is 0.5 m blocks)
function makeDome() {
  const r = new Raster(0.25);
  const R = 10; // blocks
  const inShell = (bx, by, bz) => {
    const d = Math.hypot(bx + 0.5, by + 0.5, bz + 0.5);
    return d < R && d >= R - 1;
  };
  const inSlit = (bx, by, bz) => bx >= -2 && bx <= 1 && bz >= -1 && by >= 1;
  const rib = (bx, bz) => {
    const cx = bx + 0.5;
    const cz = bz + 0.5;
    for (let k = 0; k < 8; k++) {
      const t = ((22.5 + 45 * k) * Math.PI) / 180;
      const dist = Math.abs(-cx * Math.sin(t) + cz * Math.cos(t));
      const dot = cx * Math.cos(t) + cz * Math.sin(t);
      if (dist < 0.4 && dot > 0 && Math.hypot(cx, cz) > 2.5) return true;
    }
    return false;
  };
  // metres-space test used by the liner: is the point inside a solid shell block?
  const solidAt = (x, y, z) => {
    const bx = Math.floor(x / 0.5);
    const by = Math.floor(y / 0.5);
    const bz = Math.floor(z / 0.5);
    return by >= 0 && inShell(bx, by, bz) && !inSlit(bx, by, bz);
  };
  // the finial first (it wins where it overlaps the shell): collar, rod, starlight lantern; at z = -1.25 m, north of the slit
  r.box(-0.25, 5.0, -1.5, 0.25, 5.25, -1.0, 'iron');
  r.box(-0.125, 5.25, -1.375, 0.125, 5.5, -1.125, 'metal');
  r.box(-0.25, 5.5, -1.5, 0.25, 6.0, -1.0, 'starlight', 1);
  for (let bx = -10; bx < 10; bx++)
    for (let bz = -10; bz < 10; bz++)
      for (let by = 0; by < 10; by++) {
        if (!inShell(bx, by, bz)) continue;
        const slit = inSlit(bx, by, bz);
        const colour = by > 0 && rib(bx, bz) ? 'metal' : 'dome_white';
        for (let a = 0; a < 2; a++)
          for (let b = 0; b < 2; b++)
            for (let c = 0; c < 2; c++) {
              const i = bx * 2 + a;
              const j = by * 2 + b;
              const k = bz * 2 + c;
              if (slit) {
                const xc = (i + 0.5) * 0.25;
                if (Math.abs(xc) >= 0.75) r.put(i, j, k, 'aurora', 1); // the glowing slit edges
              } else r.put(i, j, k, colour);
            }
      }
  // liner: a 0.25 m navy skin on the inside of the shell, so the inside of the dome reads dark through the slit
  for (let i = -20; i < 20; i++)
    for (let k = -20; k < 20; k++)
      for (let j = 0; j < 20; j++) {
        const px = (i + 0.5) * 0.25;
        const py = (j + 0.5) * 0.25;
        const pz = (k + 0.5) * 0.25;
        const rho = Math.hypot(px, py, pz);
        if (rho < 4.25 || rho >= 4.5 || r.has(i, j, k)) continue;
        const s = (rho + 0.6) / rho;
        if (solidAt(px * s, py * s, pz * s)) r.put(i, j, k, 'board_navy');
      }
  return r.boxes([0, 0, 0]);
}

function makeYoke() {
  const r = new Raster(0.05);
  const B = (...a) => r.box(...a);
  // trunnion pins (brass) first; the trunnion is 2.0 m above the pivot
  B(0.6, 1.8, -0.12, 0.7, 2.2, 0.12, 'brass');
  B(-0.7, 1.8, -0.12, -0.6, 2.2, 0.12, 'brass');
  B(0.5, 1.5, -0.18, 0.6, 2.4, 0.18, 'iron'); // fork arms
  B(-0.6, 1.5, -0.18, -0.5, 2.4, 0.18, 'iron');
  B(-0.6, 1.3, -0.45, 0.6, 1.5, 0.45, 'iron'); // head block
  B(-0.4, 0.55, -0.4, 0.4, 0.65, 0.4, 'brass'); // band
  B(-0.35, 0.15, -0.35, 0.35, 1.3, 0.35, 'metal'); // the pier
  B(-0.7, 0, -0.7, 0.7, 0.15, 0.7, 'iron'); // base plate
  return r.boxes([0, 0, 0]);
}

function makeScope() {
  const r = new Raster(0.05);
  const B = (...a) => r.box(...a);
  // front first: glowing lens plug and the hood ring (light metal, so it reads against the dark sky)
  B(-0.45, -0.45, 3.3, 0.45, 0.45, 3.4, 'aurora', 1);
  B(-0.55, 0.45, 3.0, 0.55, 0.55, 3.4, 'metal');
  B(-0.55, -0.55, 3.0, 0.55, -0.45, 3.4, 'metal');
  B(-0.55, -0.45, 3.0, -0.45, 0.45, 3.4, 'metal');
  B(0.45, -0.45, 3.0, 0.55, 0.45, 3.4, 'metal');
  B(-0.7, -0.1, -0.1, 0.7, 0.1, 0.1, 'brass'); // trunnion axle
  B(-0.5, -0.5, 0.7, 0.5, 0.5, 0.85, 'indigo'); // dark bands on the brass tube
  B(-0.5, -0.5, 1.7, 0.5, 0.5, 1.85, 'indigo');
  B(-0.5, -0.5, 2.7, 0.5, 0.5, 2.85, 'indigo');
  B(-0.1, 0.55, 1.0, 0.1, 0.75, 2.3, 'iron'); // finder scope and its two brackets
  B(-0.15, 0.45, 1.1, 0.15, 0.55, 1.25, 'iron');
  B(-0.15, 0.45, 2.0, 0.15, 0.55, 2.15, 'iron');
  B(-0.3, -0.3, -1.0, 0.3, 0.3, -0.6, 'iron'); // counterweight at the breech
  B(-0.1, -0.75, -0.5, 0.1, -0.45, -0.25, 'metal'); // eyepiece
  B(-0.45, -0.45, -0.6, 0.45, 0.45, 3.0, 'brass'); // the tube
  return r.boxes([0, 0, 0]);
}

const BEAM = [[-0.1, -0.1, 3.4, 0.1, 0.1, 4.4, 'starlight', 1]];

export const DOME_PARTS = {
  height: 12.5,
  parts: {
    dome: { pivot: [0, DOME_Y / 2, 0], boxes: makeDome() },
    yoke: { pivot: [0, 6.5, SCOPE_Z], boxes: makeYoke() },
    scope: { pivot: [0, 8.5, SCOPE_Z], boxes: makeScope() },
    beam: { pivot: [0, 8.5, SCOPE_Z], boxes: BEAM },
  },
};
export const REST_POSES = { scope: { rx: SCOPE_PITCH, ry: 0 } };
export const HIDDEN_AT_REST = ['beam'];
export function domeModel() {
  return JSON.parse(JSON.stringify(DOME_PARTS));
}
export function domeBounds() {
  return modelBounds(DOME_PARTS, REST_POSES, HIDDEN_AT_REST);
}

// ---------------------------------------------------------------- the static building
export function build(rawKit, at, opts = {}) {
  const kit = splitDetails(rawKit);
  const ax = at.x;
  const az = at.z;
  const S = (x, y, z, c) => kit.set(ax + x, y, az + z, c);
  const F = (x0, y0, z0, x1, y1, z1, c) => kit.fill(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c);
  const D = (x0, y0, z0, x1, y1, z1, c, o) => kit.detail(ax + x0, y0, az + z0, ax + x1, y1, az + z1, c, o);
  const deg = (t) => (t * Math.PI) / 180;

  // ---- plinth y0..1 (r 10): indigo, with a pier_stone ledge ring on top between r 9 and 10
  // ---- drum y2..10 (r 9): indigo skirting, white wall, indigo cap course; cornice y11 (r 10); floor cap y12 (navy inside, a ring of aurora
  //      light where the dome sits)
  for (let z = -10; z <= 9; z++)
    for (let x = -10; x <= 9; x++) {
      const d = Math.hypot(x + 0.5, z + 0.5);
      if (d >= 10) continue;
      S(x, 0, z, 'indigo');
      S(x, 1, z, d >= 9 ? 'pier_stone' : 'indigo');
      if (d < 9) for (let y = 2; y <= 10; y++) S(x, y, z, y === 2 || y === 10 ? 'indigo' : 'dome_white');
      S(x, 11, z, 'indigo');
      S(x, 12, z, d >= 9 ? 'aurora' : 'board_navy');
    }
  // 8 pilasters (metal, 1 block proud of the drum) between the windows, at 22.5 + 45k degrees
  for (let k = 0; k < 8; k++) {
    const t = deg(22.5 + 45 * k);
    for (let z = -10; z <= 9; z++)
      for (let x = -10; x <= 9; x++) {
        const cx = x + 0.5;
        const cz = z + 0.5;
        const d = Math.hypot(cx, cz);
        const dot = cx * Math.cos(t) + cz * Math.sin(t);
        const perp = Math.abs(-cx * Math.sin(t) + cz * Math.cos(t));
        if (d < 10 && d >= 8.5 && dot > 0 && perp < 0.75) for (let y = 3; y <= 9; y++) S(x, y, z, y === 9 && d >= 9 ? 'violet_glow' : 'metal');
      }
  }
  // ledge pips: starlight blocks in the ledge, between the rail posts
  for (let k = 0; k < 16; k++) {
    const t = deg(22.5 * k + 11.25);
    if (Math.abs(22.5 * k + 11.25 - 90) < 30) continue; // not on the steps
    S(Math.floor(9.5 * Math.cos(t)), 1, Math.floor(9.5 * Math.sin(t)), 'starlight');
  }

  // ---- six lit windows (recessed one block, framed in indigo with a stone sill)
  const WINDOWS = [0, 45, 135, 180, 225, 315];
  WINDOWS.forEach((th, n) => {
    const t = deg(th);
    const ux = Math.cos(t);
    const uz = Math.sin(t);
    for (let z = -10; z <= 9; z++)
      for (let x = -10; x <= 9; x++) {
        const cx = x + 0.5;
        const cz = z + 0.5;
        const d = Math.hypot(cx, cz);
        const dot = cx * ux + cz * uz;
        const perp = Math.abs(-cx * uz + cz * ux);
        if (d >= 9 || d < 7.0 || dot < 6.5) continue;
        const outer = d >= 8.0;
        if (perp <= 1.1) {
          for (let y = 4; y <= 7; y++) S(x, y, z, outer ? 'air' : 'window');
          if (outer) {
            S(x, 3, z, 'pier_stone');
            S(x, 8, z, 'indigo');
          }
        } else if (perp <= 1.7 && outer) {
          for (let y = 4; y <= 7; y++) S(x, y, z, 'indigo');
          S(x, 3, z, 'pier_stone');
          S(x, 8, z, 'indigo');
        }
      }
    kit.anchor(`win${n}`, ax + 8.9 * ux, 6, az + 8.9 * uz);
  });

  // ---- main door at the back of a south alcove, with 4 steps up to a landing; plinth cheeks stay either side
  F(-2, 0, 8, 1, 1, 9, 'air'); // stairs cut
  F(-2, 2, 5, 1, 6, 9, 'air'); // the alcove (door at z = 4)
  F(-2, 1, 5, 1, 1, 7, 'pier_stone'); // landing
  F(-2, 7, 5, 1, 7, 8, 'indigo'); // soffit
  F(-2, 2, 4, 1, 5, 4, 'indigo'); // door frame
  F(-1, 2, 4, 0, 5, 4, 'door');
  F(-2, 6, 4, 1, 6, 4, 'indigo');
  D(-0.1, 2.0, 4.95, 0.1, 5.0, 5.0, 'brass'); // door strap
  D(-0.75, 3.3, 4.9, -0.6, 3.7, 5.0, 'brass'); // handles
  D(0.6, 3.3, 4.9, 0.75, 3.7, 5.0, 'brass');
  // the treads (4 x 0.25 m rise, 0.25 m run each)
  for (let i = 0; i < 4; i++) {
    const z1 = 10 - 0.5 * i;
    const top = 0.5 * (i + 1);
    D(-2, 0, z1 - 0.5, 2, top, z1, 'pier_stone');
    D(-2, top - 0.08, z1 - 0.5, 2, top, z1, i & 1 ? 'metal' : 'dome_white');
  }
  kit.lantern(ax - 2.5, 2.6, az + 9.4); // on the cheek tops
  kit.lantern(ax + 2.5, 2.6, az + 9.4);
  kit.lantern(ax - 1.6, 4.8, az + 6.3); // inside the alcove, on the walls
  kit.lantern(ax + 1.6, 4.8, az + 6.3);
  // ---- service door on the north, with a lantern
  F(-1, 2, -9, 0, 4, -9, 'door');
  F(-2, 2, -9, -2, 4, -9, 'indigo');
  F(1, 2, -9, 1, 4, -9, 'indigo');
  F(-2, 5, -9, 1, 5, -9, 'indigo');
  kit.lantern(ax, 6.4, az - 9.2);
  // ---- ledge rail posts every 22.5 degrees (skip the steps), four with lantern globes
  for (let k = 0; k < 16; k++) {
    const th = 22.5 * k;
    const t = deg(th);
    if (Math.abs(th - 90) < 25) continue;
    const px = 9.7 * Math.cos(t);
    const pz = 9.7 * Math.sin(t);
    D(px - 0.06, 2, pz - 0.06, px + 0.06, 2.7, pz + 0.06, 'iron');
    D(px - 0.1, 2.7, pz - 0.1, px + 0.1, 2.78, pz + 0.1, 'brass');
    if (k % 4 === 2) kit.lantern(ax + px, 3.2, az + pz);
  }
  // ---- anchors (absolute)
  kit.anchor('domeCentre', ax, DOME_Y, az);
  kit.anchor('slitRim', ax, 14, az + 9.5);
  kit.anchor('trunnion', ax, 17, az + 2 * SCOPE_Z);
  const tip = [0, 8.5 + 3.4 * Math.sin(deg(SCOPE_PITCH)), SCOPE_Z + 3.4 * Math.cos(deg(SCOPE_PITCH))];
  kit.anchor('muzzleRest', ax + tip[0] * 2, tip[1] * 2, az + tip[2] * 2);
  kit.anchor('finialTop', ax, 25, az - 2.5);
  kit.anchor('door', ax, 4, az + 5.5);
  kit.anchor('stepsFoot', ax, 0, az + 10);
  kit.anchor('lantern0', ax - 2.5, 2.6, az + 9.4);
  kit.anchor('lantern1', ax + 2.5, 2.6, az + 9.4);
  kit.anchor('lantern2', ax - 1.6, 4.8, az + 6.3);
  kit.anchor('lantern3', ax + 1.6, 4.8, az + 6.3);
  if (opts.parts !== false) drawParts(kit, at, DOME_PARTS, REST_POSES, HIDDEN_AT_REST);
}
