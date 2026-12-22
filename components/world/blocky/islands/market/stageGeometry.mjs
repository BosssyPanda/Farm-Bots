// Ported as written from the founder-approved look sample (look-samples commit 3541bc7, blocky/islands/market/stageGeometry.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The movable parts of the Sorting Row as plain box data (no three.js), in METRES. stage.js turns them into meshes; the
// picture tool (tools/market-view.mjs) draws them directly. A box is [x0, y0, z0, x1, y1, z1, colour] where colour is a
// palette name or an sRGB triple [r, g, b] in 0..255.
//
// Local origins:
//   tray and stack   the centre of the tray on the ground (y = 0 is the flagstones)
//   plate            the centre of the plate's front face (+z is toward the camera)
//   pennant          the point on the cord it hangs from

import { PALETTE } from '../../grid.mjs';

export const TRAY = { w: 1.4, d: 1.4, base: 0.08, top: 0.14 }; // brass tray 1.4 m square, its top face 0.14 m up
export const CRATE = 0.5; // one block of height
const RAMP_NAMES = ['awning_teal', 'ramp_green', 'ramp_yellow', 'awning_saffron', 'ramp_red'];
const hex = (name) => PALETTE[name].c[0];
const rgbOf = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];

// Colour of a stack of `height` blocks on the price ramp: 1 = teal #2F8F8B, 8 = ramp_red, with green, yellow and
// saffron between. Smooth in sRGB so every height has its own colour. Returns [r, g, b] bytes.
export function rampRgb(height, lo = 1, hi = 8) {
  const t = Math.min(1, Math.max(0, (height - lo) / (hi - lo))) * (RAMP_NAMES.length - 1);
  const i = Math.min(RAMP_NAMES.length - 2, Math.floor(t));
  const f = t - i;
  const a = rgbOf(hex(RAMP_NAMES[i]));
  const b = rgbOf(hex(RAMP_NAMES[i + 1]));
  return a.map((v, k) => Math.round(v + (b[k] - v) * f));
}
export const rampName = (height, lo = 1, hi = 8) => RAMP_NAMES[Math.round((Math.min(1, Math.max(0, (height - lo) / (hi - lo)))) * (RAMP_NAMES.length - 1))];

const shade = (rgb, k) => rgb.map((v) => Math.min(255, Math.round(v * k)));

// One stack of crates, `height` blocks tall, sitting on the tray top. Crates are 0.94 m square and 0.5 m tall; every crate
// has four dark corner posts, alternate crates are a shade darker, and the top has a pale lid.
export function stackBoxes(height, rgb = rampRgb(height)) {
  const out = [];
  for (let k = 0; k < height; k++) {
    const y0 = TRAY.top + k * CRATE;
    const y1 = y0 + CRATE;
    out.push([-0.47, y0 + 0.02, -0.47, 0.47, y1 - 0.02, 0.47, shade(rgb, k % 2 ? 0.92 : 1)]);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x0 = sx > 0 ? 0.39 : -0.51;
        const z0 = sz > 0 ? 0.39 : -0.51;
        out.push([x0, y0, z0, x0 + 0.12, y1, z0 + 0.12, 'crate_dark']);
      }
    }
  }
  const top = TRAY.top + height * CRATE;
  out.push([-0.4, top, -0.4, 0.4, top + 0.03, 0.4, shade(rgb, 1.12)]);
  return out;
}

// The brass tray: a flat plate with a low lip all round.
export function trayBoxes() {
  const hw = TRAY.w / 2;
  const hd = TRAY.d / 2;
  const { base, top } = TRAY;
  return [
    [-hw, base, -hd, hw, top - 0.03, hd, 'brass'],
    [-hw, top - 0.03, -hd, hw, top, -hd + 0.05, 'brass'],
    [-hw, top - 0.03, hd - 0.05, hw, top, hd, 'brass'],
    [-hw, top - 0.03, -hd + 0.05, -hw + 0.05, top, hd - 0.05, 'brass'],
    [hw - 0.05, top - 0.03, -hd + 0.05, hw, top, hd - 0.05, 'brass'],
  ];
}

// Two short iron rails under a tray (they stay on the ground; the tray rides on them).
export function railBoxes() {
  return [-0.45, 0.45].map((z) => [-0.74, 0, z - 0.04, 0.74, TRAY.base, z + 0.04, 'iron']);
}

// A 3 x 5 block font, cream pixels on the slate plate.
const FONT = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '001', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};
export const PLATE = { w: 0.9, h: 0.56, pixel: 0.09 }; // digits 0.45 m tall (about 18 px at 1440 wide in the field view)

// The slate backing (always there) and the cream digits for a whole number 0..99, centred.
export function plateBackBoxes() {
  return [[-PLATE.w / 2, -PLATE.h / 2, 0, PLATE.w / 2, PLATE.h / 2, 0.04, 'roof_slate_cap']];
}
export function plateDigitBoxes(n) {
  const text = String(Math.max(0, Math.min(99, Math.round(n))));
  const p = PLATE.pixel;
  const width = text.length * 3 * p + (text.length - 1) * p;
  const out = [];
  [...text].forEach((ch, d) => {
    const x0 = -width / 2 + d * 4 * p;
    FONT[ch].forEach((row, r) => {
      let c = 0;
      while (c < 3) {
        if (row[c] !== '1') {
          c++;
          continue;
        }
        let e = c;
        while (e < 3 && row[e] === '1') e++;
        out.push([x0 + c * p, (2 - r - 0.5) * p, 0.04, x0 + e * p, (2 - r + 0.5) * p, 0.065, 'cream']);
        c = e;
      }
    });
  });
  return out;
}

// A Price Ledger pennant, face down: a stepped cream triangle with a teal hem, hanging from the cord.
export function pennantBoxes() {
  return [
    [-0.3, -0.06, -0.012, 0.3, 0, 0.012, 'awning_teal'],
    [-0.3, -0.19, -0.012, 0.3, -0.06, 0.012, 'cream'],
    [-0.2, -0.32, -0.012, 0.2, -0.19, 0.012, 'cream'],
    [-0.1, -0.45, -0.012, 0.1, -0.32, 0.012, 'cream'],
  ];
}
