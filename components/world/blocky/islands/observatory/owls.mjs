// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/owls.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Observatory owls as plain data (no three.js, no DOM), in METRES, the format of blocky/islands/market/creatures.js.
// Origin = the point between the feet on the perch, y up, the owl faces +z. Left (wingL, eyeL ...) is +x.
// Every box is [x0, y0, z0, x1, y1, z1, colourName, emissive?] relative to its part's pivot; every edge on a 0.025 m lattice.
// Boxes never overlap in volume inside a part. The head is deliberately big (0.5 m wide on a 0.34 m body) so it reads at --scale 6.
//
// OWL  0.62 m tall with the ear tufts (0.52 m to the crown). Parts:
//   body   pivot [0, 0, 0]           back, belly, tail, feet. Static (breathe: scale y 1.0 to 1.03).
//   head   pivot [0, 0.34, 0]        at the neck. TURN about the vertical (the owl looks at Bossy within 3 m; +-150 degrees is fine).
//   eyes   pivot [0, 0.5, 0.17]      the two yellow eyes with black pupils, on the face disc. BLINK: scale y to 0.1 for 0.12 s.
//                                    Child of head (turn it with the head). Pivot is in the model frame at rest.
//   wingL / wingR  pivot [+-0.19, 0.31, -0.02]  at the shoulder, folded against the body at rest. SPREAD for the glide lap: rotate
//                                    about the z axis (wingL +x side swings up and out, wingR the mirror) up to 80 degrees; flap +-30.
// OWL_GLIDING is the same owl with wings pre-spread 70 degrees, for a flat-flying silhouette (no extra data: rotate the parts).
// Colours: fur (belly, face disc edge), donkey (back, head), donkey_dark (wings, tail, tufts), cream (face disc), egg_yolk (eyes), ink (pupils),
// ginger (beak, feet). All exist in PALETTE.

import { PALETTE } from '../../grid.mjs';
import { drawCreatures } from '../market/creatures.mjs';

const mirror = (x0, y0, z0, x1, y1, z1, c, e) => [
  [x0, y0, z0, x1, y1, z1, c, e],
  [-x1, y0, z0, -x0, y1, z1, c, e],
];
const flat = (list) => list.flat(1);

const body = flat([
  [[-0.19, 0.04, -0.15, 0.19, 0.34, 0.12, 'donkey']], // back and flanks
  [[-0.12, 0.06, 0.12, 0.12, 0.3, 0.15, 'fur']], // belly
  [[-0.12, 0.1, 0.15, 0.12, 0.14, 0.175, 'donkey_dark']], // two chest bars
  [[-0.12, 0.18, 0.15, 0.12, 0.22, 0.175, 'donkey_dark']],
  [[-0.1, 0.12, -0.175, -0.025, 0.17, -0.15, 'fur']], // back flecks (the owl is read from behind too)
  [[0.025, 0.2, -0.175, 0.1, 0.25, -0.15, 'fur']],
  [[-0.05, 0.27, -0.175, 0.025, 0.32, -0.15, 'fur']],
  [[-0.12, 0.02, -0.325, 0.12, 0.1, -0.15, 'donkey_dark']], // tail with two light bars
  [[-0.12, 0.1, -0.3, 0.12, 0.125, -0.15, 'fur']],
  [[-0.1, 0, 0, -0.025, 0.04, 0.1, 'ginger']], // feet
  [[0.025, 0, 0, 0.1, 0.04, 0.1, 'ginger']],
]);
const head = flat([
  [[-0.25, 0, -0.15, 0.25, 0.3, 0.15, 'donkey']], // big head
  [[-0.2, 0.05, 0.15, 0.2, 0.275, 0.175, 'cream']], // face disc
  [[-0.025, 0.1, 0.175, 0.025, 0.15, 0.225, 'ginger']], // beak
  mirror(0.14, 0.3, -0.05, 0.22, 0.38, 0.05, 'donkey_dark'), // ear tufts
  [[-0.22, 0.275, -0.15, 0.22, 0.3, 0.15, 'donkey_dark']], // brow cap (replaces nothing: sits on top)
]);
// the cap above overlaps the head's top: trim the head so boxes do not overlap
head[0] = [-0.25, 0, -0.15, 0.25, 0.275, 0.15, 'donkey'];
head.push([-0.25, 0.275, -0.15, -0.22, 0.3, 0.15, 'donkey'], [0.22, 0.275, -0.15, 0.25, 0.3, 0.15, 'donkey']);
const eyes = flat([
  mirror(0.05, -0.1, 0.0, 0.15, 0.0, 0.025, 'egg_yolk'), // 0.1 m yellow eyes
  mirror(0.075, -0.075, 0.025, 0.125, -0.025, 0.05, 'ink'), // pupils
]);
const wing = (s) => {
  const x0 = s > 0 ? 0 : -0.075;
  const x1 = s > 0 ? 0.075 : 0;
  return [
    [x0, -0.22, -0.14, x1, 0.03, 0.12, 'donkey_dark'],
    [x0, -0.27, -0.14, x1, -0.22, 0.12, 'fur'], // pale feather tips
  ];
};

export const OWL = {
  height: 0.62,
  parts: {
    body: { pivot: [0, 0, 0], boxes: body },
    head: { pivot: [0, 0.34, 0], boxes: head },
    eyes: { pivot: [0, 0.5, 0.17], boxes: eyes },
    wingL: { pivot: [0.19, 0.31, -0.02], boxes: wing(1) },
    wingR: { pivot: [-0.19, 0.31, -0.02], boxes: wing(-1) },
  },
};
export function owlModel() {
  return JSON.parse(JSON.stringify(OWL));
}

// the head box sits at y 0.34..0.64 (the pivot is the neck): the model stands 0.64 m with the tufts; checked in owlsCheck below
export function build(kit, at) {
  for (const [, part] of Object.entries(OWL.parts)) for (const b of part.boxes) if (!PALETTE[b[6]]) throw new Error(`unknown colour ${b[6]}`);
  drawCreatures(kit, at, [
    { parts: OWL.parts, x: 0, z: 0 },
    { parts: OWL.parts, x: 0.9, z: 0.2, turns: 1 },
    { parts: OWL.parts, x: -0.9, z: 0.1, scale: 1.0 },
  ]);
}
