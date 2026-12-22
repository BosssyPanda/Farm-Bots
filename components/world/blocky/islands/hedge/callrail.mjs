// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/callrail.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// Hedge Maze (island 08), the Call Rail: a stone trough of 14 slots along the south front of the maze, where every method call drops a
// numbered cube (brief section 2). Slot k has its centre at x = -4 + k metres (k = 0..13), z 15..16 m: 14 m x 1 m x 0.5 m.
//
// Footprint 28 x 2 blocks: x -9..18, z 30..31 (absolute blocks), 1 block high plus the brass numbers lying flat on the front rim.
// In the picture four marble cubes (1 m) rest in slots 0..3 with their argument tags (4, 3, 2, 1): the call stack of factorial(4)
// stopped part way ("Scripted demo"). Cubes are baked blocks here; the stage will replace them by movable parts.
//
// EXPORTS  buildRail(kit, opts)  opts.depth (cubes drawn, default 4) ; anchors (absolute blocks): railSlot0 .. railSlot13 (the centre of
//          each slot at the trough floor), railFront. RAIL = { x0, z0, slots, slotW }.

export const RAIL = { x0: -9, z0: 30, slots: 14, slotW: 2 };

// 3 x 5 pixel digits
const FONT = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};

// flat pixel digits lying on a horizontal surface at height y (blocks); cx, cz = centre; px = pixel size (blocks); upright: false = flat
function digits(kit, text, cx, cz, y, px, colour, opts = {}) {
  const glyphs = String(text).split('');
  const w = glyphs.length * 3 + (glyphs.length - 1);
  let gx = cx - (w * px) / 2;
  for (const g of glyphs) {
    FONT[g].forEach((row, j) => {
      [...row].forEach((on, i) => {
        if (on === '1') kit.detail(gx + i * px, y, cz - 2.5 * px + j * px, gx + (i + 1) * px, y + (opts.h ?? 0.06), cz - 2.5 * px + (j + 1) * px, colour, opts.emissive ? { emissive: 1 } : {});
      });
    });
    gx += 4 * px;
  }
}

// the same digits standing on a vertical face that looks south: centre cx, base y, face z; the glyph is 5 pixels tall
function digitsUpright(kit, text, cx, y, z, px, colour, opts = {}) {
  const glyphs = String(text).split('');
  const w = glyphs.length * 3 + (glyphs.length - 1);
  let gx = cx - (w * px) / 2;
  for (const g of glyphs) {
    FONT[g].forEach((row, j) => {
      [...row].forEach((on, i) => {
        if (on === '1') kit.detail(gx + i * px, y + (4 - j) * px, z, gx + (i + 1) * px, y + (5 - j) * px, z + 0.06, colour, opts.emissive ? { emissive: 1 } : {});
      });
    });
    gx += 4 * px;
  }
}

export function buildRail(kit, opts = {}) {
  const { depth = 4 } = opts;
  const { x0, z0, slots, slotW } = RAIL;
  const x1 = x0 + slots * slotW - 1;
  // the trough: stone shell, a darker floor, a front rim that carries the numbers
  kit.fill(x0, 0, z0, x1, 0, z0 + 1, 'rock');
  for (let k = 0; k < slots; k++) {
    const sx = x0 + k * slotW;
    // each slot is a shallow pocket on the back row; the divider between slots is the full-height flagstone
    kit.set(sx, 0, z0, 'deep');
    kit.set(sx + 1, 0, z0, 'deep');
    kit.anchor(`railSlot${k}`, sx + 1, 1, z0 + 0.5);
  }
  // end posts: marble stumps with a brass cap so the rail has a beginning and an end
  for (const ex of [x0 - 1, x1 + 1]) {
    kit.fill(ex, 0, z0, ex, 1, z0 + 1, 'marble');
    kit.detail(ex - 0.1, 2, z0 - 0.1, ex + 1.1, 2.3, z0 + 2.1, 'brass');
  }
  kit.fill(x0 - 1, 0, z0, x0 - 1, 0, z0 + 1, 'stone');
  kit.fill(x1 + 1, 0, z0, x1 + 1, 0, z0 + 1, 'stone');
  // numbers 0..13 in brass, lying on the front rim
  for (let k = 0; k < slots; k++) digits(kit, k, x0 + k * slotW + 1, z0 + 1.5, 1.0, 0.17, 'brass', { emissive: true });
  // the dividers: thin brass studs between slots
  for (let k = 1; k < slots; k++) kit.detail(x0 + k * slotW - 0.07, 1.0, z0 + 0.1, x0 + k * slotW + 0.07, 1.12, z0 + 0.9, 'iron');
  // the cubes: 1 m marble blocks (2 x 2 x 2) with a brass tag showing the argument on the front
  for (let k = 0; k < depth; k++) {
    const sx = x0 + k * slotW;
    kit.fill(sx, 1, z0 - 1 + 1, sx + 1, 2, z0 + 1 - 0, 'marble');
    kit.fill(sx, 1, z0, sx + 1, 2, z0 + 1, 'marble');
    const arg = depth - k;
    kit.detail(sx + 0.15, 1.1, z0 + 2.0, sx + 1.85, 1.95, z0 + 2.1, 'ink');
    digitsUpright(kit, arg, sx + 1, 1.2, z0 + 2.1, 0.13, 'hat', { emissive: true });
  }
  kit.anchor('railFront', x0 + (slots * slotW) / 2, 0, z0 + 2);
  kit.count('call rail slots', slots);
  kit.count('call rail cubes', depth);
}
