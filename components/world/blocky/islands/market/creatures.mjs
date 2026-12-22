// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/creatures.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// Market Town creatures as plain data (no three.js, no DOM), in METRES, the way buildings/bossy-model.js does it.
// Origin = the ground point between the feet, y up, they face +z. Left (armL, legL, earL, legFL ...) is +x.
// Every box is [x0, y0, z0, x1, y1, z1, colourName, emissive?] relative to its part's pivot.
// Every box edge sits on a 0.025 m lattice (almost all on 0.05 m), so the picture tool draws them exactly.
// Boxes never overlap in volume inside a part, except where a look's extra boxes sit over the base on purpose.
//
// Models (height = tallest point from the ground):
//   SHOPPER  1.70 m  body, head (pivot at the neck), armL, armR (pivot at the shoulder), legL, legR (pivot at the hip)
//                    colours are ROLES: 'skin' 'hair' 'top' 'bottom' 'shoe' 'accent' (plus a few fixed names: ink, white, brass)
//   DONKEY   1.33 m at the shoulder (2.10 m to the ear tips)  body, head (pivot at the base of the neck), earL, earR,
//                    tail, legFL, legFR, legBL, legBR
//   CART     0.90 m  one static part; origin between the wheels, the shafts run to +z (toward the donkey)
//   CAT      0.45 m  sitting: body, head (pivot at the neck), tail
//   PIGEON   0.30 m  body, head (pivot at the neck), wingL, wingR (pivot at the shoulder, flat against the body at rest)

import { PALETTE } from '../../grid.mjs';

const mirror = (x0, y0, z0, x1, y1, z1, c, e) => [
  [x0, y0, z0, x1, y1, z1, c, e],
  [-x1, y0, z0, -x0, y1, z1, c, e],
];
// A box on the +x side and its twin on the -x side.
const pair = (x0, x1, y0, y1, z0, z1, c, e) => mirror(x0, y0, z0, x1, y1, z1, c, e);
const one = (x0, y0, z0, x1, y1, z1, c, e) => [[x0, y0, z0, x1, y1, z1, c, e]];
const flat = (list) => list.flat(1);

// ================================================================= SHOPPER
// Chunky and big-headed like Bossy: 0.6 m head on a 0.5 m body, 1.7 m with the hair.
const legBoxes = () => [
  [-0.1, -0.45, -0.1, 0.1, 0, 0.1, 'bottom'], // trousers (the hip is at 0.55 m)
  [-0.1, -0.55, -0.1, 0.1, -0.45, 0.15, 'shoe'], // shoe, toe forward
];
const armBoxes = () => [
  [-0.1, -0.25, -0.1, 0.1, 0.05, 0.1, 'top'], // sleeve
  [-0.1, -0.3, -0.1, 0.1, -0.25, 0.1, 'accent'], // cuff
  [-0.1, -0.5, -0.1, 0.1, -0.3, 0.1, 'skin'], // hand
];
const shopperBody = flat([
  one(-0.25, 0.5, -0.15, 0.25, 0.55, 0.15, 'bottom'), // hips
  one(-0.25, 0.55, -0.15, 0.25, 0.6, 0.15, 'accent'), // belt
  one(-0.05, 0.55, 0.15, 0.05, 0.6, 0.2, 'brass'), // buckle
  one(-0.25, 0.6, -0.15, 0.25, 1.1, 0.15, 'top'), // torso
  one(-0.2, 1.05, 0.15, 0.2, 1.1, 0.2, 'accent'), // neckerchief
]);
const shopperHead = flat([
  one(-0.1, 0, -0.1, 0.1, 0.05, 0.1, 'skin'), // neck
  one(-0.3, 0.05, -0.25, 0.3, 0.5, 0.25, 'skin'), // head
  // face: two dark eyes with a glint each, a thin smile, no nose
  pair(0.1, 0.2, 0.25, 0.35, 0.25, 0.3, 'ink'),
  pair(0.1, 0.15, 0.3, 0.35, 0.3, 0.35, 'white'),
  one(-0.075, 0.15, 0.25, 0.075, 0.175, 0.275, 'iris'),
  pair(0.075, 0.1, 0.175, 0.2, 0.25, 0.275, 'iris'),
  // hair: a cap with a fringe, sideburns and a back
  one(-0.35, 0.5, -0.3, 0.35, 0.6, 0.3, 'hair'),
  one(-0.3, 0.45, 0.25, 0.3, 0.5, 0.3, 'hair'),
  pair(0.3, 0.35, 0.25, 0.5, -0.3, 0.1, 'hair'),
  one(-0.3, 0.15, -0.3, 0.3, 0.5, -0.25, 'hair'),
]);

export const SHOPPER = {
  height: 1.7,
  parts: {
    body: { pivot: [0, 0, 0], boxes: shopperBody },
    head: { pivot: [0, 1.1, 0], boxes: shopperHead },
    armL: { pivot: [0.35, 1.05, 0], boxes: armBoxes() },
    armR: { pivot: [-0.35, 1.05, 0], boxes: armBoxes() },
    legL: { pivot: [0.15, 0.55, 0], boxes: legBoxes() },
    legR: { pivot: [-0.15, 0.55, 0], boxes: legBoxes() },
  },
};

// Six looks. Each maps the roles to palette colours; extra = optional boxes per part (local coordinates, roles allowed);
// scale (optional, default 1) is applied to the whole model by whoever draws it.
export const SHOPPER_LOOKS = [
  {
    name: 'baker',
    skin: 'skin_a', hair: 'hair_brown', top: 'cloth_blue', bottom: 'plank_dark', shoe: 'timber', accent: 'awning_saffron',
    extra: {
      head: flat([
        one(-0.3, 0.6, -0.25, 0.3, 0.7, 0.25, 'white'), // toque band
        one(-0.35, 0.7, -0.3, 0.35, 0.9, 0.3, 'white'), // puff
        one(-0.25, 0.9, -0.2, 0.25, 0.95, 0.2, 'white'),
      ]),
      body: flat([
        one(-0.2, 0.6, 0.15, 0.2, 0.95, 0.2, 'white'), // apron bib
        one(-0.25, 0.3, 0.15, 0.25, 0.55, 0.2, 'white'), // apron skirt
        one(-0.05, 0.8, 0.2, 0.05, 0.85, 0.25, 'awning_saffron'), // pocket stitch
      ]),
    },
  },
  {
    name: 'farmer',
    skin: 'skin_b', hair: 'hair_dark', top: 'cloth', bottom: 'cloth_blue', shoe: 'timber', accent: 'hay',
    extra: {
      head: flat([
        one(-0.5, 0.6, -0.45, 0.5, 0.65, 0.45, 'thatch'), // straw brim
        one(-0.35, 0.65, -0.3, 0.35, 0.7, 0.3, 'cloth_red'), // hat band
        one(-0.3, 0.7, -0.25, 0.3, 0.85, 0.25, 'thatch'), // crown
      ]),
      body: flat([
        one(-0.2, 0.6, 0.15, 0.2, 0.95, 0.2, 'cloth_blue'), // dungaree bib
        pair(0.1, 0.2, 0.95, 1.05, 0.15, 0.2, 'cloth_blue'), // straps
      ]),
    },
  },
  {
    name: 'scarf',
    skin: 'skin_c', hair: 'hair_dark', top: 'awning_plum', bottom: 'cloth', shoe: 'plank_dark', accent: 'awning_saffron',
    extra: {
      head: flat([
        one(-0.4, 0.6, -0.35, 0.4, 0.65, 0.35, 'awning_teal'), // headscarf over the crown
        one(-0.35, 0.5, 0.3, 0.35, 0.6, 0.35, 'awning_teal'), // brow band
        pair(0.35, 0.4, 0.35, 0.6, -0.3, 0.3, 'awning_teal'),
        one(-0.4, 0.3, -0.35, 0.4, 0.6, -0.3, 'awning_teal'), // falls down the back
        one(0.15, 0.55, -0.4, 0.3, 0.65, -0.35, 'awning_saffron'), // knot
      ]),
      body: flat([
        one(-0.3, 0.2, -0.2, 0.3, 0.5, 0.2, 'bottom'), // long skirt over the thighs
        one(-0.3, 0.2, 0.2, 0.3, 0.25, 0.25, 'accent'), // hem trim
      ]),
    },
  },
  {
    name: 'child',
    scale: 0.7,
    skin: 'skin_a', hair: 'hair_brown', top: 'awning_teal', bottom: 'cloth_blue', shoe: 'cloth_red', accent: 'awning_saffron',
    extra: {
      head: one(-0.1, 0.6, -0.1, 0.1, 0.75, 0.1, 'hair'), // top bun
      armL: one(-0.1, -0.55, 0.1, 0.1, -0.4, 0.35, 'bread'), // a loaf held in front
    },
  },
  {
    name: 'elder',
    skin: 'skin_b', hair: 'hair_grey', top: 'shutter_green', bottom: 'plank_dark', shoe: 'timber', accent: 'cloth',
    extra: {
      head: flat([
        one(-0.35, 0.6, -0.3, 0.35, 0.65, 0.3, 'plank_dark'), // flat cap
        one(-0.3, 0.55, 0.3, 0.3, 0.6, 0.4, 'plank_dark'), // peak
      ]),
      armR: flat([
        one(-0.05, -0.8, 0.1, 0.05, 0.3, 0.2, 'plank'), // walking stick in front of the hand
        one(-0.05, 0.3, 0.1, 0.1, 0.35, 0.2, 'plank'),
      ]),
    },
  },
  {
    name: 'tote',
    skin: 'skin_c', hair: 'hair_brown', top: 'awning_saffron', bottom: 'cloth', shoe: 'cloth_red', accent: 'awning_plum',
    extra: {
      head: flat([
        one(-0.35, 0.0, -0.4, 0.35, 0.15, -0.3, 'hair'), // long hair over the shoulders
        one(-0.3, -0.05, -0.35, 0.3, 0, -0.3, 'hair'),
        one(0.0, 0.5, 0.3, 0.1, 0.6, 0.35, 'awning_plum'), // hair slide
      ]),
      armL: flat([
        one(0.1, -0.85, -0.15, 0.4, -0.5, 0.15, 'awning_teal'), // tote bag hung from the arm
        one(0.1, -0.5, -0.05, 0.15, -0.4, 0.05, 'awning_teal'), // handle
        one(0.2, -0.5, -0.1, 0.35, -0.4, 0.1, 'bread'), // loaf poking out
      ]),
    },
  },
];

const ROLES = ['skin', 'hair', 'top', 'bottom', 'shoe', 'accent'];
// A SHOPPER with a look applied: roles turned into palette colours, the look's extra boxes added to their parts.
// Returns { height, scale, parts } in the same shape as SHOPPER (coordinates NOT scaled; draw it at `scale`).
export function shopperFor(look) {
  const paint = (c) => (ROLES.includes(c) ? look[c] : c);
  const parts = {};
  for (const [name, part] of Object.entries(SHOPPER.parts)) {
    const extra = look.extra && look.extra[name] ? look.extra[name] : [];
    parts[name] = {
      pivot: part.pivot.slice(),
      boxes: [...part.boxes, ...extra].map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], paint(b[6]), b[7]]),
    };
  }
  const tallest = Math.max(...parts.head.boxes.map((b) => parts.head.pivot[1] + b[4]));
  return { height: tallest * (look.scale || 1), scale: look.scale || 1, parts };
}

// ================================================================= DONKEY
const donkeyBody = flat([
  one(-0.3, 0.7, -0.55, 0.3, 1.25, 0.5, 'donkey'), // barrel
  one(-0.25, 0.75, 0.5, 0.25, 1.2, 0.6, 'donkey'), // chest
  one(-0.25, 0.75, -0.65, 0.25, 1.2, -0.55, 'donkey'), // rump
  one(-0.2, 0.65, -0.45, 0.2, 0.7, 0, 'donkey_muzzle'), // pale belly
  one(-0.2, 0.65, 0.15, 0.2, 0.7, 0.35, 'donkey_muzzle'),
  one(-0.05, 1.25, -0.5, 0.05, 1.3, -0.45, 'donkey_dark'), // dorsal stripe
  // saddle blanket: teal with a saffron hem, hanging over both flanks
  one(-0.3, 1.25, -0.45, 0.3, 1.3, -0.05, 'awning_teal'),
  pair(0.3, 0.35, 1.05, 1.3, -0.45, -0.05, 'awning_teal'),
  pair(0.3, 0.35, 1, 1.05, -0.45, -0.05, 'awning_saffron'),
  one(-0.05, 1.25, 0.15, 0.05, 1.3, 0.45, 'donkey_dark'),
  pair(0.05, 0.2, 1.25, 1.3, 0.15, 0.25, 'donkey_dark'), // shoulder cross
  // harness girth strap right round the barrel
  one(-0.3, 1.25, 0, 0.3, 1.3, 0.15, 'crate_dark'),
  pair(0.3, 0.35, 0.7, 1.3, 0, 0.15, 'crate_dark'),
  one(-0.3, 0.65, 0, 0.3, 0.7, 0.15, 'crate_dark'),
  pair(0.35, 0.4, 1.1, 1.2, 0.05, 0.1, 'brass'), // trace ring
]);
const donkeyHead = flat([
  // neck rises in two steps, mane behind it
  one(-0.15, 0, -0.1, 0.15, 0.15, 0.1, 'donkey'),
  one(-0.15, 0.15, 0, 0.15, 0.3, 0.2, 'donkey'),
  one(-0.05, 0, -0.15, 0.05, 0.15, -0.1, 'donkey_dark'),
  one(-0.05, 0.15, -0.05, 0.05, 0.3, 0, 'donkey_dark'),
  // long skull, pale muzzle, dark nose
  one(-0.2, 0.3, 0, 0.2, 0.6, 0.4, 'donkey'),
  one(-0.15, 0.2, 0.4, 0.15, 0.45, 0.65, 'donkey_muzzle'),
  one(-0.1, 0.25, 0.65, 0.1, 0.4, 0.7, 'donkey_dark'),
  one(-0.05, 0.6, 0.15, 0.05, 0.7, 0.25, 'donkey_dark'), // forelock
  // eyes: pale ring, dark eye
  pair(0.2, 0.25, 0.4, 0.55, 0.15, 0.3, 'donkey_muzzle'),
  pair(0.25, 0.3, 0.45, 0.55, 0.2, 0.25, 'ink'),
]);
// Ears: a straight stem and an outward-leaning upper half with a dark tip and a pale inside. Pivot at the base.
const ear = (sign) => {
  const b = [
    [-0.05, 0, -0.05, 0.1, 0.2, 0.1, 'donkey'], // paddle ears: 0.15 m wide, leaning out
    [0.0, 0.2, -0.05, 0.15, 0.4, 0.1, 'donkey'],
    [0.0, 0.4, -0.05, 0.15, 0.45, 0.1, 'donkey_dark'],
    [-0.05, 0.05, 0.1, 0.1, 0.2, 0.15, 'donkey_muzzle'], // pale inside, facing forward
    [0.0, 0.2, 0.1, 0.15, 0.4, 0.15, 'donkey_muzzle'],
  ];
  return sign > 0 ? b : b.map((x) => [-x[3], x[1], x[2], -x[0], x[4], x[5], x[6]]);
};
const donkeyLeg = () => [
  [-0.1, -0.35, -0.1, 0.1, 0, 0.1, 'donkey'],
  [-0.1, -0.6, -0.1, 0.1, -0.35, 0.1, 'donkey_dark'],
  [-0.1, -0.7, -0.1, 0.1, -0.6, 0.15, 'ink'], // hoof
];

export const DONKEY = {
  height: 2.1,
  shoulder: 1.33,
  parts: {
    body: { pivot: [0, 0, 0], boxes: donkeyBody },
    head: { pivot: [0, 1.1, 0.5], boxes: donkeyHead },
    earL: { pivot: [0.1, 1.7, 0.6], boxes: ear(1) },
    earR: { pivot: [-0.1, 1.7, 0.6], boxes: ear(-1) },
    tail: {
      pivot: [0, 1.2, -0.65],
      boxes: [
        [-0.05, -0.45, -0.1, 0.05, 0, 0, 'donkey'],
        [-0.1, -0.6, -0.15, 0.1, -0.45, 0, 'donkey_dark'],
      ],
    },
    legFL: { pivot: [0.2, 0.7, 0.35], boxes: donkeyLeg() },
    legFR: { pivot: [-0.2, 0.7, 0.35], boxes: donkeyLeg() },
    legBL: { pivot: [0.2, 0.7, -0.4], boxes: donkeyLeg() },
    legBR: { pivot: [-0.2, 0.7, -0.4], boxes: donkeyLeg() },
  },
  // Where the cart's origin sits relative to the donkey's origin, so the shafts lie along its flanks.
  cartOffset: [0, 0, -1.5],
};

// ================================================================= CART
// Wheel ring in the (z, y) plane about a centre (0, 0.35): octagon, 0.05 thick, 0.7 m across, at x0..x1.
const wheel = (x0, x1, hubX0, hubX1) => {
  const cy = 0.35;
  const boxes = [];
  const add = (u0, u1, v0, v1, c, a = x0, b = x1) => boxes.push([a, cy + v0, u0, b, cy + v1, u1, c]);
  // top bar and bottom bar
  add(-0.15, 0.15, 0.3, 0.35, 'plank_dark');
  add(-0.15, 0.15, -0.35, -0.3, 'plank_dark');
  // the two side bars
  add(0.3, 0.35, -0.15, 0.15, 'plank_dark');
  add(-0.35, -0.3, -0.15, 0.15, 'plank_dark');
  // the eight diagonal steps
  for (const su of [1, -1])
    for (const sv of [1, -1]) {
      const sp = (u0, u1, v0, v1) => add(su > 0 ? u0 : -u1, su > 0 ? u1 : -u0, sv > 0 ? v0 : -v1, sv > 0 ? v1 : -v0, 'plank_dark');
      sp(0.15, 0.25, 0.25, 0.3);
      sp(0.25, 0.3, 0.15, 0.25);
    }
  // four spokes (0.1 wide) and the brass hub
  add(-0.05, 0.05, 0.1, 0.3, 'plank');
  add(-0.05, 0.05, -0.3, -0.1, 'plank');
  add(0.1, 0.3, -0.05, 0.05, 'plank');
  add(-0.3, -0.1, -0.05, 0.05, 'plank');
  add(-0.1, 0.1, -0.1, 0.1, 'brass', hubX0, hubX1);
  return boxes;
};
const sack = (x0, z0, y0, c) => [
  [x0, y0, z0, x0 + 0.35, y0 + 0.3, z0 + 0.35, c], // body
  [x0 + 0.05, y0 + 0.3, z0 + 0.05, x0 + 0.3, y0 + 0.35, z0 + 0.3, 'rope'], // tie
  [x0 + 0.1, y0 + 0.35, z0 + 0.1, x0 + 0.25, y0 + 0.45, z0 + 0.25, c], // puffed top
];
const cartBoxes = [
  // bed
  [-0.55, 0.4, -0.7, 0.55, 0.45, 0.5, 'plank'],
  [-0.55, 0.45, -0.7, -0.5, 0.75, 0.5, 'plank'],
  [0.5, 0.45, -0.7, 0.55, 0.75, 0.5, 'plank'],
  [-0.5, 0.45, -0.7, 0.5, 0.75, -0.65, 'plank'],
  [-0.5, 0.45, 0.45, 0.5, 0.6, 0.5, 'plank'],
  // top rails
  [-0.55, 0.75, -0.7, 0.55, 0.8, -0.65, 'plank_dark'],
  [-0.55, 0.75, -0.65, -0.5, 0.8, 0.5, 'plank_dark'],
  [0.5, 0.75, -0.65, 0.55, 0.8, 0.5, 'plank_dark'],
  [-0.5, 0.6, 0.45, 0.5, 0.65, 0.5, 'plank_dark'],
  // axle, and two wheels with brass hubcaps
  [-0.6, 0.3, -0.05, 0.6, 0.35, 0.05, 'iron'],
  ...wheel(0.6, 0.7, 0.6, 0.75),
  ...wheel(-0.7, -0.6, -0.75, -0.6),
  // shafts: under the bed, then rising in steps to the donkey's flanks
  ...flat([
    pair(0.4, 0.5, 0.35, 0.4, -0.5, 0.5, 'plank_dark'),
    pair(0.4, 0.5, 0.4, 0.55, 0.5, 0.8, 'plank_dark'),
    pair(0.4, 0.5, 0.55, 0.75, 0.8, 1.1, 'plank_dark'),
    pair(0.4, 0.5, 0.75, 0.85, 1.1, 2.05, 'plank_dark'),
    pair(0.4, 0.5, 0.85, 0.9, 1.95, 2.05, 'iron'), // end cap
  ]),
  // a crossbar linking the shafts under the front board
  [-0.4, 0.35, 0.3, 0.4, 0.4, 0.4, 'plank_dark'],
  // load: three sacks and a striped melon
  ...sack(-0.5, -0.6, 0.45, 'cloth'),
  ...sack(-0.05, -0.55, 0.45, 'rope'),
  ...sack(-0.5, -0.2, 0.45, 'cloth'),
  [0.1, 0.45, -0.05, 0.45, 0.7, 0.3, 'melon'],
  [0.15, 0.7, 0, 0.2, 0.75, 0.25, 'melon'],
  [0.2, 0.7, 0, 0.25, 0.75, 0.25, 'melon_stripe'],
  [0.25, 0.7, 0, 0.3, 0.75, 0.25, 'melon'],
  [0.3, 0.7, 0, 0.35, 0.75, 0.25, 'melon_stripe'],
  [0.35, 0.7, 0, 0.4, 0.75, 0.25, 'melon'],
  [0.2, 0.5, 0.3, 0.25, 0.7, 0.35, 'melon_stripe'],
  [0.3, 0.5, 0.3, 0.35, 0.7, 0.35, 'melon_stripe'],
  [0.25, 0.75, 0.1, 0.3, 0.8, 0.15, 'leaf_dark'], // stem
];

export const CART = {
  height: 0.9,
  parts: { cart: { pivot: [0, 0, 0], boxes: cartBoxes } },
};

// ================================================================= CAT
const catBody = flat([
  one(-0.15, 0, -0.2, 0.15, 0.15, 0.1, 'ginger'), // low, round body
  pair(0.15, 0.2, 0, 0.1, -0.2, 0.05, 'ginger'), // haunches
  one(-0.05, 0, 0.1, 0.05, 0.15, 0.15, 'white'), // white chest
  pair(0.05, 0.15, 0.05, 0.15, 0.1, 0.2, 'ginger'), // front legs
  pair(0.05, 0.15, 0, 0.05, 0.1, 0.2, 'white'), // white paws
  one(-0.1, 0.15, -0.15, 0.1, 0.175, -0.1, 'brick'), // tabby stripes on the back
  one(-0.1, 0.15, -0.05, 0.1, 0.175, 0, 'brick'),
]);
const catHead = flat([
  one(-0.15, 0, -0.1, 0.15, 0.2, 0.15, 'ginger'),
  pair(0.05, 0.15, 0.2, 0.3, -0.05, 0.05, 'ginger'), // ears
  pair(0.05, 0.1, 0.2, 0.25, 0.05, 0.1, 'blush'), // inner ears
  one(-0.05, 0, 0.15, 0.05, 0.05, 0.2, 'white'), // muzzle
  one(-0.05, 0.05, 0.15, 0.05, 0.1, 0.2, 'blush'), // nose
  pair(0.05, 0.1, 0.1, 0.15, 0.15, 0.2, 'ink'), // eyes
  one(-0.025, 0.2, -0.05, 0.025, 0.225, 0.1, 'brick'), // forehead mark
]);

export const CAT = {
  height: 0.45,
  parts: {
    body: { pivot: [0, 0, 0], boxes: catBody },
    head: { pivot: [0, 0.15, 0.05], boxes: catHead },
    tail: {
      pivot: [0, 0.05, -0.2],
      boxes: flat([
        one(-0.05, 0, -0.1, 0.05, 0.1, 0, 'ginger'),
        one(-0.05, 0, -0.15, 0.05, 0.1, -0.1, 'brick'), // dark ring
        one(0.05, 0, -0.15, 0.15, 0.1, -0.1, 'ginger'),
        one(0.1, 0.1, -0.15, 0.15, 0.2, -0.1, 'white'), // white tip
      ]),
    },
  },
};

// ================================================================= PIGEON (0.025 m lattice)
const pigeonBody = flat([
  one(-0.1, 0.075, -0.15, 0.1, 0.2, 0.075, 'pigeon'),
  one(-0.075, 0.1, 0.075, 0.075, 0.15, 0.125, 'pigeon'),
  one(-0.075, 0.15, 0.075, 0.075, 0.2, 0.125, 'pigeon_neck'), // glossy breast
  one(-0.05, 0.1, -0.25, 0.05, 0.175, -0.15, 'pigeon_dark'), // tail
  pair(0.025, 0.05, 0.025, 0.075, -0.025, 0, 'blush'), // legs
  pair(0, 0.05, 0, 0.025, -0.05, 0.05, 'blush'), // feet
]);
const pigeonHead = flat([
  one(-0.05, 0, -0.05, 0.05, 0.05, 0.05, 'pigeon_neck'),
  one(-0.05, 0.05, -0.05, 0.05, 0.1, 0.05, 'pigeon'),
  one(-0.025, 0.05, 0.05, 0.025, 0.075, 0.1, 'hat_dark'), // beak
  pair(0.05, 0.075, 0.075, 0.1, 0, 0.025, 'ink'), // eyes
]);
const pigeonWing = (sign) => {
  const b = [
    [0, -0.025, -0.1, 0.025, 0.025, 0.075, 'pigeon'],
    [0, -0.075, -0.15, 0.025, -0.025, 0.05, 'pigeon_dark'],
  ];
  return sign > 0 ? b : b.map((x) => [-x[3], x[1], x[2], -x[0], x[4], x[5], x[6]]);
};

export const PIGEON = {
  height: 0.3,
  parts: {
    body: { pivot: [0, 0, 0], boxes: pigeonBody },
    head: { pivot: [0, 0.2, 0.075], boxes: pigeonHead },
    wingL: { pivot: [0.1, 0.2, 0], boxes: pigeonWing(1) },
    wingR: { pivot: [-0.1, 0.2, 0], boxes: pigeonWing(-1) },
  },
};

// ================================================================= picture tool
// Draws, left to right along x on the ground: the six shoppers, then the donkey with its cart behind it, with the cat
// and three pigeons in front. Metres become blocks (x 2). Every box is filled into a 0.025 m cell map first, and only
// cells with an open face are drawn (the picture tool orders boxes by their near corner, which is exact for equal cubes
// on one lattice). The game itself uses the exact boxes above.
export function drawCreatures(kit, at, items) {
  const ax = Math.round(at.x);
  const az = Math.round(at.z);
  const CELL = 0.025;
  const cells = new Map();
  const key = (i, j, k) => `${i},${j},${k}`;
  const snap = (v) => Math.round(v / CELL + 1e-6);
  let boxCount = 0;
  // place a part at (x, y, z) metres, rotated about y by `turns` quarter turns (0 = facing +z), scaled by s
  const place = (part, x, y, z, s = 1, turns = 0) => {
    const [px, py, pz] = part.pivot;
    for (const bx of part.boxes) {
      const [x0, y0, z0, x1, y1, z1, colour] = bx;
      if (!PALETTE[colour]) throw new Error(`unknown colour "${colour}"`);
      boxCount++;
      let ax0 = px + x0;
      let ax1 = px + x1;
      let az0 = pz + z0;
      let az1 = pz + z1;
      if (turns === 1) [ax0, ax1, az0, az1] = [az0, az1, -ax1, -ax0];
      const i0 = snap(x + ax0 * s);
      const i1 = Math.max(i0 + 1, snap(x + ax1 * s));
      const j0 = snap(y + (py + y0) * s);
      const j1 = Math.max(j0 + 1, snap(y + (py + y1) * s));
      const k0 = snap(z + az0 * s);
      const k1 = Math.max(k0 + 1, snap(z + az1 * s));
      for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) for (let k = k0; k < k1; k++) cells.set(key(i, j, k), colour);
    }
  };
  const placeModel = (parts, x, y, z, s, turns) => Object.values(parts).flat().forEach((p) => place(p, x, y, z, s, turns));
  for (const it of items) placeModel(it.parts, it.x, it.y || 0, it.z || 0, it.scale || 1, it.turns || 0);

  const c2 = CELL * 2;
  for (const [id, colour] of cells) {
    const [i, j, k] = id.split(',').map(Number);
    if (j < 0) continue;
    const open = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, c]) => !cells.has(key(i + a, j + b, k + c)));
    if (!open) continue;
    kit.detail(ax + i * c2, j * c2, az + k * c2, ax + (i + 1) * c2, (j + 1) * c2, az + (k + 1) * c2, colour);
  }
  kit.count('creature_boxes', boxCount);
}

export function build(kit, at) {
  const items = SHOPPER_LOOKS.map((look, n) => {
    const m = shopperFor(look);
    return { parts: m.parts, x: -2.5 + n * 1.0, z: 0, scale: m.scale }; // one look each, 1.0 m apart
  });
  const dx = 5.2; // the donkey, with its cart behind it
  items.push({ parts: DONKEY.parts, x: dx, z: 0 });
  items.push({ parts: CART.parts, x: dx + DONKEY.cartOffset[0], z: DONKEY.cartOffset[2] });
  items.push({ parts: CAT.parts, x: -1.2, z: 1.4 }); // the cat and three pigeons in front of the shoppers
  for (let n = 0; n < 3; n++) items.push({ parts: PIGEON.parts, x: n * 0.45, z: 1.4 + (n % 2) * 0.25 });
  drawCreatures(kit, at, items);
}
