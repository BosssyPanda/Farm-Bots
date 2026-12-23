// The things on the album's shelves as plain box lists (metres, standing on y = 0, centred on x = z = 0): the crops and machines of the
// farm (blocky/farm/models.mjs), the 16 skins (blocky/skins) and the badges (gold medals). `itemBoxes(page, id)` -> { boxes, size } where
// a box is [x0, y0, z0, x1, y1, z1, colour, emissive?] and colour is a palette name, '#rrggbb' or a linear [r, g, b]; `size` = [w, h, d].
import { BOSSY } from '../buildings/bossy-model.mjs';
import { CROP_BOXES, digitBoxes, machineStatic } from '../farm/models.mjs';
import { skinParts } from '../skins/index.mjs';

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

function settle(boxes) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (const b of boxes) {
    x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); z0 = Math.min(z0, b[2]);
    x1 = Math.max(x1, b[3]); y1 = Math.max(y1, b[4]); z1 = Math.max(z1, b[5]);
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return { boxes: boxes.map((b) => [b[0] - cx, b[1] - y0, b[2] - cz, b[3] - cx, b[4] - y0, b[5] - cz, b[6], b[7]]), size: [x1 - x0, y1 - y0, z1 - z0] };
}

function crop(id) {
  const list = CROP_BOXES(id.toUpperCase(), 3, 5).map(([cx, y0, cz, sx, sy, sz, colour]) => [cx - sx / 2, y0, cz - sz / 2, cx + sx / 2, y0 + sy, cz + sz / 2, hex(colour)]);
  // a patch of soil under it
  list.push([-0.42, -0.06, -0.42, 0.42, 0, 0.42, 'soil']);
  return settle(list);
}

function machine(id) {
  const raw = machineStatic(id, { width: 3, height: 3 });
  // the sorting shelf runs along z: turn it a quarter so it faces the camera like the others
  const turned = id === 'sorting-shelf' ? raw.map(([x0, y0, z0, x1, y1, z1, c]) => [z0, y0, -x1, z1, y1, -x0, c]) : raw;
  return settle(turned);
}

function skin(id) {
  const parts = id === 'foreman-classic' ? BOSSY.parts : skinParts(id);
  const boxes = [];
  for (const key of ['body', 'head', 'armL', 'armR']) {
    const [px, py, pz] = parts[key].pivot;
    for (const [x0, y0, z0, x1, y1, z1, c, e] of parts[key].boxes) boxes.push([px + x0, py + y0, pz + z0, px + x1, py + y1, pz + z1, c, e]);
  }
  for (const rotor of parts.rotors ?? BOSSY.parts.rotors) {
    const [px, py, pz] = rotor.pivot;
    for (const [x0, y0, z0, x1, y1, z1, c, e] of rotor.boxes) boxes.push([px + x0, py + y0, pz + z0, px + x1, py + y1, pz + z1, c, e]);
  }
  return settle(boxes);
}

// A gold medal: a square plaque with a raised border and the number of the island or of the days in the middle, on a small stand.
function medal(id) {
  const m = /^island-(.+)$/.exec(id);
  const number = m ? ['home-farm', 'market-town', 'clockwork-workshop', 'harbor-warehouse', 'archive-tower', 'signal-lighthouse', 'windmill-works', 'hedge-maze', 'observatory'].indexOf(m[1]) + 1 : null;
  const days = /^streak-(\d+)$/.exec(id);
  const text = number !== null ? String(number) : days ? days[1] : '*';
  const out = [
    [-0.34, 0, -0.1, 0.34, 0.06, 0.1, 'plank_dark'],
    [-0.28, 0.06, -0.03, 0.28, 0.62, 0.03, '#E6A91A'],
    [-0.3, 0.06, -0.05, 0.3, 0.12, 0.05, '#FFD04A'],
    [-0.3, 0.56, -0.05, 0.3, 0.62, 0.05, '#FFD04A'],
    [-0.3, 0.06, -0.05, -0.24, 0.62, 0.05, '#FFD04A'],
    [0.24, 0.06, -0.05, 0.3, 0.62, 0.05, '#FFD04A'],
    [-0.2, 0.16, 0.03, 0.2, 0.52, 0.06, '#F2B930'],
  ];
  const digits = [...text];
  digits.forEach((d, i) => {
    const dx = (i - (digits.length - 1) / 2) * 0.2;
    for (const [cx, y0, , sx, sy, , colour] of digitBoxes(Number(d) || 0, 0.22, 0xfff3c9)) out.push([dx + cx - sx / 2, y0, 0.06, dx + cx + sx / 2, y0 + sy, 0.1, hex(colour), 0.4]);
  });
  return settle(out);
}

export function itemBoxes(page, id) {
  if (page === 'crops') return crop(id);
  if (page === 'machines') return machine(id);
  if (page === 'skins') return skin(id);
  return medal(id);
}
