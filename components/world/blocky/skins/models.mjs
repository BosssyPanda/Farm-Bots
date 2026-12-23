// The 16 skins of Bossy as block lists (universe brief 5.2). A skin is the same panda (same four parts, same pivots, same rotors)
// with new boxes for hat, clothes and back, in metres, as in buildings/bossy-model.mjs. Colours are palette names or '#rrggbb'
// (sRGB; turned into the mesher's linear colour here), so no new texture and no new palette entry is needed. His dark eyes,
// cheeks and muzzle are never touched; his ears always stand up through (or beside) the hat. Foreman Classic is the model itself.
import { BOSSY } from '../buildings/bossy-model.mjs';

const P = BOSSY.parts;
const LIN = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const linear = (hex) => [LIN(parseInt(hex.slice(1, 3), 16) / 255), LIN(parseInt(hex.slice(3, 5), 16) / 255), LIN(parseInt(hex.slice(5, 7), 16) / 255)];
const cache = new Map();
const colour = (c) => {
  if (typeof c !== 'string' || c[0] !== '#') return c;
  if (!cache.has(c)) cache.set(c, linear(c));
  return cache.get(c);
};

const bx = (x0, y0, z0, x1, y1, z1, c, e) => [[x0, y0, z0, x1, y1, z1, c, e]];
const mir = (x0, x1, y0, y1, z0, z1, c, e) => [...bx(x0, y0, z0, x1, y1, z1, c, e), ...bx(-x1, y0, z0, -x0, y1, z1, c, e)];
const flat = (...lists) => lists.flat(1);
const recolor = (boxes, map) => boxes.map((b) => (map[b[6]] ? [b[0], b[1], b[2], b[3], b[4], b[5], map[b[6]], b[7]] : b));

// What a skin takes away from the classic model.
const noHat = (h) => h.filter((b) => b[6] !== 'hat' && b[6] !== 'hat_dark' && b[6] !== 'lantern');
const noCloth = (b) => b.filter((x) => x[6] !== 'vest' && x[6] !== 'vest_dark' && x[6] !== 'cream');
const noPack = (b) => b.filter((x) => !(x[3] <= 0.31 && x[0] >= -0.31 && x[2] < -0.3 && x[1] >= 0.69 && x[1] < 1.5));
const noLegs = (b) => b.filter((x) => x[6] !== 'ink');
const feet = (c) => mir(0.06, 0.46, 0, 0.1, -0.22, 0.38, c);
const legsOf = (c, from = 0.1, to = 0.4) => mir(0.08, 0.44, from, to, -0.2, 0.18, c);
const INK = '#2A2421';
const BRASS = '#C8962E';
const BRASS_LIGHT = '#E6B84A';
const CREAM = '#F1E3C6';
const WHITE = '#F7F4EE';

// The shape of Bossy's vest: a hem and a body, in any two colours.
const vest = (main, dark, top = 1.42) => flat(bx(-0.54, 0.68, -0.4, 0.54, 0.76, 0.4, dark), bx(-0.52, 0.76, -0.38, 0.52, top, 0.38, main));
// The drone-pack's light, on whatever the back now is: z0 is the back's outer face.
const lamp = (y, z0 = -0.8) => bx(-0.1, y, z0 - 0.06, 0.1, y + 0.16, z0, 'lantern', 1);
// Arms: forearm, hand and sleeve, each its own colour. The clipboard stays unless `hold` replaces it.
function arms({ sleeve, forearm, hand, cuff, hold, side }) {
  const mk = (boxes) =>
    boxes.map((b) => {
      const [x0, y0, z0, x1, y1, z1, c] = b;
      if (c === 'ink' && y1 === -0.2) return [x0, y0, z0, x1, y1, z1, forearm ?? c];
      if (c === 'ink') return [x0, y0, z0, x1, y1, z1, hand ?? forearm ?? c];
      if (c === 'vest') return [x0, y0, z0, x1, y1, z1, sleeve];
      return b;
    });
  const l = P.armL.boxes;
  const clip = l.filter((b) => b[6] === 'timber' || b[6] === 'paper' || b[6] === 'iron');
  const rest = l.filter((b) => !clip.includes(b));
  const cuffs = cuff ? bx(-0.18, -0.3, -0.18, 0.18, -0.2, 0.18, cuff) : [];
  const left = [...mk(hold ? rest : l), ...cuffs, ...(hold ?? []), ...(side?.left ?? [])];
  const right = [...mk(P.armR.boxes), ...cuffs, ...(side?.right ?? [])];
  return { armL: { pivot: P.armL.pivot, boxes: left }, armR: { pivot: P.armR.pivot, boxes: right } };
}
const tips = (c) => P.rotors.map((r) => ({ pivot: r.pivot, boxes: recolor(r.boxes, { vest: c }) }));

function build(o) {
  const { armL, armR } = o.arms;
  const fin = (part) => ({ pivot: part.pivot, boxes: part.boxes.map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], colour(b[6]), b[7]]) });
  return {
    body: fin({ pivot: P.body.pivot, boxes: o.body }),
    head: fin({ pivot: P.head.pivot, boxes: o.head }),
    armL: fin(armL),
    armR: fin(armR),
    rotors: (o.rotors ?? P.rotors).map(fin),
  };
}

const headBase = () => noHat(P.head.boxes);
const bodyBase = () => noPack(noCloth(P.body.boxes));

// ---------------------------------------------------------------- 2 Straw Hat
function strawHat() {
  const straw = '#E3BB62';
  const strawDark = '#C89A40';
  const red = '#C9503C';
  const head = flat(
    headBase(),
    bx(-1.05, 0.85, -0.92, 1.05, 0.91, 0.98, straw),
    bx(-1.05, 0.84, -0.92, 1.05, 0.85, 0.98, strawDark),
    bx(-0.6, 0.91, -0.52, 0.6, 1.16, 0.52, straw),
    bx(-0.5, 1.16, -0.42, 0.5, 1.22, 0.42, strawDark),
    bx(-0.63, 0.91, -0.55, 0.63, 1.02, 0.55, red),
    bx(0.4, 1.0, 0.52, 0.47, 1.3, 0.58, '#E7BC62'),
    bx(0.37, 1.24, 0.52, 0.5, 1.42, 0.58, '#D8A84E'),
  );
  const body = flat(
    bodyBase(),
    vest('#D8A84E', '#B98826'),
    mir(0.3, 0.42, 0.76, 1.04, 0.38, 0.44, CREAM),
    bx(-0.5, 1.3, -0.42, 0.5, 1.46, 0.42, red),
    bx(-0.2, 1.12, 0.4, 0.2, 1.3, 0.46, red),
    bx(-0.1, 1.0, 0.4, 0.1, 1.12, 0.46, red),
    // the wicker basket with a sheaf of wheat
    bx(-0.3, 0.78, -0.78, 0.3, 1.42, -0.38, '#B88A55'),
    bx(-0.3, 0.98, -0.79, 0.3, 1.04, -0.38, '#8E6A3E'),
    bx(-0.3, 1.2, -0.79, 0.3, 1.26, -0.38, '#8E6A3E'),
    bx(-0.33, 1.4, -0.81, 0.33, 1.47, -0.36, '#8E6A3E'),
    bx(-0.22, 1.47, -0.7, -0.14, 1.8, -0.62, 'wheat'),
    bx(-0.06, 1.47, -0.7, 0.02, 1.86, -0.62, 'wheat'),
    bx(0.12, 1.47, -0.7, 0.2, 1.78, -0.62, 'wheat'),
    bx(-0.26, 1.7, -0.74, -0.1, 1.88, -0.58, '#E7BC62'),
    bx(-0.1, 1.78, -0.74, 0.06, 1.96, -0.58, '#E7BC62'),
    bx(0.08, 1.68, -0.74, 0.24, 1.86, -0.58, '#E7BC62'),
    lamp(0.86, -0.78),
  );
  return build({ head, body, arms: arms({ sleeve: '#D8A84E', cuff: '#B98826' }), rotors: tips(red) });
}

// ---------------------------------------------------------------- 3 Overalls
function overalls() {
  const denim = '#3A5F8A';
  const denimDark = '#2E4B6E';
  const shirt = '#C9503C';
  const yellow = '#F2C230';
  const head = flat(
    headBase(),
    bx(-0.66, 0.9, -0.5, 0.66, 1.1, 0.58, '#B8935A'),
    bx(-0.5, 1.1, -0.4, 0.5, 1.16, 0.46, '#9C7A48'),
    bx(-0.42, 0.87, 0.58, 0.42, 0.94, 0.94, '#6B4A2F'),
    bx(-0.06, 1.16, -0.06, 0.06, 1.22, 0.06, '#6B4A2F'),
  );
  const body = flat(
    noLegs(bodyBase()),
    bx(-0.52, 0.76, -0.38, 0.52, 1.42, 0.38, shirt),
    bx(-0.54, 0.5, -0.4, 0.54, 0.78, 0.4, denim),
    bx(-0.38, 0.78, 0.38, 0.38, 1.24, 0.44, denim),
    bx(-0.2, 0.9, 0.44, 0.2, 1.06, 0.5, denimDark),
    mir(0.16, 0.34, 1.24, 1.44, 0.38, 0.44, denim),
    mir(0.18, 0.3, 1.14, 1.24, 0.44, 0.5, '#E7BC62'),
    bx(-0.52, 0.76, -0.44, 0.52, 1.12, -0.38, denim),
    mir(0.16, 0.34, 1.12, 1.44, -0.44, -0.38, denim),
    feet(yellow),
    legsOf(yellow, 0.1, 0.24),
    legsOf(denim, 0.24, 0.5),
    // the toolbag with a spade
    bx(-0.3, 0.78, -0.78, 0.3, 1.3, -0.38, '#8C6A4A'),
    bx(-0.33, 1.1, -0.82, 0.33, 1.34, -0.36, '#6B4A2F'),
    bx(-0.05, 1.08, -0.84, 0.05, 1.18, -0.82, '#E7BC62'),
    bx(0.18, 0.5, -0.9, 0.26, 1.78, -0.82, '#B88A55'),
    bx(0.1, 1.78, -0.92, 0.34, 2.0, -0.8, '#9AA1A8'),
    lamp(0.84, -0.78),
  );
  return build({ head, body, arms: arms({ sleeve: shirt, cuff: '#9E3B30' }), rotors: tips(yellow) });
}

// ---------------------------------------------------------------- 4 Rain Slicker
function rainSlicker() {
  const y = '#F2C230';
  const yd = '#D9A81C';
  const head = flat(
    headBase(),
    bx(-0.72, 0.96, -0.66, 0.72, 1.2, 0.66, y),
    bx(-0.74, 0.84, -0.68, 0.74, 0.96, 0.68, yd),
    bx(-0.52, 0.88, 0.68, 0.52, 0.98, 0.98, yd),
    bx(-0.1, 1.2, -0.1, 0.1, 1.26, 0.1, '#E0653C'),
    bx(-0.4, 1.2, 0.2, 0.4, 1.24, 0.4, WHITE),
  );
  const body = flat(
    noLegs(bodyBase()),
    bx(-0.58, 0.3, -0.46, 0.58, 1.44, 0.44, y),
    bx(-0.6, 0.3, -0.48, 0.6, 0.4, 0.46, yd),
    bx(-0.5, 1.36, -0.44, 0.5, 1.5, 0.42, yd),
    bx(-0.04, 0.4, 0.44, 0.04, 1.38, 0.48, '#B8890F'),
    mir(0.12, 0.44, 0.62, 0.8, 0.44, 0.5, yd),
    mir(0.1, 0.16, 0.9, 1.1, 0.44, 0.5, '#6B4A2F'),
    bx(-0.58, 0.9, 0.0, 0.58, 0.96, 0.02, WHITE),
    feet('#35557A'),
    legsOf('#35557A', 0.1, 0.3),
    legsOf(INK, 0.3, 0.4),
    // rain cover over the pack, with a reflective stripe
    bx(-0.34, 0.76, -0.84, 0.34, 1.52, -0.38, y),
    bx(-0.37, 1.4, -0.87, 0.37, 1.54, -0.36, yd),
    bx(-0.34, 1.0, -0.86, 0.34, 1.06, -0.84, WHITE),
    lamp(1.12, -0.86),
  );
  return build({ head, body, arms: arms({ sleeve: y, cuff: yd, hand: '#35557A', forearm: INK }), rotors: tips('#35557A') });
}

// ---------------------------------------------------------------- 5 Harvest Cloak
function harvestCloak() {
  const c = '#C9742B';
  const cd = '#A85F20';
  const wheat = '#E7BC62';
  const wheatTops = [[-0.5, 0.5], [-0.28, 0.6], [0, 0.62], [0.28, 0.6], [0.5, 0.5]];
  const head = flat(
    headBase(),
    // a wreath of wheat round the crown, ears standing beside it
    bx(-0.62, 0.9, 0.5, 0.62, 1.02, 0.6, '#D8A84E'),
    bx(-0.62, 0.9, -0.6, 0.62, 1.02, -0.5, '#D8A84E'),
    mir(0.62, 0.72, 0.9, 1.02, -0.5, 0.6, '#C89A40'),
    wheatTops.flatMap(([x, z]) => flat(bx(x - 0.03, 1.02, z - 0.03, x + 0.03, 1.2, z + 0.03, '#D8A84E'), bx(x - 0.07, 1.14, z - 0.05, x + 0.07, 1.3, z + 0.05, wheat))),
    bx(-0.5, 1.02, -0.56, -0.4, 1.2, -0.5, '#D8A84E'),
    bx(0.4, 1.02, -0.56, 0.5, 1.2, -0.5, '#D8A84E'),
    bx(-0.1, 0.9, -0.66, 0.1, 1.04, -0.6, '#C9503C'),
    bx(0.3, 0.96, 0.58, 0.4, 1.06, 0.64, '#C9503C'),
  );
  const body = flat(
    bodyBase(),
    bx(-0.6, 0.16, -0.46, 0.6, 1.4, 0.46, c),
    bx(-0.62, 0.16, -0.48, 0.62, 0.28, 0.48, cd),
    bx(-0.66, 1.24, -0.5, 0.66, 1.42, 0.5, '#D58A3C'),
    bx(-0.58, 1.38, -0.46, 0.58, 1.54, 0.44, cd),
    bx(-0.03, 0.28, 0.46, 0.03, 1.24, 0.5, cd),
    bx(0.16, 1.1, 0.46, 0.32, 1.26, 0.52, wheat),
    bx(0.22, 1.26, 0.46, 0.26, 1.44, 0.52, wheat),
    bx(0.17, 1.38, 0.46, 0.31, 1.46, 0.52, wheat),
    // a sheaf of wheat tied on his back
    bx(-0.28, 0.78, -0.8, 0.28, 1.4, -0.46, '#D8A84E'),
    bx(-0.3, 1.0, -0.82, 0.3, 1.08, -0.46, '#C9503C'),
    bx(-0.36, 1.4, -0.86, 0.36, 1.58, -0.42, wheat),
    bx(-0.44, 1.56, -0.88, 0.44, 1.7, -0.4, '#D8A84E'),
    lamp(1.14, -0.82),
  );
  return build({ head, body, arms: arms({ sleeve: c, cuff: cd }), rotors: tips('#D8A84E') });
}

// ---------------------------------------------------------------- 6 Mechanic
function mechanic() {
  const b = '#2E6BA8';
  const bd = '#24527F';
  const head = flat(
    headBase(),
    bx(-0.66, 0.9, -0.5, 0.66, 1.12, 0.5, b),
    bx(-0.5, 1.12, -0.4, 0.5, 1.18, 0.4, bd),
    bx(-0.42, 0.88, 0.5, 0.42, 0.95, 0.88, bd),
    // goggles pushed up on the cap
    bx(-0.68, 0.96, -0.52, 0.68, 1.04, 0.52, '#3A3D42'),
    mir(0.06, 0.4, 0.93, 1.12, 0.5, 0.58, BRASS),
    mir(0.1, 0.36, 0.97, 1.08, 0.58, 0.62, '#8FD3F0'),
    bx(-0.06, 0.99, 0.5, 0.06, 1.05, 0.58, BRASS),
  );
  const body = flat(
    noLegs(bodyBase()),
    bx(-0.54, 0.5, -0.4, 0.54, 1.42, 0.4, b),
    legsOf(b, 0.2, 0.5),
    legsOf(INK, 0.1, 0.2),
    feet(INK),
    bx(-0.03, 0.5, 0.4, 0.03, 1.4, 0.44, '#B9C0C4'),
    bx(0.14, 1.1, 0.4, 0.42, 1.3, 0.45, bd),
    bx(-0.42, 1.2, 0.4, -0.2, 1.3, 0.45, '#E8742A'),
    bx(-0.56, 0.74, -0.42, 0.56, 0.84, 0.42, '#6B4A2F'),
    bx(0.28, 0.58, 0.4, 0.5, 0.8, 0.5, '#8C6A4A'),
    bx(-0.46, 0.6, 0.42, -0.38, 0.98, 0.48, '#9AA1A8'),
    bx(-0.5, 0.98, 0.42, -0.34, 1.06, 0.48, '#9AA1A8'),
    bx(-0.5, 1.4, -0.4, 0.5, 1.52, 0.4, bd),
    // the red toolbox on his back
    bx(-0.3, 0.8, -0.8, 0.3, 1.3, -0.38, '#C9503C'),
    bx(-0.3, 1.04, -0.81, 0.3, 1.08, -0.38, '#9E3B30'),
    bx(-0.22, 1.3, -0.74, 0.22, 1.38, -0.56, '#9AA1A8'),
    bx(-0.05, 0.9, -0.84, 0.05, 1.0, -0.8, '#E8B923'),
    lamp(1.12, -0.8),
  );
  return build({ head, body, arms: arms({ sleeve: b, cuff: bd, hand: '#8C6A4A' }), rotors: tips('#E8742A') });
}

// ---------------------------------------------------------------- 7 Dock Captain
function dockCaptain() {
  const navy = '#1F3556';
  const navyDark = '#172846';
  const head = flat(
    headBase(),
    bx(-0.64, 0.9, -0.54, 0.64, 0.98, 0.54, navy),
    bx(-0.62, 0.98, -0.52, 0.62, 1.22, 0.52, '#F3EAD6'),
    bx(-0.68, 1.2, -0.56, 0.68, 1.3, 0.58, WHITE),
    bx(-0.44, 0.88, 0.54, 0.44, 0.94, 0.92, '#1E1A1C'),
    bx(-0.1, 0.92, 0.54, 0.1, 1.08, 0.6, BRASS_LIGHT),
    bx(-0.04, 0.98, 0.6, 0.04, 1.04, 0.62, '#C9503C'),
  );
  const body = flat(
    bodyBase(),
    bx(-0.56, 0.48, -0.44, 0.56, 1.44, 0.42, navy),
    bx(-0.58, 0.48, -0.46, 0.58, 0.56, 0.44, navyDark),
    mir(0.04, 0.3, 1.04, 1.42, 0.42, 0.47, navyDark),
    bx(-0.08, 1.3, 0.42, 0.08, 1.42, 0.46, '#F3EAD6'),
    [0.62, 0.82, 1.02].flatMap((y) => mir(0.14, 0.24, y, y + 0.08, 0.47, 0.51, '#D4A43A')),
    bx(-0.5, 1.4, -0.44, 0.5, 1.52, 0.42, navyDark),
    // the canvas bag with a life ring and the lamp in its hole
    bx(-0.3, 0.78, -0.8, 0.3, 1.46, -0.38, navy),
    bx(-0.28, 0.86, -0.88, -0.16, 1.38, -0.8, '#F3EAD6'),
    bx(0.16, 0.86, -0.88, 0.28, 1.38, -0.8, '#F3EAD6'),
    bx(-0.16, 1.26, -0.88, 0.16, 1.38, -0.8, '#C9503C'),
    bx(-0.16, 0.86, -0.88, 0.16, 0.98, -0.8, '#C9503C'),
    bx(-0.28, 1.08, -0.88, -0.16, 1.18, -0.8, '#C9503C'),
    bx(0.16, 1.08, -0.88, 0.28, 1.18, -0.8, '#C9503C'),
    bx(-0.08, 1.04, -0.84, 0.08, 1.2, -0.8, 'lantern', 1),
  );
  return build({ head, body, arms: arms({ sleeve: navy, cuff: BRASS_LIGHT }), rotors: tips('#F3EAD6') });
}

// ---------------------------------------------------------------- 8 Lighthouse Keeper
function lighthouseKeeper() {
  const wool = '#8C6A4A';
  const woolDark = '#6B4A2F';
  const head = flat(
    headBase(),
    bx(-0.68, 0.88, -0.52, 0.68, 1.0, 0.56, '#C9503C'),
    bx(-0.62, 1.0, -0.48, 0.62, 1.2, 0.5, '#E9DFCC'),
    bx(-0.5, 1.2, -0.4, 0.5, 1.28, 0.4, '#E9DFCC'),
    bx(-0.12, 1.28, -0.12, 0.12, 1.46, 0.12, '#C9503C'),
    bx(-0.63, 1.08, -0.49, 0.63, 1.13, 0.51, wool),
  );
  const lantern = flat(
    bx(0.0, -0.92, 0.2, 0.28, -0.88, 0.46, BRASS),
    bx(0.0, -0.54, 0.2, 0.28, -0.5, 0.46, BRASS),
    bx(0.04, -0.5, 0.3, 0.24, -0.4, 0.36, BRASS),
    bx(-0.02, -0.9, 0.2, 0.02, -0.52, 0.24, BRASS),
    bx(0.26, -0.9, 0.2, 0.3, -0.52, 0.24, BRASS),
    bx(-0.02, -0.9, 0.42, 0.02, -0.52, 0.46, BRASS),
    bx(0.26, -0.9, 0.42, 0.3, -0.52, 0.46, BRASS),
    bx(0.04, -0.86, 0.24, 0.24, -0.56, 0.42, 'lantern', 1),
  );
  const body = flat(
    bodyBase(),
    bx(-0.55, 0.62, -0.42, 0.55, 1.44, 0.42, wool),
    bx(-0.56, 0.62, -0.44, 0.56, 0.7, 0.44, woolDark),
    bx(-0.56, 0.98, -0.43, 0.56, 1.08, 0.43, '#E9DFCC'),
    bx(-0.56, 1.2, -0.43, 0.56, 1.28, 0.43, '#E9DFCC'),
    mir(0.1, 0.16, 0.72, 0.96, 0.42, 0.46, woolDark),
    bx(-0.46, 1.4, -0.38, 0.46, 1.52, 0.4, wool),
    // satchel and a rolled red blanket
    bx(-0.3, 0.78, -0.8, 0.3, 1.4, -0.38, woolDark),
    bx(-0.32, 1.22, -0.82, 0.32, 1.4, -0.36, wool),
    bx(-0.36, 1.4, -0.84, 0.36, 1.56, -0.4, '#C9503C'),
    bx(-0.36, 1.43, -0.85, 0.36, 1.49, -0.4, '#E9DFCC'),
    bx(-0.3, 0.9, -0.82, 0.3, 0.96, -0.38, '#3A3D42'),
    lamp(1.0, -0.82),
  );
  return build({ head, body, arms: arms({ sleeve: wool, cuff: woolDark, hold: lantern }), rotors: tips(BRASS_LIGHT) });
}

// ---------------------------------------------------------------- 9 Miller
function miller() {
  const flour = '#EFE6D2';
  const head = flat(
    headBase(),
    bx(-0.3, 0.9, -0.66, 0.3, 1.06, 0.66, '#E9D9A8'),
    bx(-0.3, 1.06, -0.52, 0.3, 1.22, 0.52, '#F4E8BE'),
    bx(-0.3, 1.22, -0.36, 0.3, 1.36, 0.36, '#E9D9A8'),
    bx(-0.3, 1.36, -0.2, 0.3, 1.42, 0.2, '#F4E8BE'),
    bx(-0.32, 0.9, -0.5, 0.32, 0.97, 0.5, '#C9503C'),
    bx(0.46, 0.6, 0.55, 0.56, 0.66, 0.6, WHITE),
    bx(-0.36, 0.7, 0.55, -0.28, 0.74, 0.6, WHITE),
  );
  const body = flat(
    bodyBase(),
    bx(-0.52, 0.76, -0.38, 0.52, 1.42, 0.38, '#B98F5A'),
    bx(-0.54, 0.68, -0.4, 0.54, 0.76, 0.4, '#8E6A3E'),
    bx(-0.36, 0.9, 0.38, 0.36, 1.42, 0.45, flour),
    bx(-0.5, 0.44, 0.38, 0.5, 0.9, 0.46, flour),
    mir(0.16, 0.3, 1.36, 1.46, -0.4, 0.46, flour),
    bx(-0.54, 0.86, -0.4, 0.54, 0.94, 0.46, '#D8CBA8'),
    bx(-0.2, 0.58, 0.46, 0.2, 0.74, 0.5, '#E3D9C2'),
    bx(0.1, 1.1, 0.45, 0.3, 1.2, 0.48, WHITE),
    // a sack of flour with a red mill stamp
    bx(-0.32, 0.7, -0.82, 0.32, 1.44, -0.38, '#E8DCC0'),
    bx(-0.34, 1.4, -0.84, 0.34, 1.5, -0.4, '#D8CBA8'),
    bx(-0.14, 1.5, -0.72, 0.14, 1.62, -0.5, '#E8DCC0'),
    bx(-0.14, 0.88, -0.84, 0.14, 1.1, -0.82, '#C9503C'),
    bx(-0.06, 0.94, -0.85, 0.06, 1.04, -0.84, flour),
    lamp(1.2, -0.82),
  );
  return build({ head, body, arms: arms({ sleeve: '#B98F5A', cuff: flour }), rotors: tips('#C9503C') });
}

// ---------------------------------------------------------------- 10 Scholar
function scholar() {
  const gown = '#2B2B3A';
  const gownDark = '#1C1C28';
  const gold = '#E8B923';
  const head = flat(
    headBase(),
    bx(-0.64, 0.9, -0.5, 0.64, 1.14, 0.5, gown),
    bx(-0.84, 1.14, -0.84, 0.84, 1.22, 0.84, gownDark),
    bx(-0.06, 1.22, -0.06, 0.06, 1.28, 0.06, gold),
    bx(0.0, 1.22, -0.04, 0.78, 1.25, 0.04, gold),
    bx(0.72, 0.9, -0.06, 0.8, 1.22, 0.06, gold),
    bx(0.7, 0.8, -0.08, 0.82, 0.9, 0.08, BRASS),
    // an ink pen tucked behind the right ear
    bx(0.42, 0.96, -0.3, 0.5, 1.38, -0.22, '#8C2F2F'),
    bx(0.42, 1.38, -0.3, 0.5, 1.52, -0.22, gold),
  );
  const body = flat(
    bodyBase(),
    bx(-0.56, 0.2, -0.46, 0.56, 1.44, 0.44, gown),
    bx(-0.58, 0.2, -0.48, 0.58, 0.28, 0.46, gownDark),
    mir(0.16, 0.3, 0.28, 1.4, 0.44, 0.5, BRASS),
    bx(-0.4, 1.4, -0.4, 0.4, 1.5, 0.46, WHITE),
    mir(0.04, 0.14, 1.2, 1.42, 0.46, 0.52, WHITE),
    // a stack of books on his back
    bx(-0.3, 0.78, -0.8, 0.3, 0.98, -0.38, '#8C2F2F'),
    bx(-0.3, 0.98, -0.8, 0.3, 1.16, -0.38, '#2E6BA8'),
    bx(-0.3, 1.16, -0.8, 0.3, 1.34, -0.38, '#4C8C3A'),
    bx(-0.3, 0.86, -0.82, 0.3, 0.9, -0.8, BRASS),
    bx(-0.3, 1.06, -0.82, 0.3, 1.1, -0.8, BRASS),
    bx(-0.3, 1.24, -0.82, 0.3, 1.28, -0.8, BRASS),
    bx(-0.3, 1.34, -0.8, 0.3, 1.4, -0.4, CREAM),
    lamp(1.4, -0.5),
  );
  return build({ head, body, arms: arms({ sleeve: gown, cuff: gold }), rotors: tips(gold) });
}

// ---------------------------------------------------------------- 11 Hedge Gardener
function hedgeGardener() {
  const g = '#4C8C3A';
  const gd = '#386637';
  const leaves = [
    [-0.5, 0.5, 'leaf'], [-0.24, 0.6, 'leaf_light'], [0.0, 0.62, 'leaf'], [0.24, 0.6, 'leaf_light'], [0.5, 0.5, 'leaf'],
    [-0.7, 0.2, 'leaf_dark'], [0.7, 0.2, 'leaf'], [-0.7, -0.3, 'leaf'], [0.7, -0.3, 'leaf_dark'], [-0.4, -0.58, 'leaf_dark'],
    [0.0, -0.62, 'leaf'], [0.4, -0.58, 'leaf_light'],
  ];
  const head = flat(
    headBase(),
    bx(-0.62, 0.92, 0.5, 0.62, 1.04, 0.62, 'leaf_dark'),
    bx(-0.62, 0.92, -0.62, 0.62, 1.04, -0.5, 'leaf_dark'),
    mir(0.62, 0.74, 0.92, 1.04, -0.5, 0.62, 'leaf_dark'),
    leaves.flatMap(([x, z, c], i) => bx(x - 0.1, 1.04, z - 0.07, x + 0.1, 1.2 + (i % 3) * 0.07, z + 0.07, c)),
    bx(-0.34, 1.2, 0.5, -0.24, 1.3, 0.58, 'flower_pink'),
    bx(0.3, 1.22, 0.5, 0.4, 1.32, 0.58, 'flower_yellow'),
    bx(0.64, 1.2, -0.04, 0.74, 1.3, 0.06, 'flower_pink'),
    bx(-0.74, 1.2, -0.34, -0.64, 1.3, -0.24, 'flower_yellow'),
  );
  const body = flat(
    bodyBase(),
    vest(g, gd),
    mir(0.3, 0.42, 0.76, 1.04, 0.38, 0.44, '#C7B291'),
    mir(0.3, 0.42, 1.12, 1.42, 0.38, 0.44, '#C7B291'),
    bx(-0.52, 1.04, 0.38, 0.52, 1.12, 0.44, '#C7B291'),
    bx(-0.3, 0.82, 0.38, 0.3, 0.98, 0.44, '#6B4A2F'),
    bx(0.1, 0.96, 0.42, 0.18, 1.12, 0.48, '#9AA1A8'),
    bx(0.08, 1.12, 0.42, 0.2, 1.16, 0.48, '#C9503C'),
    // leaf bundle on his back with a pair of shears
    bx(-0.3, 0.78, -0.8, 0.3, 1.4, -0.38, '#3E6B2F'),
    bx(-0.34, 1.4, -0.78, 0.34, 1.6, -0.42, 'leaf'),
    bx(-0.22, 1.58, -0.7, 0.22, 1.72, -0.5, 'leaf_light'),
    bx(0.08, 0.9, -0.86, 0.16, 1.58, -0.8, '#B9C0C4'),
    bx(0.16, 0.9, -0.86, 0.22, 1.58, -0.8, '#9AA1A8'),
    bx(0.06, 0.72, -0.86, 0.12, 0.9, -0.8, '#C9503C'),
    bx(0.2, 0.72, -0.86, 0.26, 0.9, -0.8, '#C9503C'),
    lamp(0.96, -0.8),
  );
  const gloveCuff = bx(-0.18, -0.74, -0.18, 0.18, -0.62, 0.22, gd);
  return build({ head, body, arms: arms({ sleeve: g, hand: '#6BA648', forearm: INK, side: { left: gloveCuff, right: gloveCuff } }), rotors: tips('#6BA648') });
}

// ---------------------------------------------------------------- 12 Archivist
function archivist() {
  const p = '#7A4B8C';
  const pd = '#5B3570';
  const frame = flat(
    mir(0.2, 0.58, 0.68, 0.72, 0.73, 0.78, BRASS),
    mir(0.2, 0.58, 0.34, 0.38, 0.73, 0.78, BRASS),
    mir(0.2, 0.24, 0.34, 0.72, 0.73, 0.78, BRASS),
    mir(0.54, 0.58, 0.34, 0.72, 0.73, 0.78, BRASS),
    bx(-0.2, 0.5, 0.73, 0.2, 0.56, 0.78, BRASS),
  );
  const head = flat(
    headBase(),
    frame,
    bx(-0.66, 0.9, -0.52, 0.66, 1.04, 0.56, p),
    bx(-0.72, 1.04, -0.58, 0.72, 1.16, 0.62, '#8D5CA0'),
    bx(-0.5, 1.16, -0.44, 0.5, 1.22, 0.48, '#8D5CA0'),
    bx(-0.05, 1.22, -0.05, 0.05, 1.32, 0.05, pd),
    bx(0.4, 0.98, 0.56, 0.5, 1.08, 0.62, BRASS),
  );
  const scroll = flat(
    bx(-0.2, -0.78, 0.14, 0.34, -0.58, 0.44, CREAM),
    bx(-0.26, -0.8, 0.12, -0.2, -0.56, 0.46, BRASS),
    bx(0.34, -0.8, 0.12, 0.4, -0.56, 0.46, BRASS),
    bx(0.08, -0.8, 0.12, 0.16, -0.56, 0.46, '#C9503C'),
  );
  const body = flat(
    bodyBase(),
    bx(-0.56, 0.4, -0.42, 0.56, 1.44, 0.42, p),
    bx(-0.58, 0.4, -0.44, 0.58, 0.48, 0.44, pd),
    bx(-0.3, 0.6, 0.42, 0.3, 1.4, 0.47, '#E9DFCC'),
    mir(0.3, 0.38, 0.6, 1.4, 0.42, 0.48, pd),
    [0.7, 0.9, 1.1].flatMap((y) => bx(-0.04, y, 0.47, 0.04, y + 0.06, 0.5, BRASS)),
    bx(-0.28, 1.0, 0.47, 0.0, 1.04, 0.5, BRASS),
    bx(-0.5, 1.4, -0.44, 0.5, 1.52, 0.42, pd),
    // a rack of scrolls on a purple pack
    bx(-0.3, 0.78, -0.64, 0.3, 1.4, -0.38, pd),
    bx(-0.3, 0.9, -0.62, -0.1, 1.76, -0.46, CREAM),
    bx(-0.08, 0.9, -0.74, 0.1, 1.84, -0.58, '#E3D3A8'),
    bx(0.12, 0.9, -0.62, 0.3, 1.72, -0.46, CREAM),
    bx(-0.32, 1.7, -0.64, -0.08, 1.78, -0.44, BRASS),
    bx(-0.1, 1.78, -0.76, 0.12, 1.86, -0.56, BRASS),
    bx(0.1, 1.66, -0.64, 0.32, 1.74, -0.44, BRASS),
    bx(-0.3, 1.1, -0.66, 0.3, 1.16, -0.44, '#C9503C'),
    lamp(0.84, -0.64),
  );
  return build({ head, body, arms: arms({ sleeve: p, cuff: BRASS, hold: scroll }), rotors: tips(BRASS_LIGHT) });
}

// ---------------------------------------------------------------- 13 Star Gazer
function starGazer() {
  const n = '#243A6B';
  const nd = '#17284F';
  const star = (x, y, z, s, flip = 1) => flat(
    bx(x - s, y - s / 2, z, x + s, y + s / 2, z + 0.05 * flip, '#FFD27A', 1),
    bx(x - s / 2, y - s, z, x + s / 2, y + s, z + 0.05 * flip, '#FFD27A', 1),
  );
  const head = flat(
    headBase(),
    bx(-0.84, 0.85, -0.72, 0.84, 0.91, 0.84, n),
    bx(-0.54, 0.91, -0.48, 0.54, 1.1, 0.5, n),
    bx(-0.42, 1.1, -0.38, 0.42, 1.28, 0.4, nd),
    bx(-0.3, 1.28, -0.28, 0.3, 1.46, 0.3, n),
    bx(-0.18, 1.46, -0.18, 0.18, 1.64, 0.2, nd),
    bx(-0.08, 1.64, -0.1, 0.08, 1.78, 0.12, n),
    bx(0.0, 1.78, 0.0, 0.14, 1.9, 0.12, n),
    bx(-0.56, 0.91, -0.5, 0.56, 0.97, 0.52, BRASS),
    star(0.0, 1.0, 0.5, 0.07),
    star(-0.2, 1.2, 0.4, 0.05),
    star(0.26, 1.3, 0.3, 0.04),
  );
  const body = flat(
    bodyBase(),
    bx(-0.56, 0.3, -0.44, 0.56, 1.44, 0.42, n),
    bx(-0.58, 0.3, -0.46, 0.58, 0.38, 0.44, BRASS),
    bx(-0.5, 1.4, -0.44, 0.5, 1.5, 0.42, nd),
    star(0.26, 1.22, 0.42, 0.07),
    star(-0.26, 0.9, 0.42, 0.05),
    // the cape, lined with violet, and a moon for a lamp
    bx(-0.72, 0.14, -0.64, 0.72, 1.44, -0.46, n),
    bx(-0.7, 0.14, -0.66, 0.7, 0.22, -0.46, '#7A4B8C'),
    mir(0.5, 0.74, 0.14, 1.44, -0.64, -0.2, nd),
    star(-0.34, 0.62, -0.67, 0.06, -1),
    star(0.4, 1.12, -0.67, 0.05, -1),
    star(0.22, 0.4, -0.67, 0.04, -1),
    bx(-0.12, 0.95, -0.68, 0.12, 1.19, -0.64, 'lantern', 1),
  );
  return build({ head, body, arms: arms({ sleeve: n, cuff: BRASS }), rotors: tips('#FFD27A') });
}

// ---------------------------------------------------------------- 14 Sky Pirate
function skyPirate() {
  const maroon = '#6B1F2A';
  const maroonDark = '#4F1620';
  const black = '#1E1A1C';
  const gold = '#D4A43A';
  const isPackBody = (b) => b[6] === 'pack' && (b[0] > 1.0 || b[3] < -1.0);
  const head = flat(
    headBase(),
    bx(-0.58, 0.92, -0.5, 0.58, 1.14, 0.52, black),
    bx(-0.34, 0.9, 0.52, 0.34, 1.06, 0.92, black),
    bx(-0.86, 0.9, -0.3, -0.58, 1.1, 0.4, black),
    bx(0.58, 0.9, -0.3, 0.86, 1.1, 0.4, black),
    bx(-0.4, 0.9, -0.8, 0.4, 1.04, -0.5, black),
    bx(-0.36, 1.06, 0.52, 0.36, 1.1, 0.94, gold),
    mir(0.58, 0.88, 1.1, 1.14, -0.3, 0.4, gold),
    bx(-0.4, 1.04, -0.84, 0.4, 1.08, -0.5, gold),
    bx(-0.1, 1.0, 0.52, 0.1, 1.1, 0.58, WHITE),
    bx(-0.06, 1.0, 0.58, -0.02, 1.04, 0.6, INK),
    bx(0.02, 1.0, 0.58, 0.06, 1.04, 0.6, INK),
    // the eyepatch and its strap
    bx(0.2, 0.38, 0.73, 0.54, 0.72, 0.79, black),
    bx(0.08, 0.76, 0.57, 0.6, 0.82, 0.62, black),
    bx(0.52, 0.5, 0.57, 0.68, 0.9, 0.62, black),
  );
  const body = flat(
    bodyBase().filter((b) => b[6] !== 'steel' && !isPackBody(b)),
    bx(-0.56, 0.4, -0.44, 0.56, 1.44, 0.42, maroon),
    bx(-0.58, 0.4, -0.46, 0.58, 0.48, 0.44, maroonDark),
    mir(0.04, 0.3, 1.04, 1.42, 0.42, 0.47, maroonDark),
    bx(-0.12, 1.1, 0.42, 0.12, 1.42, 0.48, WHITE),
    bx(-0.5, 0.8, 0.42, 0.5, 0.9, 0.48, black),
    bx(-0.08, 0.8, 0.48, 0.08, 0.9, 0.51, gold),
    mir(0.3, 0.38, 0.5, 1.0, 0.42, 0.48, gold),
    bx(-0.5, 1.4, -0.44, 0.5, 1.52, 0.42, maroonDark),
    bx(-0.5, 0.3, -0.5, 0.5, 0.52, -0.44, maroon),
    // the brass drone-pack and its frame
    bx(-0.3, 0.78, -0.8, 0.3, 1.48, -0.38, BRASS),
    bx(-0.3, 0.9, -0.82, 0.3, 0.96, -0.38, '#8C6A1E'),
    bx(-0.3, 1.3, -0.82, 0.3, 1.36, -0.38, '#8C6A1E'),
    bx(-0.1, 1.0, -0.86, 0.1, 1.16, -0.82, 'lantern', 1),
    P.body.boxes.filter((b) => b[6] === 'steel').map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], BRASS_LIGHT]),
    P.body.boxes.filter(isPackBody).map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], '#8C6A1E']),
  );
  return build({ head, body, arms: arms({ sleeve: maroon, cuff: gold }), rotors: tips(gold) });
}

// ---------------------------------------------------------------- 15 Cloud Surfer
function cloudSurfer() {
  const sky = '#BFD9F2';
  const blue = '#4F9FF0';
  const head = flat(
    headBase(),
    bx(-0.66, 0.9, -0.52, 0.66, 1.14, 0.54, '#EAF3FB'),
    bx(-0.66, 0.9, -0.52, 0.66, 0.98, 0.54, blue),
    bx(-0.52, 1.14, -0.42, 0.52, 1.22, 0.42, '#EAF3FB'),
    bx(-0.06, 1.22, -0.06, 0.06, 1.3, 0.06, blue),
    // big round goggles on the front, mirrored lenses
    bx(-0.7, 1.0, -0.54, 0.7, 1.06, 0.54, '#3B5B8C'),
    mir(0.06, 0.4, 0.94, 1.14, 0.54, 0.6, WHITE),
    mir(0.1, 0.36, 0.98, 1.1, 0.6, 0.64, '#7ED0E8'),
    mir(0.1, 0.2, 1.04, 1.1, 0.64, 0.66, WHITE),
    bx(-0.06, 1.02, 0.54, 0.06, 1.06, 0.6, WHITE),
  );
  const body = flat(
    noLegs(bodyBase()),
    bx(-0.54, 0.62, -0.4, 0.54, 1.44, 0.4, sky),
    bx(-0.56, 0.62, -0.42, 0.56, 0.72, 0.42, '#9DBBE0'),
    bx(-0.52, 1.0, 0.38, 0.52, 1.08, 0.42, WHITE),
    bx(-0.03, 0.72, 0.4, 0.03, 1.36, 0.44, WHITE),
    feet(WHITE),
    legsOf('#3B5B8C', 0.1, 0.62),
    // the white scarf and its long tail streaming back on the wind
    bx(-0.5, 1.34, -0.42, 0.5, 1.52, 0.42, WHITE),
    bx(0.2, 1.16, 0.38, 0.4, 1.36, 0.46, WHITE),
    bx(0.3, 1.38, -0.5, 0.6, 1.52, -0.3, WHITE),
    bx(0.6, 1.44, -0.72, 0.9, 1.58, -0.5, WHITE),
    bx(0.9, 1.5, -0.94, 1.2, 1.64, -0.72, WHITE),
    bx(1.2, 1.56, -1.0, 1.32, 1.7, -0.84, blue),
    bx(0.66, 1.44, -0.72, 0.74, 1.58, -0.5, blue),
    // a surfboard on his back
    bx(-0.26, 0.34, -0.78, 0.26, 1.7, -0.56, WHITE),
    bx(-0.26, 0.98, -0.79, 0.26, 1.2, -0.56, blue),
    bx(-0.18, 1.7, -0.78, 0.18, 1.84, -0.56, WHITE),
    bx(-0.1, 1.84, -0.78, 0.1, 1.92, -0.56, WHITE),
    bx(-0.04, 0.4, -0.56, 0.04, 0.72, -0.42, blue),
    bx(-0.3, 0.84, -0.56, 0.3, 0.9, -0.38, '#3B5B8C'),
    bx(-0.08, 1.3, -0.81, 0.08, 1.44, -0.78, 'lantern', 1),
  );
  return build({ head, body, arms: arms({ sleeve: sky, cuff: WHITE }), rotors: tips(blue) });
}

// ---------------------------------------------------------------- 16 Golden Foreman
function goldenForeman() {
  const gold = '#E8B923';
  const goldDark = '#C79A14';
  const sheen = '#FFF1B0';
  const head = flat(
    headBase(),
    bx(-0.78, 0.84, -0.58, 0.78, 0.9, 0.62, goldDark),
    bx(-0.78, 0.9, -0.58, 0.78, 0.96, 0.62, gold),
    bx(-0.38, 0.84, 0.62, 0.38, 0.9, 0.74, goldDark),
    bx(-0.38, 0.9, 0.62, 0.38, 0.96, 0.74, gold),
    bx(-0.62, 0.96, -0.52, 0.62, 1.2, 0.52, gold),
    bx(-0.3, 1.2, -0.42, 0.3, 1.38, 0.42, gold),
    bx(-0.09, 1.38, -0.42, 0.09, 1.48, 0.42, goldDark),
    bx(-0.62, 1.16, -0.52, 0.62, 1.2, 0.52, sheen),
    bx(-0.12, 1.0, 0.52, 0.12, 1.14, 0.58, 'lantern', 1),
    bx(-0.14, 0.99, -0.58, 0.14, 1.07, -0.52, goldDark),
    bx(-0.78, 0.96, -0.1, -0.7, 1.0, 0.1, sheen),
    bx(0.7, 0.96, -0.1, 0.78, 1.0, 0.1, sheen),
  );
  const body = flat(
    bodyBase().filter((b) => b[6] !== 'ink').map((b) => (b[6] === 'steel' ? [b[0], b[1], b[2], b[3], b[4], b[5], BRASS_LIGHT] : b)),
    vest(gold, goldDark),
    mir(0.3, 0.42, 0.76, 1.04, 0.38, 0.44, sheen),
    mir(0.3, 0.42, 1.12, 1.42, 0.38, 0.44, sheen),
    bx(-0.52, 1.04, 0.38, 0.52, 1.12, 0.44, sheen),
    mir(0.3, 0.42, 0.76, 1.04, -0.44, -0.38, sheen),
    mir(0.3, 0.42, 1.12, 1.42, -0.44, -0.38, sheen),
    mir(0.5, 0.82, 1.3, 1.46, -0.3, 0.3, gold),
    mir(0.5, 0.84, 1.22, 1.3, -0.28, 0.28, sheen),
    bx(-0.14, 0.7, 0.4, 0.14, 0.82, 0.46, sheen),
    bx(-0.3, 0.78, -0.8, 0.3, 1.48, -0.38, goldDark),
    bx(-0.3, 1.1, -0.82, 0.3, 1.16, -0.38, gold),
    bx(-0.1, 1.0, -0.86, 0.1, 1.16, -0.8, 'lantern', 1),
    bx(-0.3, 1.24, -0.86, 0.3, 1.36, -0.8, gold),
    bx(-0.3, 0.7, -0.74, -0.2, 0.78, -0.48, goldDark),
    bx(0.2, 0.7, -0.74, 0.3, 0.78, -0.48, goldDark),
    // gold boots
    feet(gold),
    legsOf(goldDark, 0.1, 0.3),
    legsOf(INK, 0.3, 0.4),
  );
  return build({ head, body, arms: arms({ sleeve: gold, cuff: sheen, hand: goldDark }), rotors: tips(sheen) });
}

export const SKIN_BUILDERS = {
  'straw-hat': strawHat,
  overalls,
  'rain-slicker': rainSlicker,
  'harvest-cloak': harvestCloak,
  mechanic,
  'dock-captain': dockCaptain,
  'lighthouse-keeper': lighthouseKeeper,
  miller,
  scholar,
  'hedge-gardener': hedgeGardener,
  archivist,
  'star-gazer': starGazer,
  'sky-pirate': skyPirate,
  'cloud-surfer': cloudSurfer,
  'golden-foreman': goldenForeman,
};
