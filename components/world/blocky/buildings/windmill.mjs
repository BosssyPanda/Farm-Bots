// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/windmill.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The windmill tower: a round, tapered, plastered tower on a cobble base, with a gallery, a slate cap and an axle.
// The sails are not blocks: they turn, so the scene draws them from sailArm(). One block is half a metre.

export const SAIL_LENGTH = 14;

// One sail arm in hub-local blocks: the hub is the origin, the arm points up (+y), the sail faces +z.
// Boxes are [x0, y0, z0, x1, y1, z1, colourName], everything within z -0.3 .. 0.3.
export function sailArm() {
  const L = SAIL_LENGTH;
  const arm = [];
  // The spar, and the lattice frame (outer stile, end rung and a rung every 1.5 blocks) to one side of it.
  arm.push([-0.25, 0, -0.3, 0.25, L, 0.3, 'timber']);
  arm.push([3.5, 1.5, -0.15, 3.75, L, 0.15, 'timber']);
  arm.push([0.25, L - 0.25, -0.15, 3.75, L, 0.15, 'timber']);
  const rungs = [];
  for (let y = 1.5; y < L - 0.3; y += 1.5) rungs.push(y);
  for (const y of rungs) arm.push([0.25, y - 0.125, -0.15, 3.75, y + 0.125, 0.15, 'timber']);
  // Cloth over the inner two thirds, one panel between each pair of rungs.
  const clothEnd = 1.5 + Math.round(((L - 1.5) * 2) / 3 / 1.5) * 1.5;
  for (let i = 0; i + 1 < rungs.length; i++) {
    if (rungs[i + 1] > clothEnd + 0.01) break;
    arm.push([0.25, rungs[i] + 0.125, 0.1, 3.5, rungs[i + 1] - 0.125, 0.3, 'cloth']);
  }
  return arm;
}

// ---------------------------------------------------------------- the tower
// Three batter steps of one block each, every step sitting on a timber belt so the ledge reads as trim.
const TOWER_H = 22;
const radiusAt = (y) => (y <= 8 ? 6.5 : y <= 17 ? 5.5 : 4.5);

const FLOWERS = ['flower_red', 'flower_yellow', 'flower_cream', 'flower_pink'];

export function build(kit, at) {
  const ax = at.x;
  const az = at.z;

  // Outermost wall cell on a face. dir 'S' faces south (+z, u runs along x); 'E' faces east (+x, u runs along z).
  const surf = (dir, u, y) => {
    const r = radiusAt(y);
    if (dir === 'S') {
      const dx = u + 0.5 - ax;
      return Math.ceil(Math.sqrt(Math.max(0, r * r - dx * dx)) + az - 0.5) - 1;
    }
    const dz = u + 0.5 - az;
    return Math.ceil(Math.sqrt(Math.max(0, r * r - dz * dz)) + ax - 0.5) - 1;
  };
  const cell = (dir, u, y, c, name) => (dir === 'S' ? kit.set(u, y, c, name) : kit.set(c, y, u, name));
  const dbox = (dir, u0, u1, y0, y1, d0, d1, colour) => (dir === 'S' ? kit.detail(u0, y0, d0, u1, y1, d1, colour) : kit.detail(d0, y0, u0, d1, y1, u1, colour));

  // ---- plinth, then the courses: cobble base, plaster body, two timber bands
  kit.cyl(ax, az, 0, 0, radiusAt(0) + 1.0, 'stone');
  for (let y = 0; y < TOWER_H; y++) {
    let name = y < 4 ? 'cobble' : 'plaster';
    if (y === 8 || y === 17) name = 'timber';
    kit.cyl(ax, az, y, y, radiusAt(y), name);
  }
  kit.count('windmill');

  // ---- the arched door, 2 wide x 4 high, facing south: flush frame, proud lintel, a lit fanlight, one stone step
  const zp = (y) => Math.max(surf('S', ax - 2, y), surf('S', ax - 1, y), surf('S', ax, y), surf('S', ax + 1, y));
  for (let y = 0; y <= 5; y++) {
    const p = zp(y);
    for (const u of [ax - 2, ax + 1]) {
      const top = y === 5 ? p + 1 : p;
      for (let c = surf('S', u, y); c <= top; c++) cell('S', u, y, c, 'plank');
    }
    for (const u of [ax - 1, ax]) {
      if (y === 5) {
        for (let c = surf('S', u, y); c <= p + 1; c++) cell('S', u, y, c, 'plank');
      } else {
        cell('S', u, y, p, 'air');
        cell('S', u, y, p - 1, y === 4 ? 'window' : 'door');
      }
    }
  }
  const p0 = zp(0);
  for (const u of [ax - 2, ax - 1, ax, ax + 1]) {
    cell('S', u, 0, p0 + 1, 'stone');
    cell('S', u, 0, p0 + 2, 'stone');
  }
  // door furniture: handle and two straps
  kit.detail(ax + 0.45, 1.8, p0 - 0.05, ax + 0.75, 2.2, p0 + 0.25, 'iron');
  kit.detail(ax - 1, 0.8, p0 - 0.05, ax - 0.2, 1.05, p0 + 0.2, 'iron');
  kit.detail(ax - 1, 2.75, p0 - 0.05, ax - 0.2, 3.0, p0 + 0.2, 'iron');
  kit.count('door');

  // ---- windows: 2 wide x 3 high, recessed one block, shutters either side, a sill or flower box below
  const windowAt = (dir, u0, y0, { box = false } = {}) => {
    for (const u of [u0, u0 + 1]) {
      for (let y = y0; y < y0 + 3; y++) {
        const c = surf(dir, u, y);
        cell(dir, u, y, c, 'air');
        cell(dir, u, y, c - 1, 'window');
      }
    }
    for (const u of [u0 - 1, u0 + 2]) for (let y = y0; y < y0 + 3; y++) cell(dir, u, y, surf(dir, u, y), 'shutter_green');
    // stone sill (or flower box) proud below, mullion and transom in the glass
    for (const u of [u0, u0 + 1]) {
      const cLow = surf(dir, u, y0 - 1);
      cell(dir, u, y0 - 1, cLow + 1, box ? 'plank_dark' : 'stone');
      if (!box) cell(dir, u, y0 - 1, cLow, 'stone');
      const c = surf(dir, u, y0 + 1);
      dbox(dir, u, u + 1, y0 + 1.4, y0 + 1.65, c, c + 0.25, 'timber');
    }
    const cm = Math.min(surf(dir, u0, y0 + 1), surf(dir, u0 + 1, y0 + 1));
    dbox(dir, u0 + 0.875, u0 + 1.125, y0, y0 + 3, cm, cm + 0.25, 'timber');
    if (box) {
      let n = 0;
      for (const u of [u0, u0 + 1]) {
        const c = surf(dir, u, y0 - 1) + 1;
        for (const off of [0.3, 0.72]) {
          const colour = FLOWERS[(n + Math.abs(u0)) % FLOWERS.length];
          const h = 0.5 + 0.12 * (n % 3);
          const lat = u + off;
          const dep = c + 0.5;
          if (dir === 'S') {
            kit.bit(lat, y0, dep, 0.25, h, 0.25, 'stem', 0.6);
            kit.bit(lat, y0 + h, dep, 0.4, 0.35, 0.4, colour, 1);
          } else {
            kit.bit(dep, y0, lat, 0.25, h, 0.25, 'stem', 0.6);
            kit.bit(dep, y0 + h, lat, 0.4, 0.35, 0.4, colour, 1);
          }
          n++;
        }
      }
    }
    kit.count('window');
  };
  windowAt('S', ax - 5, 4, { box: true });
  windowAt('S', ax + 3, 4, { box: true });
  windowAt('S', ax - 1, 14, { box: true });
  windowAt('E', az - 1, 4);

  // a cat-sized door a block above the plinth, under the left window, with a timber lintel
  {
    const u = ax - 5;
    const c = surf('S', u, 1);
    kit.set(u, 1, c, 'air');
    kit.set(u, 1, c - 1, 'door');
    kit.set(u, 2, c, 'timber');
    kit.detail(u + 0.55, 1.4, c - 0.05, u + 0.8, 1.7, c + 0.2, 'iron');
    kit.count('cat door');
  }

  // flour sacks stacked against the wall by the door
  {
    const c = surf('S', ax + 3, 1) + 1;
    kit.set(ax + 3, 1, c, 'cloth');
    kit.set(ax + 4, 1, c, 'cloth');
    kit.set(ax + 3, 2, c, 'cloth');
    kit.detail(ax + 3.2, 3.0, c + 0.2, ax + 3.8, 3.25, c + 0.8, 'rope');
    kit.count('sacks');
  }

  // ---- the lantern by the door, hung from an iron arm
  {
    const u = ax - 3;
    const face = surf('S', u, 3) + 1;
    const lx = u + 0.5;
    kit.detail(lx - 0.125, 3.55, face - 0.1, lx + 0.125, 3.8, face + 1.3, 'iron');
    kit.detail(lx - 0.125, 3.3, face + 1.05, lx + 0.125, 3.55, face + 1.3, 'iron');
    kit.lantern(lx, 2.8, face + 1.0);
  }

  // ---- the gallery: a plank ring two blocks wider than the wall, on corbel braces, with posts and a block rail
  {
    const gy = 9;
    const out = radiusAt(gy) + 2.0;
    const R = Math.ceil(out) + 1;
    for (let z = az - R; z <= az + R; z++) {
      for (let x = ax - R; x <= ax + R; x++) {
        if (Math.hypot(x + 0.5 - ax, z + 0.5 - az) < out && kit.get(x, gy, z) === null) kit.set(x, gy, z, 'plank_dark');
      }
    }
    // braces under the floor edge, one every 30 degrees
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      const r = radiusAt(8) + 0.45;
      kit.add(Math.floor(ax + Math.cos(a) * r), 8, Math.floor(az + Math.sin(a) * r), 'timber');
    }
    // posts, then a top rail (a ring of small overlapping boxes)
    const rr = out - 0.45;
    const posts = 28;
    for (let k = 0; k < posts; k++) {
      const a = (k / posts) * Math.PI * 2;
      const x = ax + Math.cos(a) * rr;
      const z = az + Math.sin(a) * rr;
      kit.detail(x - 0.17, gy + 1, z - 0.17, x + 0.17, gy + 1.9, z + 0.17, 'timber');
    }
    const segs = 176;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const x = ax + Math.cos(a) * rr;
      const z = az + Math.sin(a) * rr;
      kit.detail(x - 0.2, gy + 1.55, z - 0.2, x + 0.2, gy + 1.9, z + 0.2, 'plank');
    }
    // a ladder up the east side, through a hatch in the floor
    {
      const u = az + 2;
      kit.set(ax + 6, gy, u, 'air');
      const fx = surf('E', u, 1) + 1;
      kit.detail(fx, 1, u + 0.1, fx + 0.3, gy + 2.4, u + 0.35, 'timber');
      kit.detail(fx, 1, u + 0.65, fx + 0.3, gy + 2.4, u + 0.9, 'timber');
      for (let y = 1.5; y < gy + 2.2; y += 1) kit.detail(fx, y, u + 0.1, fx + 0.3, y + 0.25, u + 0.9, 'timber');
      kit.count('ladder');
    }
    kit.count('gallery');
  }

  // ---- the cap: a stepped slate dome with an overhanging eave course and a finial
  {
    const radii = [5.6, 5.2, 4.6, 3.8, 2.8, 1.7];
    for (let i = 0; i < radii.length; i++) {
      const name = i === 0 ? 'plank_dark' : i === radii.length - 1 ? 'roof_slate_cap' : 'roof_slate';
      kit.cyl(ax, az, 22 + i, 22 + i, radii[i], name);
    }
    kit.detail(ax - 0.15, 28, az - 0.15, ax + 0.15, 30.4, az + 0.15, 'iron');
    kit.detail(ax - 0.35, 30.4, az - 0.35, ax + 0.35, 31.1, az + 0.35, 'iron');
    // a weather vane: arm, arrowhead pointing south, tail fin
    kit.detail(ax - 0.12, 29.5, az - 1.3, ax + 0.12, 29.8, az + 1.3, 'iron');
    kit.detail(ax - 0.12, 29.3, az + 1.3, ax + 0.12, 30.0, az + 1.8, 'iron');
    kit.detail(ax - 0.12, 29.2, az - 1.7, ax + 0.12, 30.4, az - 1.2, 'iron');
    kit.count('weather vane');
  }

  // ---- the axle: a timber beam pointing south, and a hub boss at the end
  const hubZ = az + 9.4;
  const hubY = 24.5;
  kit.detail(ax - 0.5, 24, az + 3.0, ax + 0.5, 25, hubZ + 0.3, 'timber');
  kit.detail(ax - 0.9, hubY - 0.9, hubZ - 0.5, ax + 0.9, hubY + 0.9, hubZ + 0.7, 'iron');
  kit.anchor('hub', ax, hubY, hubZ + 0.1);

  // ---- the tail pole, slanting down from the back of the cap to the gallery on the north side
  {
    const x0 = ax;
    const y0 = 24.0;
    const z0 = az - 4.3;
    const y1 = 10.0;
    const z1 = az - 6.5;
    const n = 40;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = y0 + (y1 - y0) * t;
      const z = z0 + (z1 - z0) * t;
      kit.detail(x0 - 0.2, y - 0.2, z - 0.2, x0 + 0.2, y + 0.2, z + 0.2, 'timber');
    }
    kit.detail(ax - 1.2, 10.9, az - 6.7, ax + 1.2, 11.2, az - 6.3, 'timber');
  }

  // ---- the four sails, only for the picture: the scene draws its own turning ones
  if (at.preview !== false) {
    const arm = sailArm();
    const tilt = (20 * Math.PI) / 180;
    for (let k = 0; k < 4; k++) {
      const th = tilt + (k * Math.PI) / 2;
      const cs = Math.cos(th);
      const sn = Math.sin(th);
      for (const [x0, y0, z0, x1, y1, z1, colour] of arm) {
        const step = 0.35;
        const nx = Math.max(1, Math.ceil((x1 - x0) / step));
        const ny = Math.max(1, Math.ceil((y1 - y0) / step));
        for (let i = 0; i < nx; i++) {
          for (let j = 0; j < ny; j++) {
            const cx0 = x0 + ((x1 - x0) * i) / nx;
            const cx1 = x0 + ((x1 - x0) * (i + 1)) / nx;
            const cy0 = y0 + ((y1 - y0) * j) / ny;
            const cy1 = y0 + ((y1 - y0) * (j + 1)) / ny;
            const xs = [];
            const ys = [];
            for (const [px, py] of [[cx0, cy0], [cx1, cy0], [cx0, cy1], [cx1, cy1]]) {
              xs.push(px * cs - py * sn);
              ys.push(px * sn + py * cs);
            }
            kit.detail(ax + Math.min(...xs), hubY + Math.min(...ys), hubZ + z0, ax + Math.max(...xs), hubY + Math.max(...ys), hubZ + z1, colour);
          }
        }
      }
    }
  }

  kit.anchor('windmillDoor', ax, 0, p0 + 3);
  kit.anchor('windmillTop', ax, 28, az);
}
