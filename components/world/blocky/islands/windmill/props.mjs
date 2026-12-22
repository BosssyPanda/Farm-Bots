// Small props of Windmill Works (island 07): poplars, lamp posts, wind-ribbon poles, flour sack stacks, coal and gear piles, rope coils,
// a ladder, spare millstones, a weather vane, the sack hoist on the rim, the Control Post. Everything is blocks and free boxes of the
// Windmill palette (blocky/grid.js). Units: blocks (0.5 m); +z south, +x east; y = 0 is the first course above the ground.
// Every function is (kit, x, z, opts): x, z = the cell the prop stands on (its south-west corner is (x, z) unless noted).

import { sack } from './kitx.mjs';

const FLOURS = ['flour', 'flour', 'barley', 'sail_indigo'];

// 7 m poplar (14 blocks), 3 blocks wide: a short trunk and a tall narrow crown of leaf blocks, lighter on the west side where
// the evening light falls, plus a few dark pockets so it never reads as one smooth sausage.
export function poplar(kit, x, z, { seed = 1, height = 14, lean = 0 } = {}) {
  const cx = x + 0.5;
  const cz = z + 0.5;
  for (let y = 0; y < 3; y++) kit.set(x, y, z, 'log');
  kit.fill(x - 1, 0, z, x - 1, 0, z, 'dirt');
  const top = height - 1;
  for (let y = 2; y <= top; y++) {
    const t = (y - 2) / (top - 2);
    // a spindle: widest at 35 percent of the way up, a point at the top
    const r = Math.max(0.6, 1.8 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) ** 0.7);
    const sx = lean * t * t;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const d = Math.hypot(dx + 0.5 - sx - 0.0, dz + 0.5 - 0.0);
        if (d > r) continue;
        const h = (dx * 7 + dz * 13 + y * 5 + seed * 11) & 7;
        const west = dx < 0 ? 1 : 0;
        const col = h === 0 ? 'leaf_dark' : west && h < 5 ? 'leaf_light' : h < 3 ? 'leaf' : 'leaf_dark';
        kit.add(x + dx + Math.round(sx), y, z + dz, col);
      }
    }
  }
  kit.set(x, top + 1, z, 'leaf_light');
  kit.anchor(`poplar_${x}_${z}`, cx, height, cz);
  kit.count('poplars');
}

// A lamp post 3 m tall (6 blocks): stone foot, iron pole, a bracket arm and a lantern. Lights the ground 12 blocks wide.
export function lampPost(kit, x, z, { arm = 'e' } = {}) {
  kit.set(x, 0, z, 'stone');
  kit.detail(x + 0.35, 1, z + 0.35, x + 0.65, 5.2, z + 0.65, 'iron');
  kit.detail(x + 0.25, 1, z + 0.25, x + 0.75, 1.4, z + 0.75, 'iron');
  const dx = arm === 'e' ? 1 : arm === 'w' ? -1 : 0;
  const dz = arm === 's' ? 1 : arm === 'n' ? -1 : 0;
  const lx = x + 0.5 + dx * 0.9;
  const lz = z + 0.5 + dz * 0.9;
  kit.detail(Math.min(x + 0.5, lx) - 0.12, 5.0, Math.min(z + 0.5, lz) - 0.12, Math.max(x + 0.5, lx) + 0.12, 5.25, Math.max(z + 0.5, lz) + 0.12, 'iron');
  kit.lantern(lx, 4.55, lz);
  kit.set(x, 5, z, 'iron');
  kit.light(x, 4, z, 14);
  kit.count('lamp posts');
}

// A pole with a 4 m cloth ribbon (8 blocks) streaming east. wind 0..1: how flat it flies (0 hangs and waves, 1 is flat out).
export function ribbonPole(kit, x, z, { colour = 'sail_indigo', wind = 0.5, phase = 0 } = {}) {
  kit.detail(x + 0.35, 0, z + 0.35, x + 0.65, 7, z + 0.65, 'plank_dark');
  kit.detail(x + 0.25, 7, z + 0.25, x + 0.75, 7.3, z + 0.75, 'brass');
  const n = 8;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const sag = (1 - wind) * 1.9 * t * t;
    const wave = Math.sin(phase + t * 5.2) * (0.18 + 0.32 * wind) * (0.25 + t);
    const y = 6.55 - sag + wave;
    const h = 0.8 - 0.35 * t;
    const zz = z + 0.45 + Math.sin(phase * 1.7 + t * 3.1) * 0.15 * wind * t;
    kit.detail(x + 0.65 + i * 0.95, y - h / 2, zz, x + 0.65 + (i + 1) * 0.95, y + h / 2, zz + 0.12, i % 3 === 2 ? 'cloth' : colour);
  }
  kit.count('wind ribbons');
}

// A stack of flour sacks, 3 + 2 + 1 (or fewer): floor area about 5 x 2 blocks, 4 blocks tall. (x, z) = west end, south edge.
export function sackStack(kit, x, z, { n = 6, seed = 1, rot = 0 } = {}) {
  const rows = n >= 6 ? [3, 2, 1] : n >= 3 ? [2, 1] : [1];
  rows.forEach((count, r) => {
    for (let i = 0; i < count; i++) {
      const colour = FLOURS[(seed + i + r * 2) % FLOURS.length];
      const sx = rot ? x + 0.1 : x + (r * 0.75) + i * 1.65;
      const sz = rot ? z + r * 0.75 + i * 1.65 : z;
      sack(kit, sx, r * 1.45, sz, colour, { w: 1.5, d: 1.4, h: 1.5 });
    }
  });
  kit.count('sack stacks');
}

// A coal pile: stepped heap of coal blocks, 5 x 4 blocks, 3 tall, with a shovel standing in it.
export function coalPile(kit, x, z) {
  const rows = [[0, 0, 5, 4], [1, 1, 3, 2], [2, 1, 2, 2]];
  rows.forEach(([y, o, w, d], i) => {
    for (let dz = 0; dz < d; dz++) for (let dx = 0; dx < w; dx++) kit.set(x + o + dx, y, z + o + dz - (i === 0 ? 0 : 0), (dx + dz + y) % 3 === 0 ? 'iron' : 'coal');
  });
  kit.detail(x + 4.2, 0, z + 1.2, x + 4.45, 2.8, z + 1.45, 'plank_dark');
  kit.detail(x + 3.95, 2.8, z + 1.1, x + 4.7, 3.2, z + 1.55, 'metal');
  kit.count('coal piles');
}

// A heap of scrap gears: brass and copper toothed discs lying and leaning, 5 x 4 blocks, 3 tall.
export function gearPile(kit, x, z) {
  const disc = (cx, y, cz, r, colour) => {
    kit.detail(cx - r, y, cz - r * 0.35, cx + r, y + 0.35, cz + r * 0.35, colour);
    kit.detail(cx - r * 0.35, y, cz - r, cx + r * 0.35, y + 0.35, cz + r, colour);
    kit.detail(cx - r * 0.75, y, cz - r * 0.75, cx + r * 0.75, y + 0.35, cz + r * 0.75, colour);
    kit.detail(cx - 0.18, y + 0.35, cz - 0.18, cx + 0.18, y + 0.6, cz + 0.18, 'iron');
  };
  disc(x + 1.6, 0, z + 1.6, 1.5, 'brass');
  disc(x + 3.4, 0, z + 2.3, 1.1, 'copper');
  disc(x + 2.2, 0.35, z + 2.4, 0.9, 'iron');
  // a gear standing on edge against the heap
  kit.detail(x + 0.4, 0, z + 0.2, x + 0.75, 2.2, z + 2.6, 'brass');
  kit.detail(x + 0.35, 0.3, z + 0.9, x + 0.8, 0.8, z + 1.8, 'brass');
  kit.detail(x + 0.35, 1.5, z + 0.9, x + 0.8, 2.0, z + 1.8, 'brass');
  kit.count('gear piles');
}

// A coil of rope, 3 x 3 blocks, 1 tall.
export function ropeCoil(kit, x, z) {
  for (const [i, h] of [[0, 0.5], [1, 1.0]]) {
    const o = i * 0.45;
    kit.detail(x + o, i * 0.5, z + o, x + 3 - o, h, z + 0.5 + o, 'rope');
    kit.detail(x + o, i * 0.5, z + 2.5 - o, x + 3 - o, h, z + 3 - o, 'rope');
    kit.detail(x + o, i * 0.5, z + 0.5 + o, x + 0.5 + o, h, z + 2.5 - o, 'rope');
    kit.detail(x + 2.5 - o, i * 0.5, z + 0.5 + o, x + 3 - o, h, z + 2.5 - o, 'rope');
  }
  kit.count('rope coils');
}

// A ladder leaning on a wall facing `face` ('n' wall to the north: the ladder leans north). 1 wide, 8 tall.
export function ladder(kit, x, z, { face = 'n', height = 8 } = {}) {
  const lean = 0.9;
  for (const s of [0.15, 0.85]) {
    const [a0, a1] = face === 'n' || face === 's' ? [x + s - 0.06, x + s + 0.06] : [z + s - 0.06, z + s + 0.06];
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const y0 = (i * height) / steps;
      const y1 = ((i + 1) * height) / steps;
      const o0 = lean * (y0 / height);
      const o1 = lean * (y1 / height);
      if (face === 'n') kit.detail(a0, y0, z + 0.9 - o1, a1, y1, z + 0.9 - o0 + 0.12, 'plank_dark');
      else if (face === 's') kit.detail(a0, y0, z + 0.1 + o0 - 0.12, a1, y1, z + 0.1 + o1, 'plank_dark');
      else if (face === 'w') kit.detail(x + 0.9 - o1, y0, a0, x + 0.9 - o0 + 0.12, y1, a1, 'plank_dark');
      else kit.detail(x + 0.1 + o0 - 0.12, y0, a0, x + 0.1 + o1, y1, a1, 'plank_dark');
    }
  }
  for (let r = 1; r < 8; r++) {
    const y = (r * height) / 8.4;
    const o = lean * (y / height);
    if (face === 'n') kit.detail(x + 0.15, y, z + 0.9 - o, x + 0.85, y + 0.12, z + 1.0 - o, 'plank');
    else if (face === 's') kit.detail(x + 0.15, y, z + 0.0 + o, x + 0.85, y + 0.12, z + 0.1 + o, 'plank');
    else if (face === 'w') kit.detail(x + 0.9 - o, y, z + 0.15, x + 1.0 - o, y + 0.12, z + 0.85, 'plank');
    else kit.detail(x + 0.0 + o, y, z + 0.15, x + 0.1 + o, y + 0.12, z + 0.85, 'plank');
  }
  kit.count('ladders');
}

// A spare millstone: a stone disc 3 blocks across and 1 block thick on its side (leaning) or flat on a timber pallet. flat: lying.
export function spareStone(kit, x, z, { flat = true, colour = 'flagstone' } = {}) {
  if (flat) {
    kit.detail(x - 0.1, 0, z - 0.1, x + 3.1, 0.35, z + 3.1, 'plank_dark');
    kit.cyl(x + 1.5, z + 1.5, 0, 0, 1.55, colour);
    kit.cyl(x + 1.5, z + 1.5, 1, 1, 1.1, 'stone');
    kit.set(x + 1, 1, z + 1, 'iron');
  } else {
    // standing on its edge, a disc in the x-y plane: 3 wide, 3 tall, 1 thick
    for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
      if ((dx === 0 || dx === 2) && (dy === 0 || dy === 2) && !(dx === 1)) continue;
      kit.set(x + dx, dy, z, dy === 1 && dx === 1 ? 'iron' : colour);
    }
    kit.detail(x + 0.5, 0, z + 1.0, x + 2.5, 0.4, z + 1.8, 'plank_dark');
  }
  kit.count('spare millstones');
}

// A weather vane on a pole: a rooster-less arrow, brass, 4 blocks above (x, y, z).
export function weatherVane(kit, x, y, z, { dir = 1 } = {}) {
  kit.detail(x - 0.06, y, z - 0.06, x + 0.06, y + 2.4, z + 0.06, 'iron');
  kit.detail(x - 0.9 * dir, y + 2.2, z - 0.05, x + 0.9 * dir, y + 2.45, z + 0.05, 'brass');
  kit.detail(x + 0.9 * dir, y + 2.05, z - 0.05, x + 1.4 * dir, y + 2.6, z + 0.05, 'brass');
  kit.detail(x - 1.2 * dir, y + 2.0, z - 0.05, x - 0.9 * dir, y + 2.7, z + 0.05, 'brass');
  kit.detail(x - 0.3, y + 1.4, z - 0.05, x + 0.3, y + 1.55, z + 0.05, 'brass');
  kit.count('weather vanes');
}

// The sack hoist on the south-west rim: a post, a jib out over the edge, a pulley, and a rope with a sack hanging in the sky.
// (x, z) = the post's cell; the jib points toward (+dx, +dz) in `out`.
export function sackHoist(kit, x, z, { out = [-1, 1] } = {}) {
  kit.fill(x, 0, z, x + 1, 0, z + 1, 'plank_dark');
  kit.fill(x, 1, z, x, 9, z, 'timber');
  kit.fill(x + 1, 1, z + 1, x + 1, 1, z + 1, 'stone');
  const ox = out[0];
  const oz = out[1];
  // jib: a diagonal beam
  for (let i = 0; i < 6; i++) kit.set(x + ox * i, 9, z + oz * i, 'timber');
  for (let i = 1; i < 4; i++) kit.set(x + ox * i, 9 - 1, z + oz * i, 'plank_dark');
  kit.line(x, 6, z, x + ox * 3, 9, z + oz * 3, 'plank_dark');
  const px = x + ox * 5 + 0.5;
  const pz = z + oz * 5 + 0.5;
  kit.detail(px - 0.35, 8.3, pz - 0.35, px + 0.35, 8.95, pz + 0.35, 'brass');
  kit.detail(px - 0.05, 2.2, pz - 0.05, px + 0.05, 8.3, pz + 0.05, 'rope');
  sack(kit, px - 0.75, 0.5, pz - 0.7, 'flour', { w: 1.5, d: 1.4, h: 1.6 });
  kit.detail(px - 0.05, 2.1, pz - 0.05, px + 0.05, 2.2, pz + 0.05, 'rope');
  // the hauling rope runs down the post to a cleat
  kit.detail(x + 0.9, 1.2, z + 0.4, x + 1.05, 8.6, z + 0.55, 'rope');
  kit.detail(x + 0.75, 1.0, z + 0.3, x + 1.3, 1.4, z + 0.7, 'iron');
  kit.count('sack hoists');
}

// The Control Post (brief section 8): the Mill Governor, shuttered and dark until the HL challenge. A 4 x 4 stone plinth with a closed
// iron-banded plank housing, a brass dome, a gauge disc on the south face (dark, no green band yet) and, beside it, a 2-block glass tube
// 6 blocks tall with an ember-red column. (x, z) = the housing's centre cell.
// D21: `moving` (the game's default) leaves out the two shutters with their brass latch and the thermometer's ember column: moveStage.mjs
// draws them as movable parts, closed and at the sample's level, so a run can open the housing and move the column.
export function controlPost(kit, x, z, { moving = true } = {}) {
  const x0 = x - 2;
  const z0 = z - 2;
  kit.fill(x0, 0, z0, x0 + 3, 0, z0 + 3, 'stone');
  kit.fill(x0, 1, z0, x0 + 3, 1, z0 + 3, 'cobble');
  kit.fill(x0 + 1, 2, z0 + 1, x0 + 2, 6, z0 + 2, 'plank_dark');
  if (!moving) {
    // shutters: two doors closed on the south face, each iron-banded
    for (const sx of [x0 + 1, x0 + 2]) {
      kit.detail(sx + 0.05, 2.1, z0 + 3, sx + 0.95, 5.9, z0 + 3.2, 'plank');
      kit.detail(sx + 0.05, 3.0, z0 + 3.2, sx + 0.95, 3.25, z0 + 3.3, 'iron');
      kit.detail(sx + 0.05, 4.8, z0 + 3.2, sx + 0.95, 5.05, z0 + 3.3, 'iron');
    }
    kit.detail(x0 + 1.9, 3.8, z0 + 3.3, x0 + 2.1, 4.2, z0 + 3.45, 'brass');
  }
  // brass dome
  kit.fill(x0, 7, z0, x0 + 3, 7, z0 + 3, 'brass');
  kit.fill(x0 + 1, 8, z0 + 1, x0 + 2, 8, z0 + 2, 'copper');
  kit.detail(x0 + 1.8, 8.9, z0 + 1.8, x0 + 2.2, 10.0, z0 + 2.2, 'iron');
  kit.detail(x0 + 1.5, 9.9, z0 + 1.5, x0 + 2.5, 10.2, z0 + 2.5, 'brass');
  // closed gauge disc on the west face
  kit.detail(x0 - 0.25, 3.2, z0 + 1.0, x0, 5.0, z0 + 3.0, 'iron');
  kit.detail(x0 - 0.35, 3.5, z0 + 1.3, x0 - 0.2, 4.7, z0 + 2.7, 'coal');
  // thermometer tube beside it (east), 2 blocks wide, 6 tall
  kit.fill(x0 + 4, 0, z0 + 1, x0 + 5, 0, z0 + 2, 'stone');
  kit.detail(x0 + 4.3, 0.2, z0 + 1.3, x0 + 4.7, 6.2, z0 + 1.7, 'plaster_blue');
  if (!moving) kit.detail(x0 + 4.4, 0.4, z0 + 1.4, x0 + 4.6, 3.4, z0 + 1.6, 'ramp_red');
  kit.detail(x0 + 4.2, 6.2, z0 + 1.2, x0 + 4.8, 6.5, z0 + 1.8, 'brass');
  kit.detail(x0 + 4.1, 0.2, z0 + 1.1, x0 + 4.9, 0.7, z0 + 1.9, 'brass');
  kit.lantern(x0 + 0.5, 2.6, z0 + 4.4);
  kit.detail(x0 + 0.35, 0.5, z0 + 4.25, x0 + 0.65, 2.1, z0 + 4.55, 'iron');
  kit.count('control post');
}
