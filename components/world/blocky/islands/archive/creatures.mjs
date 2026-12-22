// Ported as written from the founder-approved look sample (look-samples commit 8a8aeba, blocky/islands/archive/creatures.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Archive Tower's signature animal, the OWL, as plain data (no three.js, no DOM), in METRES, the way market/creatures.js does it.
// Origin = the ground point between the feet, y up, it faces +z. Left (wingL) is +x. Every box is
// [x0, y0, z0, x1, y1, z1, colourName, emissive?] relative to its part's pivot. Every edge sits on a 0.05 m lattice.
//
//   owlModel('tawny')  1.10 m to the ear tuft (0.95 m to the crown)   the adult on the tower ledge and on the Reading Hall ridge
//   owlModel('snowy')  same size, pale feathers                        spare look for the win moment
//   owlModel('owlet')  0.75 m   bigger head for its body, white down   the two owlets on the Hall ridge
//
// Parts: body, head (pivot at the neck, turns to follow Bossy: rotate about y), wingL / wingR (pivot at the shoulder; at rest folded
// against the body, spread by rotating about z for "the owl spreads its wings"), tail (pivot at the rump, tilts about x).
// Colours are existing palette names only: donkey / donkey_dark (feather), donkey_muzzle and fur (face disc, belly), egg_yolk (eye),
// ink (pupil), hat_dark (beak, talons).

const LOOKS = {
  tawny: { back: 'donkey', dark: 'donkey_dark', belly: 'donkey_muzzle', disc: 'fur', brow: 'donkey_dark' },
  snowy: { back: 'fur', dark: 'pigeon', belly: 'white', disc: 'white', brow: 'pigeon' },
  owlet: { back: 'fur', dark: 'donkey_muzzle', belly: 'white', disc: 'white', brow: 'donkey' },
};
const r = (v) => Math.round(v / 0.05) * 0.05; // keep every edge on the lattice
const mirror = (b) => [b, [-b[3], b[1], b[2], -b[0], b[4], b[5], b[6], b[7]]];

export function owlModel(look = 'tawny') {
  const c = LOOKS[look];
  if (!c) throw new Error(`unknown owl look "${look}"`);
  const owlet = look === 'owlet';
  const s = owlet ? 0.62 : 1;
  const head = owlet ? 1.15 : 1; // an owlet's head is large for its body
  const B = (x0, y0, z0, x1, y1, z1, col, e) => [r(x0 * s), r(y0 * s), r(z0 * s), r(x1 * s), r(y1 * s), r(z1 * s), col, e];
  const H = (x0, y0, z0, x1, y1, z1, col, e) => [r(x0 * s * head), r(y0 * s * head), r(z0 * s * head), r(x1 * s * head), r(y1 * s * head), r(z1 * s * head), col, e];

  const body = [
    B(-0.2, 0.1, -0.17, 0.2, 0.55, 0.17, c.back), // torso
    B(-0.15, 0.12, 0.17, 0.15, 0.5, 0.2, c.belly), // belly
    B(-0.1, 0.25, 0.2, 0.05, 0.3, 0.22, c.dark), // a few breast flecks, not a zip
    B(0.0, 0.35, 0.2, 0.1, 0.4, 0.22, c.dark),
    B(-0.1, 0.43, 0.2, 0.0, 0.48, 0.22, c.dark),
    B(-0.2, 0.28, -0.2, 0.2, 0.55, -0.17, c.dark), // back mantle
    // talons: two feet gripping the ledge
    ...mirror(B(0.04, 0, -0.04, 0.14, 0.1, 0.1, 'hat_dark')),
  ];
  const headBoxes = [
    H(-0.3, 0, -0.22, 0.3, 0.4, 0.22, c.back), // skull
    ...mirror(H(0.0, 0.03, 0.22, 0.3, 0.35, 0.27, c.disc)), // face discs, one each side of the beak
    ...mirror(H(0.04, 0.1, 0.27, 0.26, 0.32, 0.31, 'egg_yolk')), // big yellow eyes
    ...mirror(H(0.1, 0.16, 0.31, 0.2, 0.26, 0.34, 'ink')), // pupils, 0.1 m, looking at Bossy
    H(-0.05, 0.08, 0.27, 0.05, 0.2, 0.34, 'hat_dark'), // beak
    ...mirror(H(0.15, 0.4, -0.05, 0.28, 0.55, 0.1, c.dark)), // ear tufts
    H(-0.3, 0.38, -0.22, 0.3, 0.4, 0.22, c.dark), // dark crown line
  ];
  const wing = (side) => {
    const w = [B(0, -0.4, -0.14, 0.08, 0.02, 0.14, c.dark), B(0, -0.46, -0.1, 0.08, -0.4, 0.1, c.back)];
    return side > 0 ? w : w.map((b) => [-b[3], b[1], b[2], -b[0], b[4], b[5], b[6], b[7]]);
  };
  const tail = [B(-0.13, -0.2, -0.12, 0.13, 0.05, 0, c.dark), B(-0.13, -0.2, -0.12, 0.13, -0.15, 0, c.back)];

  const model = {
    height: 0,
    parts: {
      body: { pivot: [0, 0, 0], boxes: body },
      head: { pivot: [0, r(0.55 * s), 0], boxes: headBoxes },
      wingL: { pivot: [r(0.2 * s), r(0.5 * s), 0], boxes: wing(1) },
      wingR: { pivot: [-r(0.2 * s), r(0.5 * s), 0], boxes: wing(-1) },
      tail: { pivot: [0, r(0.25 * s), r(-0.17 * s)], boxes: tail },
    },
  };
  model.height = r(Math.max(...Object.values(model.parts).flatMap((p) => p.boxes.map((b) => p.pivot[1] + b[4]))));
  return model;
}

export const OWL = owlModel('tawny');
export const OWLET = owlModel('owlet');
