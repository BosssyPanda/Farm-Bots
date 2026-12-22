// Ported from the founder-approved look sample (look-samples commit 59f111a, blocky/islands/hedge/buildings/faces.js), option B only. Changes: D0 (imports end in .mjs, shared/ one level up). To re-sync: copy the file again and re-apply the named changes.
// Wall-face helpers for the Hedge Maze buildings (the same idea as Market Town's bakery.js and the Home Farm farmhouse): put blocks and
// free boxes on a named face of a rectangular body, counted from the wall's outer surface. Coordinates are blocks.
//   const f = faces(kit, x0, x1, z0, z1)       the body's inclusive corner cells
//   f.put(side, u, y, k, name)                 one block: u along the face, k blocks inward from the outer surface
//   f.box(side, u0, y0, w0, u1, y1, w1, col)   a free box standing out from the face by w0..w1 (negative = recessed)
//   f.opening(side, u, y, { w, h, recess, shutters, sill, shutter, glass })   a lit window with frame, sill, head and shutters
//   f.longDetail(...)                          kit.detail split into 1-block pieces so the preview tool never hides it
// side is 'S' (+z), 'N' (-z), 'E' (+x) or 'W' (-x).

export function faces(kit, x0, x1, z0, z1) {
  const cell = (side, u, y, k) => {
    if (side === 'S') return [u, y, z1 - k];
    if (side === 'N') return [u, y, z0 + k];
    if (side === 'E') return [x1 - k, y, u];
    return [x0 + k, y, u];
  };
  const put = (side, u, y, k, name) => {
    const [x, yy, z] = cell(side, u, y, k);
    if (name === 'air') kit.clear(x, yy, z, x, yy, z);
    else kit.set(x, yy, z, name);
  };
  const detail = (a, b, c, d, e, f, colour, opts = {}) => {
    // split long flat things into one-block pieces (the preview tool sorts by minimum corner)
    const nx = Math.max(1, Math.ceil((d - a) / 1.2));
    const nz = Math.max(1, Math.ceil((f - c) / 1.2));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        kit.detail(a + ((d - a) * i) / nx, b, c + ((f - c) * j) / nz, a + ((d - a) * (i + 1)) / nx, e, c + ((f - c) * (j + 1)) / nz, colour, opts);
      }
    }
  };
  const box = (side, u0, y0, w0, u1, y1, w1, colour, opts) => {
    if (side === 'S') detail(u0, y0, z1 + 1 + w0, u1, y1, z1 + 1 + w1, colour, opts);
    else if (side === 'N') detail(u0, y0, z0 - w1, u1, y1, z0 - w0, colour, opts);
    else if (side === 'E') detail(x1 + 1 + w0, y0, u0, x1 + 1 + w1, y1, u1, colour, opts);
    else detail(x0 - w1, y0, u0, x0 - w0, y1, u1, colour, opts);
  };
  const opening = (side, u, y, { w = 2, h = 2, recess = false, shutters = true, sill = 0.4, shutter = 'shutter_green', glass = 'window', frame = 'timber' } = {}) => {
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < h; j++) {
        if (recess) {
          put(side, u + i, y + j, 0, 'air');
          put(side, u + i, y + j, 1, glass);
        } else put(side, u + i, y + j, 0, glass);
      }
    }
    const wf = recess ? -1 : 0;
    box(side, u + w / 2 - 0.1, y, wf, u + w / 2 + 0.1, y + h, wf + 0.22, frame);
    if (h >= 2) box(side, u, y + h / 2 - 0.1, wf, u + w, y + h / 2 + 0.1, wf + 0.22, frame);
    box(side, u - 0.4, y - 0.3, 0, u + w + 0.4, y, sill, frame);
    box(side, u - 0.35, y + h, 0, u + w + 0.35, y + h + 0.3, 0.3, frame);
    if (shutters) {
      box(side, u - 0.36, y, 0, u, y + h, 0.28, shutter);
      box(side, u + w, y, 0, u + w + 0.36, y + h, 0.28, shutter);
    }
  };
  return { put, box, opening, detail, cell };
}
