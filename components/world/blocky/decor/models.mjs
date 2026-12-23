// The 18 decorations for sale and the 5 gifts (universe brief 5.3, 5.9) as block lists, in metres. Each is centred on its
// footprint (x east, z south, y up from the ground), footprint w x d in 0.5 m blocks as in content/economy/shop.ts, plain
// colours only (palette names or '#rrggbb'). `st` are fixed boxes; `groups` are the living parts: a pivot, boxes around that
// pivot and fn(t) -> { rx, ry, rz, ox, oy, oz } for the frame at time t (seconds). Nothing here draws: index.mjs does.

const T = Math.PI * 2;
const sin = Math.sin;

class Def {
  constructor(w, d) {
    this.w = w;
    this.d = d;
    this.st = [];
    this.groups = [];
  }
  // A box from its two corners.
  b(x0, y0, z0, x1, y1, z1, c, e) {
    this.st.push([x0, y0, z0, x1, y1, z1, c, e]);
    return this;
  }
  // A box from its centre (x, z), bottom y and sizes.
  c(cx, y0, cz, sx, sy, sz, c, e) {
    return this.b(cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, c, e);
  }
  // A living part; returns a box adder in the part's own coordinates (origin at the pivot).
  g(pivot, fn) {
    const grp = { pivot, boxes: [], fn };
    this.groups.push(grp);
    const add = (x0, y0, z0, x1, y1, z1, c, e) => {
      grp.boxes.push([x0, y0, z0, x1, y1, z1, c, e]);
      return add;
    };
    add.c = (cx, y0, cz, sx, sy, sz, c, e) => add(cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, c, e);
    add.b = add;
    return add;
  }
}

const WASH = '#F4EFE4';
const WASH2 = '#E4DCC9';
const CLAY = '#B4583A';
const CLAY2 = '#C46646';
const STONE = '#9A9085';
const STONE2 = '#B9B2A6';
const STONE_D = '#7D7368';
const WOOD = '#8C6A4A';
const WOOD_D = '#6B4A2F';
const WOOD_L = '#B88A55';
const BRASS = '#C8962E';
const BRASS_L = '#E6B84A';
const WATER = '#5FB4D6';
const WATER_L = '#9ADBF0';
const RED = '#C9503C';
const CREAM = '#F6EFE2';
const WHITE = '#F7F4EE';

const MODELS = {};

MODELS['fence-section'] = () => {
  const m = new Def(4, 1);
  for (const x of [-0.9, 0, 0.9]) m.c(x, 0, 0, 0.14, 0.78, 0.14, WASH).c(x, 0.78, 0, 0.18, 0.06, 0.18, WASH2);
  for (const y of [0.18, 0.37, 0.56]) m.b(-1.0, y, -0.04, 1.0, y + 0.1, 0.04, WASH);
  m.b(-1.0, 0.18, 0.04, 1.0, 0.2, 0.05, WASH2);
  return m;
};

MODELS['flower-pot-row'] = () => {
  const m = new Def(4, 1);
  [-0.8, -0.4, 0, 0.4, 0.8].forEach((x, i) => {
    m.c(x, 0, 0, 0.3, 0.2, 0.3, CLAY).c(x, 0.2, 0, 0.36, 0.06, 0.36, CLAY2).c(x, 0.26, 0, 0.26, 0.02, 0.26, '#4A2F1F');
    m.c(x, 0.28, 0, 0.04, 0.2, 0.04, 'stem');
    const bloom = i % 2 === 0 ? 'flower_red' : 'flower_yellow';
    m.c(x, 0.46, 0, 0.16, 0.1, 0.16, bloom).c(x, 0.5, 0, 0.08, 0.1, 0.08, i % 2 === 0 ? 'flower_yellow' : 'flower_red');
    m.c(x - 0.1, 0.32, 0, 0.1, 0.03, 0.04, 'leaf').c(x + 0.1, 0.36, 0, 0.1, 0.03, 0.04, 'leaf_light');
  });
  return m;
};

MODELS['bunting-flags'] = () => {
  const m = new Def(6, 1);
  for (const x of [-1.42, 1.42]) m.c(x, 0, 0, 0.1, 1.2, 0.1, WOOD).c(x, 1.2, 0, 0.14, 0.06, 0.14, WOOD_D);
  const cols = [RED, '#F2C230', '#2F8F8B', '#4F9FF0', '#E88FAE'];
  // the string dips in the middle: three stepped levels
  m.b(-1.42, 1.14, -0.02, -0.7, 1.18, 0.02, '#B89A6A').b(-0.7, 1.08, -0.02, 0.7, 1.12, 0.02, '#B89A6A').b(0.7, 1.14, -0.02, 1.42, 1.18, 0.02, '#B89A6A');
  for (let i = 0; i < 10; i++) {
    const x = -1.2 + i * 0.267;
    const top = Math.abs(x) > 0.7 ? 1.14 : 1.08;
    const g = m.g([x, top, 0], (t) => ({ rz: sin(t * 1.7 + i * 0.9) * 0.1 }));
    const col = cols[i % cols.length];
    g.c(0, -0.07, 0, 0.19, 0.07, 0.03, col);
    g.c(0, -0.13, 0, 0.13, 0.06, 0.03, col);
    g.c(0, -0.18, 0, 0.06, 0.05, 0.03, col);
  }
  return m;
};

MODELS['hay-bale-stack'] = () => {
  const m = new Def(2, 2);
  const bale = (x, y, z, rot) => {
    m.c(x, y, z, rot ? 0.46 : 0.5, 0.4, rot ? 0.5 : 0.46, 'hay');
    m.c(x, y + 0.1, z, rot ? 0.48 : 0.52, 0.04, rot ? 0.52 : 0.48, '#B89A6A');
    m.c(x, y + 0.26, z, rot ? 0.48 : 0.52, 0.04, rot ? 0.52 : 0.48, '#B89A6A');
  };
  bale(-0.24, 0, 0.05, false);
  bale(0.26, 0, 0.0, false);
  bale(0.0, 0.4, 0.02, true);
  m.c(0.36, 0.0, 0.34, 0.06, 0.04, 0.2, '#E7BC62');
  return m;
};

MODELS['picnic-blanket'] = () => {
  const m = new Def(3, 3);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    const x0 = -0.72 + i * 0.24;
    const z0 = -0.72 + j * 0.24;
    m.b(x0, 0, z0, x0 + 0.24, 0.035, z0 + 0.24, (i + j) % 2 === 0 ? RED : CREAM);
  }
  m.c(0.42, 0.035, -0.36, 0.34, 0.2, 0.26, WOOD_L).c(0.42, 0.055, -0.36, 0.36, 0.03, 0.28, '#8E6A3E').c(0.42, 0.235, -0.36, 0.38, 0.02, 0.3, WOOD_L);
  m.c(0.42, 0.255, -0.36, 0.3, 0.1, 0.22, CREAM).c(0.34, 0.255, -0.4, 0.1, 0.12, 0.1, 'bread').c(0.5, 0.255, -0.3, 0.1, 0.08, 0.1, 'cheese');
  m.c(0.42, 0.34, -0.36, 0.04, 0.1, 0.24, WOOD_D);
  m.c(-0.34, 0.035, 0.3, 0.12, 0.2, 0.12, '#F2C230').c(-0.34, 0.235, 0.3, 0.14, 0.03, 0.14, '#D9A81C');
  m.c(-0.1, 0.035, 0.46, 0.18, 0.06, 0.12, '#E0653C');
  return m;
};

MODELS['bird-bath'] = () => {
  const m = new Def(2, 2);
  m.c(0, 0, 0, 0.5, 0.1, 0.5, STONE_D).c(0, 0.1, 0, 0.3, 0.1, 0.3, STONE).c(0, 0.2, 0, 0.16, 0.34, 0.16, STONE2);
  m.c(0, 0.54, 0, 0.7, 0.1, 0.7, STONE2);
  m.b(-0.35, 0.64, -0.35, 0.35, 0.72, -0.27, STONE).b(-0.35, 0.64, 0.27, 0.35, 0.72, 0.35, STONE).b(-0.35, 0.64, -0.27, -0.27, 0.72, 0.27, STONE).b(0.27, 0.64, -0.27, 0.35, 0.72, 0.27, STONE);
  m.c(0, 0.64, 0, 0.54, 0.05, 0.54, WATER);
  // a small blue bird on the rim, head turning a little
  const g = m.g([0.26, 0.72, 0.08], (t) => ({ ry: sin(t * 0.9) * 0.5 }));
  g.c(0, 0, 0, 0.12, 0.1, 0.18, '#5B7FB0').c(0, 0.1, 0.05, 0.1, 0.09, 0.1, '#5B7FB0').c(0, 0.04, -0.1, 0.06, 0.04, 0.08, '#3E5E8C').c(0, 0.13, 0.12, 0.04, 0.03, 0.06, '#E88F3A').c(0, 0.0, 0.0, 0.1, 0.03, 0.12, '#F6EFE2');
  m.c(-0.16, 0.69, 0.1, 0.04, 0.02, 0.04, WATER_L);
  return m;
};

function scarecrow(m, shirt, straw, hatC, hatD, skin) {
  m.c(0, 0, 0, 0.1, 1.5, 0.1, WOOD).c(0, 0, 0, 0.5, 0.05, 0.5, 'dirt');
  m.c(0, 0.86, 0, 0.96, 0.08, 0.08, WOOD);
  m.c(0, 0.62, 0, 0.34, 0.42, 0.2, shirt).c(0, 0.6, 0, 0.36, 0.06, 0.22, '#8E6A3E');
  m.c(-0.4, 0.86, 0, 0.26, 0.08, 0.12, shirt).c(0.4, 0.86, 0, 0.26, 0.08, 0.12, shirt);
  m.c(-0.55, 0.78, 0, 0.1, 0.1, 0.12, straw).c(0.55, 0.78, 0, 0.1, 0.1, 0.12, straw).c(-0.58, 0.72, 0, 0.14, 0.08, 0.1, straw).c(0.58, 0.72, 0, 0.14, 0.08, 0.1, straw);
  m.c(0, 0.36, 0, 0.3, 0.1, 0.16, straw).c(-0.08, 0.2, 0, 0.1, 0.18, 0.1, straw).c(0.08, 0.2, 0, 0.1, 0.18, 0.1, straw);
  m.c(0, 1.0, 0, 0.3, 0.28, 0.28, skin);
  m.c(-0.07, 1.14, 0.145, 0.06, 0.06, 0.02, 'ink').c(0.07, 1.14, 0.145, 0.06, 0.06, 0.02, 'ink').c(0, 1.04, 0.145, 0.12, 0.03, 0.02, 'ink');
  m.c(0, 1.28, 0, 0.42, 0.06, 0.42, hatD).c(0, 1.34, 0, 0.26, 0.22, 0.26, hatC).c(0.12, 1.34, 0.14, 0.04, 0.22, 0.04, hatD);
  m.c(0.18, 0.5, 0.11, 0.12, 0.12, 0.02, '#4C8C3A');
  return m;
}
MODELS.scarecrow = () => scarecrow(new Def(2, 2), RED, '#E7BC62', '#9AA1A8', '#7E868C', '#D8C08E');
MODELS['golden-scarecrow'] = () => {
  const m = scarecrow(new Def(2, 2), '#E8B923', '#FFE08A', '#F2C230', '#C79A14', '#F6D77A');
  m.c(0, 1.58, 0, 0.1, 0.1, 0.1, '#FFF1B0', 1);
  return m;
};

MODELS['lantern-post'] = () => {
  const m = new Def(1, 1);
  m.c(0, 0, 0, 0.2, 0.08, 0.2, STONE_D).c(0, 0.08, 0, 0.12, 1.0, 0.12, WOOD);
  m.b(0, 1.0, -0.04, 0.34, 1.08, 0.04, WOOD_D).c(0.3, 0.86, 0, 0.02, 0.14, 0.02, '#3A3D42');
  m.c(0.3, 0.6, 0, 0.26, 0.04, 0.26, '#3A3D42').c(0.3, 0.64, 0, 0.2, 0.22, 0.2, 'lantern', 1).c(0.3, 0.86, 0, 0.26, 0.04, 0.26, '#3A3D42');
  m.c(0.3, 0.64, 0, 0.24, 0.02, 0.24, BRASS).c(0.3, 0.84, 0, 0.24, 0.02, 0.24, BRASS);
  return m;
};

MODELS['wind-chime'] = () => {
  const m = new Def(1, 1);
  m.c(0, 0, 0, 0.14, 1.3, 0.14, WOOD).c(0, 0, 0, 0.3, 0.06, 0.3, STONE_D);
  m.b(0, 1.2, -0.04, 0.34, 1.28, 0.04, WOOD_D);
  m.c(0.32, 1.1, 0, 0.3, 0.06, 0.3, BRASS).c(0.32, 1.16, 0, 0.1, 0.06, 0.1, BRASS_L);
  const bars = [[-0.1, 0.5], [0.0, 0.62], [0.1, 0.42], [-0.05, 0.34], [0.07, 0.56]];
  const off = [[-0.09, -0.05], [0.09, -0.08], [0.0, 0.1], [-0.08, 0.09], [0.1, 0.07]];
  bars.forEach(([, len], i) => {
    const g = m.g([0.32 + off[i][0], 1.1, off[i][1]], (t) => ({ rx: sin(t * 2.3 + i * 1.3) * 0.22, rz: sin(t * 1.9 + i * 2.1) * 0.22 }));
    g.c(0, -0.14, 0, 0.012, 0.14, 0.012, '#B89A6A');
    g.c(0, -0.14 - len * 0.5, 0, 0.05, len * 0.5, 0.05, i % 2 === 0 ? '#B9C0C4' : '#9FA8AD');
  });
  const clapper = m.g([0.32, 1.1, 0], (t) => ({ rx: sin(t * 3.1) * 0.3, rz: sin(t * 2.6 + 1) * 0.3 }));
  clapper.c(0, -0.3, 0, 0.012, 0.3, 0.012, '#B89A6A').c(0, -0.36, 0, 0.1, 0.06, 0.03, WOOD_L);
  return m;
};

MODELS['rope-swing'] = () => {
  const m = new Def(3, 3);
  m.c(-0.5, 0, 0, 0.26, 1.7, 0.26, 'log').c(-0.5, 0, 0, 0.34, 0.1, 0.34, WOOD_D);
  m.b(-0.5, 1.5, -0.08, 0.5, 1.62, 0.08, 'log');
  m.c(-0.5, 1.7, 0, 0.9, 0.34, 0.8, 'leaf').c(-0.5, 2.04, 0, 0.6, 0.22, 0.56, 'leaf_light').c(-0.8, 1.56, 0.1, 0.34, 0.2, 0.34, 'leaf_dark');
  const g = m.g([0.3, 1.5, 0], (t) => ({ rx: sin(t * 1.2) * 0.28 }));
  g.c(-0.12, -1.0, 0, 0.03, 1.0, 0.03, '#B89A6A').c(0.12, -1.0, 0, 0.03, 1.0, 0.03, '#B89A6A');
  g.c(0, -1.06, 0, 0.42, 0.06, 0.16, WOOD_L).c(0, -1.0, 0, 0.42, 0.02, 0.16, WOOD_D);
  return m;
};

MODELS['beehive-box'] = () => {
  const m = new Def(2, 2);
  m.c(-0.2, 0, -0.1, 0.06, 0.26, 0.06, WOOD_D).c(0.2, 0, -0.1, 0.06, 0.26, 0.06, WOOD_D).c(-0.2, 0, 0.1, 0.06, 0.26, 0.06, WOOD_D).c(0.2, 0, 0.1, 0.06, 0.26, 0.06, WOOD_D);
  const stripe = ['#F2C230', '#2A2421', '#F2C230', '#2A2421'];
  stripe.forEach((c, i) => m.c(0, 0.26 + i * 0.1, 0, 0.56 - (i === 3 ? 0.04 : 0), 0.1, 0.46, c));
  m.c(0, 0.66, 0, 0.66, 0.08, 0.56, '#C9503C').c(0, 0.74, 0, 0.46, 0.08, 0.36, '#B4483A');
  m.c(0, 0.3, 0.235, 0.16, 0.04, 0.02, '#2A2421').c(0, 0.26, 0.25, 0.28, 0.03, 0.08, WOOD_D);
  for (let i = 0; i < 4; i++) {
    const g = m.g([0, 0.62, 0], (t) => ({ ry: t * (1.8 + i * 0.35) + i * 1.6, oy: sin(t * 3 + i) * 0.04 }));
    g.c(0.34 + i * 0.07, 0, 0, 0.05, 0.04, 0.04, '#F2C230').c(0.34 + i * 0.07 + 0.03, 0.0, 0, 0.025, 0.04, 0.04, '#2A2421').c(0.34 + i * 0.07, 0.03, 0.03, 0.035, 0.015, 0.03, '#F7F4EE');
  }
  m.c(-0.36, 0, 0.3, 0.16, 0.08, 0.16, 'flower_yellow').c(-0.36, 0.08, 0.3, 0.04, 0.12, 0.04, 'stem').c(-0.36, 0.18, 0.3, 0.1, 0.06, 0.1, 'flower_pink');
  return m;
};

MODELS['panda-gnome'] = () => {
  const m = new Def(1, 1);
  m.c(0, 0, 0, 0.3, 0.1, 0.24, STONE_D).c(0, 0.1, 0, 0.26, 0.2, 0.2, '#4C8C3A');
  m.c(-0.09, 0.1, 0.04, 0.09, 0.07, 0.14, '#2A2421').c(0.09, 0.1, 0.04, 0.09, 0.07, 0.14, '#2A2421');
  m.c(0, 0.3, 0, 0.28, 0.16, 0.22, 'fur').c(-0.16, 0.3, 0.0, 0.07, 0.14, 0.1, '#2A2421').c(0.16, 0.3, 0.0, 0.07, 0.14, 0.1, '#2A2421');
  m.c(0, 0.44, 0, 0.3, 0.24, 0.26, 'fur').c(-0.1, 0.54, 0.135, 0.07, 0.07, 0.02, '#2A2421').c(0.1, 0.54, 0.135, 0.07, 0.07, 0.02, '#2A2421').c(0, 0.48, 0.135, 0.06, 0.04, 0.02, '#2A2421');
  m.c(-0.15, 0.68, 0.0, 0.08, 0.08, 0.08, '#2A2421').c(0.15, 0.68, 0.0, 0.08, 0.08, 0.08, '#2A2421');
  m.c(0, 0.66, 0, 0.34, 0.05, 0.3, '#C9503C').c(0, 0.71, 0, 0.24, 0.1, 0.2, '#C9503C').c(0, 0.81, 0, 0.14, 0.1, 0.12, '#C9503C').c(0, 0.91, 0, 0.06, 0.08, 0.06, '#C9503C').c(0, 0.99, 0, 0.04, 0.04, 0.04, '#F2C230');
  return m;
};

MODELS['weather-vane'] = () => {
  const m = new Def(1, 1);
  const iron = '#3A3D42';
  m.c(0, 0, 0, 0.22, 0.06, 0.22, STONE_D).c(0, 0.06, 0, 0.09, 1.36, 0.09, iron);
  // the four points of the compass on a cross, then the turning rooster on its arrow
  m.b(-0.3, 0.96, -0.025, 0.3, 1.0, 0.025, iron).b(-0.025, 0.96, -0.3, 0.025, 1.0, 0.3, iron);
  for (const [x, z] of [[0.33, 0], [-0.33, 0], [0, 0.33], [0, -0.33]]) m.c(x, 0.94, z, 0.08, 0.12, 0.08, BRASS);
  m.c(0, 1.42, 0, 0.12, 0.1, 0.12, BRASS);
  const g = m.g([0, 1.52, 0], (t) => ({ ry: sin(t * 0.5) * 1.1 + sin(t * 1.3) * 0.2 }));
  g.c(0, 0, 0, 0.05, 0.05, 0.9, iron);
  g.c(0, -0.02, 0.5, 0.06, 0.18, 0.08, iron).c(0, 0.06, 0.45, 0.04, 0.04, 0.14, iron);
  g.c(0, -0.02, -0.5, 0.06, 0.2, 0.08, iron).c(0, 0.04, -0.46, 0.04, 0.04, 0.12, iron);
  // rooster: body, breast, neck, head, comb, beak, tail feathers
  g.c(0, 0.04, 0.02, 0.1, 0.16, 0.3, '#5A3A2A').c(0, 0.05, 0.18, 0.1, 0.2, 0.1, '#7A4E2C');
  g.c(0, 0.2, 0.22, 0.08, 0.14, 0.08, '#7A4E2C').c(0, 0.3, 0.24, 0.1, 0.1, 0.12, '#7A4E2C');
  g.c(0, 0.4, 0.22, 0.04, 0.08, 0.1, RED).c(0, 0.34, 0.31, 0.03, 0.05, 0.08, '#F2A93B').c(0, 0.25, 0.3, 0.03, 0.08, 0.03, RED);
  g.c(0, 0.12, -0.2, 0.06, 0.2, 0.1, '#2F5A8F').c(0, 0.26, -0.28, 0.06, 0.2, 0.08, '#3E7D5A').c(0, 0.38, -0.32, 0.05, 0.14, 0.06, RED);
  return m;
};

MODELS['stone-well'] = () => {
  const m = new Def(3, 3);
  const ring = (y, r, h, c) => {
    const t = 0.18;
    m.b(-r + t, y, -r, r - t, y + h, -r + t, c).b(-r + t, y, r - t, r - t, y + h, r, c).b(-r, y, -r + t, -r + t, y + h, r - t, c).b(r - t, y, -r + t, r, y + h, r - t, c);
    m.b(-r + t, y, -r + t, r - t, y + h, -r + t + 0.001, c);
  };
  ring(0, 0.5, 0.2, STONE_D);
  ring(0.2, 0.56, 0.18, STONE);
  ring(0.38, 0.5, 0.2, STONE2);
  m.c(0, 0.24, 0, 0.78, 0.04, 0.78, '#2A2421').c(0, 0.3, 0, 0.74, 0.04, 0.74, WATER);
  m.c(-0.5, 0.58, 0, 0.1, 0.9, 0.1, WOOD).c(0.5, 0.58, 0, 0.1, 0.9, 0.1, WOOD);
  m.b(-0.62, 1.48, -0.5, 0.62, 1.56, 0.5, '#B4583A').b(-0.5, 1.56, -0.36, 0.5, 1.64, 0.36, '#C46646').b(-0.36, 1.64, -0.2, 0.36, 1.72, 0.2, '#B4583A');
  m.c(0, 1.38, 0, 1.0, 0.08, 0.08, WOOD_D);
  const g = m.g([0, 1.38, 0], (t) => ({ oy: sin(t * 0.8) * 0.05, rz: sin(t * 1.4) * 0.05 }));
  g.c(0, -0.5, 0, 0.02, 0.5, 0.02, '#B89A6A');
  g.c(0, -0.82, 0, 0.22, 0.04, 0.22, WOOD_D).c(0, -0.78, 0, 0.22, 0.2, 0.02, WOOD).c(0, -0.78, 0.1, 0.22, 0.2, 0.02, WOOD).c(0.1, -0.78, 0, 0.02, 0.2, 0.22, WOOD).c(-0.1, -0.78, 0, 0.02, 0.2, 0.22, WOOD).c(0, -0.6, 0, 0.2, 0.03, 0.03, '#3A3D42');
  return m;
};

MODELS['mini-windmill'] = () => {
  const m = new Def(3, 3);
  m.c(0, 0, 0, 0.9, 0.12, 0.9, STONE_D);
  m.c(0, 0.12, 0, 0.8, 0.5, 0.8, '#E9DFCC').c(0, 0.62, 0, 0.66, 0.5, 0.66, '#E3D8C2').c(0, 1.12, 0, 0.52, 0.4, 0.52, '#E9DFCC');
  m.c(0, 1.52, 0, 0.62, 0.1, 0.62, WOOD_D).c(0, 1.62, 0, 0.5, 0.14, 0.5, 'thatch').c(0, 1.76, 0, 0.34, 0.12, 0.34, 'thatch').c(0, 1.88, 0, 0.16, 0.1, 0.16, 'thatch');
  m.c(0, 0.12, 0.4, 0.22, 0.4, 0.04, 'door').c(0, 0.42, 0.42, 0.1, 0.1, 0.02, 'window', 1);
  m.c(0, 0.82, 0.34, 0.14, 0.18, 0.04, 'window', 1).c(0, 1.2, 0.27, 0.12, 0.16, 0.04, 'window', 1);
  m.c(0, 1.26, 0.3, 0.12, 0.12, 0.14, WOOD_D);
  const sails = m.g([0, 1.32, 0.38], (t) => ({ rz: t * 0.9 }));
  sails.c(0, -0.03, 0.02, 0.1, 0.1, 0.1, WOOD_D);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // an arm and its cloth along it; written for arm pointing up, then turned by boxRot below (axis-aligned per arm)
    if (k % 2 === 0) {
      const sg = k === 0 ? 1 : -1;
      sails.b(-0.025, sg > 0 ? 0 : -0.9, 0, 0.025, sg > 0 ? 0.9 : 0, 0.04, WOOD_L);
      sails.b(0.025, sg > 0 ? 0.25 : -0.86, 0.005, 0.2, sg > 0 ? 0.86 : -0.25, 0.03, CREAM);
      sails.b(-0.03, sg > 0 ? 0.86 : -0.9, -0.005, 0.03, sg > 0 ? 0.9 : -0.86, 0.045, WOOD_D);
    } else {
      const sg = k === 1 ? 1 : -1;
      sails.b(sg > 0 ? 0 : -0.9, -0.025, 0, sg > 0 ? 0.9 : 0, 0.025, 0.04, WOOD_L);
      sails.b(sg > 0 ? 0.25 : -0.86, -0.2, 0.005, sg > 0 ? 0.86 : -0.25, -0.025, 0.03, CREAM);
      sails.b(sg > 0 ? 0.86 : -0.9, -0.03, -0.005, sg > 0 ? 0.9 : -0.86, 0.03, 0.045, WOOD_D);
    }
    void c;
    void s;
  }
  return m;
};

MODELS['duck-pond'] = () => {
  const m = new Def(5, 4);
  const hx = 1.25;
  const hz = 1.0;
  // a low stone rim round a basin of water, ducks and reeds
  m.b(-hx, 0, -hz, hx, 0.06, hz, STONE_D);
  for (let i = 0; i < 10; i++) {
    const x = -hx + (i + 0.5) * ((2 * hx) / 10);
    m.c(x, 0.06, -hz + 0.07, 0.24, 0.1 + (i % 3) * 0.02, 0.15, i % 2 ? STONE : STONE2);
    m.c(x, 0.06, hz - 0.07, 0.24, 0.1 + ((i + 1) % 3) * 0.02, 0.15, i % 2 ? STONE2 : STONE);
  }
  for (let j = 0; j < 6; j++) {
    const z = -hz + 0.28 + j * ((2 * hz - 0.56) / 5);
    m.c(-hx + 0.07, 0.06, z, 0.15, 0.1 + (j % 3) * 0.02, 0.24, j % 2 ? STONE : STONE2);
    m.c(hx - 0.07, 0.06, z, 0.15, 0.1 + ((j + 2) % 3) * 0.02, 0.24, j % 2 ? STONE2 : STONE);
  }
  m.b(-hx + 0.15, 0.06, -hz + 0.15, hx - 0.15, 0.14, hz - 0.15, WATER);
  m.c(0.2, 0.14, 0.1, 0.5, 0.01, 0.34, WATER_L);
  const duck = (cx, cz, i) => {
    const g = m.g([cx, 0.14, cz], (t) => ({ oy: sin(t * 1.6 + i * 2) * 0.012, ry: sin(t * 0.4 + i) * 0.5 + i }));
    g.c(0, 0, 0, 0.2, 0.1, 0.3, i === 1 ? '#8C6A4A' : WHITE);
    g.c(0, 0.1, 0.1, 0.12, 0.12, 0.12, i === 1 ? '#3E7D5A' : WHITE);
    g.c(0, 0.14, 0.18, 0.08, 0.04, 0.08, '#F2A93B');
    g.c(0, 0.04, -0.17, 0.1, 0.06, 0.06, i === 1 ? '#8C6A4A' : WHITE);
    g.c(-0.04, 0.18, 0.14, 0.02, 0.02, 0.02, 'ink').c(0.04, 0.18, 0.14, 0.02, 0.02, 0.02, 'ink');
  };
  duck(-0.5, 0.0, 0);
  duck(0.2, 0.3, 1);
  duck(0.7, -0.3, 2);
  for (const [x, z, h] of [[-1.0, -0.7, 0.7], [-0.92, -0.62, 0.5], [1.0, 0.7, 0.62], [0.92, 0.62, 0.8], [1.02, -0.66, 0.5]]) {
    const g = m.g([x, 0.06, z], (t) => ({ rz: sin(t * 1.1 + x * 3) * 0.06 }));
    g.c(0, 0, 0, 0.03, h, 0.03, 'stem').c(0, h, 0, 0.06, 0.12, 0.06, '#7A4E2C');
  }
  m.c(-1.0, 0.16, 0.5, 0.2, 0.02, 0.2, 'leaf_light').c(-0.8, 0.15, 0.62, 0.16, 0.02, 0.16, 'leaf');
  return m;
};

MODELS['telescope-stand'] = () => {
  const m = new Def(2, 2);
  m.b(-0.3, 0, -0.26, -0.24, 0.72, -0.2, WOOD).b(0.24, 0, -0.26, 0.3, 0.72, -0.2, WOOD).b(-0.03, 0, 0.26, 0.03, 0.72, 0.32, WOOD);
  m.c(0, 0.68, 0, 0.6, 0.06, 0.56, WOOD_D).c(0, 0.74, 0, 0.2, 0.12, 0.2, BRASS);
  const g = m.g([0, 0.94, 0], (t) => ({ ry: sin(t * 0.3) * 0.35 }));
  g.c(0, -0.1, 0, 0.26, 0.1, 0.2, BRASS_L);
  // the tube leans up toward the right in three steps, with brass rings
  g.b(-0.3, -0.04, -0.1, 0.0, 0.16, 0.1, '#3A3D42');
  g.b(0.0, 0.0, -0.11, 0.34, 0.2, 0.11, '#2F5A8F').b(0.34, 0.0, -0.13, 0.4, 0.2, 0.13, BRASS);
  g.b(0.4, 0.07, -0.11, 0.74, 0.27, 0.11, '#2F5A8F').b(0.74, 0.07, -0.13, 0.8, 0.27, 0.13, BRASS);
  g.b(0.8, 0.14, -0.14, 1.12, 0.36, 0.14, '#3A3D42').b(1.12, 0.14, -0.1, 1.16, 0.36, 0.1, '#8FD3F0');
  return m;
};

MODELS['garden-fountain'] = () => {
  const m = new Def(4, 4);
  const tier = (y, r, h, c) => m.c(0, y, 0, r * 2, h, r * 2, c);
  tier(0, 0.95, 0.12, STONE_D);
  tier(0.12, 0.88, 0.16, STONE);
  tier(0.28, 0.8, 0.1, STONE2);
  m.c(0, 0.3, 0, 1.4, 0.08, 1.4, WATER);
  m.c(0, 0.28, 0, 0.3, 0.46, 0.3, STONE2);
  tier(0.74, 0.5, 0.1, STONE).c(0, 0.84, 0, 0.84, 0.06, 0.84, WATER);
  m.c(0, 0.74, 0, 0.14, 0.4, 0.14, STONE2);
  tier(1.14, 0.3, 0.1, STONE2).c(0, 1.24, 0, 0.48, 0.05, 0.48, WATER);
  m.c(0, 1.14, 0, 0.1, 0.3, 0.1, STONE2).c(0, 1.44, 0, 0.16, 0.12, 0.16, STONE).c(0, 1.56, 0, 0.08, 0.1, 0.08, BRASS);
  // falling water: small blue cubes that fall from each rim to the basin below and start again
  const drop = (x, z, y0, y1, i, size) => {
    const g = m.g([x, y0, z], (t) => ({ oy: -((((t * 0.9 + i * 0.37) % 1) * (y0 - y1))) }));
    g.c(0, 0, 0, size, size * 1.8, size, WATER_L);
  };
  let k = 0;
  for (const [x, z] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) for (let n = 0; n < 3; n++) drop(x, z, 0.84, 0.36, k++ + n * 0.3, 0.06);
  for (const [x, z] of [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]]) for (let n = 0; n < 3; n++) drop(x, z, 1.24, 0.9, k++ + n * 0.3, 0.05);
  for (let n = 0; n < 4; n++) drop(0, 0, 1.76, 1.3, n * 0.25, 0.05);
  return m;
};

// ---------------------------------------------------------------- gifts
MODELS['brass-windsock'] = () => {
  const m = new Def(1, 1);
  m.c(0, 0, 0, 0.18, 0.06, 0.18, STONE_D).c(0, 0.06, 0, 0.07, 1.34, 0.07, BRASS).c(0, 1.38, 0, 0.14, 0.06, 0.14, BRASS_L);
  const g = m.g([0, 1.3, 0], (t) => ({ ry: 0.6 + sin(t * 0.4) * 0.3 }));
  g.c(0.0, 0, 0.0, 0.05, 0.14, 0.04, BRASS).b(-0.08, -0.07, 0.0, 0.08, 0.07, 0.06, BRASS_L);
  const cols = [RED, WHITE, RED, WHITE, RED];
  cols.forEach((c, i) => {
    const w = 0.2 - i * 0.03;
    const g2 = m.g([0, 1.3, 0], (t) => ({ ry: 0.6 + sin(t * 0.4) * 0.3 + sin(t * 3 - i) * 0.04 * (i + 1) }));
    g2.c(0, -0.0, 0.1 + i * 0.13, w, w, 0.13, c);
  });
  return m;
};

MODELS['wardrobe-mirror'] = () => {
  const m = new Def(2, 1);
  m.c(-0.4, 0, 0, 0.1, 0.1, 0.34, WOOD_D).c(0.4, 0, 0, 0.1, 0.1, 0.34, WOOD_D);
  m.c(-0.4, 0.1, 0, 0.08, 1.4, 0.1, WOOD).c(0.4, 0.1, 0, 0.08, 1.4, 0.1, WOOD).c(0, 1.5, 0, 0.9, 0.1, 0.1, WOOD).c(0, 0.2, 0, 0.8, 0.08, 0.1, WOOD);
  m.c(0, 0.28, 0.0, 0.72, 1.22, 0.04, '#BFE3E0');
  m.c(-0.2, 0.9, 0.025, 0.06, 0.5, 0.02, '#E6F4F2').c(-0.06, 0.6, 0.025, 0.04, 0.3, 0.02, '#E6F4F2');
  m.c(0, 1.6, 0, 0.3, 0.1, 0.1, BRASS).c(0, 1.7, 0, 0.12, 0.08, 0.08, BRASS_L);
  return m;
};

MODELS['stone-path'] = () => {
  const m = new Def(4, 1);
  const slabs = [[-0.78, 0.04, 0.4, 0.4], [-0.36, -0.05, 0.38, 0.44], [0.06, 0.04, 0.42, 0.4], [0.5, -0.04, 0.38, 0.42], [0.86, 0.04, 0.26, 0.38]];
  slabs.forEach(([x, z, sx, sz], i) => m.c(x, 0, z, sx, 0.09 + (i % 2) * 0.02, sz, i % 2 ? 'flagstone' : 'cobble'));
  slabs.forEach(([x, z, sx, sz], i) => m.c(x, 0.09 + (i % 2) * 0.02, z, sx - 0.06, 0.02, sz - 0.06, i % 2 ? '#CFC8BC' : '#9A9085'));
  m.c(-0.57, 0, 0.2, 0.1, 0.05, 0.08, 'moss').c(0.28, 0, -0.2, 0.1, 0.05, 0.08, 'moss').c(0.7, 0, 0.2, 0.08, 0.05, 0.1, 'moss').c(-0.14, 0.0, 0.22, 0.06, 0.07, 0.06, 'leaf_light');
  return m;
};

MODELS['archipelago-flag'] = () => {
  const m = new Def(1, 1);
  m.c(0, 0, 0, 0.16, 0.06, 0.16, STONE_D).c(0, 0.06, 0, 0.06, 1.7, 0.06, WOOD).c(0, 1.76, 0, 0.1, 0.1, 0.1, BRASS_L);
  // a sky-blue banner with nine small islands (white blocks with a green top), waving column by column
  const cols = 9;
  for (let i = 0; i < cols; i++) {
    const g = m.g([0.03 + i * 0.066, 1.7, 0], (t) => ({ oz: sin(t * 3.2 - i * 0.7) * 0.03 * (i / cols + 0.2) }));
    g.c(0.033, -0.52, 0, 0.068, 0.52, 0.02, '#6FB6EA');
    const island = [[0, 0.1], [1, 0.3], [2, 0.12], [3, 0.34], [4, 0.2], [5, 0.38], [6, 0.12], [7, 0.3], [8, 0.18]].find((p) => p[0] === i);
    g.c(0.033, -0.52 + island[1] * 0.5, 0.012, 0.062, 0.06, 0.02, '#4C8C3A').c(0.033, -0.58 + island[1] * 0.5, 0.012, 0.05, 0.05, 0.02, '#F7F4EE');
  }
  return m;
};

export const DECOR_SIZES = {};
export const DECOR_MODEL_IDS = Object.keys(MODELS);
export function decorModel(id) {
  if (!MODELS[id]) throw new Error(`unknown decoration "${id}"`);
  return MODELS[id]();
}
