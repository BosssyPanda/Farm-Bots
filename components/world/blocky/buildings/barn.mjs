// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, blocky/buildings/barn.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The barn and its silo. One block is half a metre; y is up; the camera looks from the south (+z).
// Footprint 18 (x) by 14 (z) centred on `at`; the big doors face south. The silo stands beside the east wall.

// Roof profile, one entry per course from y = 8 up: the half width of the course in blocks.
// Steep lower slope (inward 1 per 2 courses), shallow upper slope (inward 2 per course), flat 4-wide ridge.
const ROOF_HALF = [10, 10, 9, 9, 8, 6, 4, 2];
const ROOF_Y0 = 8;

// A framed window on an east or west wall. xPlane is the outside face, dir +1 east / -1 west.
function frameEW(kit, xPlane, dir, zA, yA, w, h) {
  const xb = xPlane + dir * 0.3;
  const xs = xPlane + dir * 0.45;
  kit.detail(xPlane, yA + h, zA - 0.3, xb, yA + h + 0.3, zA + w + 0.3, 'cream');
  kit.detail(xPlane, yA - 0.3, zA - 0.4, xs, yA, zA + w + 0.4, 'cream');
  kit.detail(xPlane, yA, zA - 0.3, xb, yA + h, zA, 'cream');
  kit.detail(xPlane, yA, zA + w, xb, yA + h, zA + w + 0.3, 'cream');
  const face = xPlane - dir;
  kit.detail(face, yA, zA + w / 2 - 0.125, face + dir * 0.25, yA + h, zA + w / 2 + 0.125, 'cream');
  kit.detail(face, yA + h / 2 - 0.125, zA, face + dir * 0.25, yA + h / 2 + 0.125, zA + w, 'cream');
}

// The same on a north wall (zPlane is the outside face, dir -1).
function frameNS(kit, zPlane, dir, xA, yA, w, h) {
  const zb = zPlane + dir * 0.3;
  const zs = zPlane + dir * 0.45;
  kit.detail(xA - 0.3, yA + h, zPlane, xA + w + 0.3, yA + h + 0.3, zb, 'cream');
  kit.detail(xA - 0.4, yA - 0.3, zPlane, xA + w + 0.4, yA, zs, 'cream');
  kit.detail(xA - 0.3, yA, zPlane, xA, yA + h, zb, 'cream');
  kit.detail(xA + w, yA, zPlane, xA + w + 0.3, yA + h, zb, 'cream');
  const face = zPlane - dir;
  kit.detail(xA + w / 2 - 0.125, yA, face, xA + w / 2 + 0.125, yA + h, face + dir * 0.25, 'cream');
  kit.detail(xA, yA + h / 2 - 0.125, face, xA + w, yA + h / 2 + 0.125, face + dir * 0.25, 'cream');
}

export function build(kit, at) {
  const cx = at.x;
  const cz = at.z;
  const x0 = cx - 9;
  const x1 = cx + 8;
  const z0 = cz - 7;
  const z1 = cz + 6;

  // ---- foundation: a cobble plinth one block proud of the walls all round
  kit.fill(x0 - 1, 0, z0 - 1, x1 + 1, 0, z1 + 1, 'cobble');

  // ---- walls, eave band, corner posts
  kit.walls(x0, 1, z0, x1, 6, z1, 'barn_red');
  kit.walls(x0, 7, z0, x1, 7, z1, 'cream');
  for (const px of [x0, x1]) for (const pz of [z0, z1]) kit.fill(px, 1, pz, px, 7, pz, 'cream');

  // ---- side windows: three 2x2 on each long wall, recessed one block, framed in cream
  for (const zA of [cz - 5, cz - 1, cz + 3]) {
    kit.clear(x1, 3, zA, x1, 4, zA + 1);
    kit.fill(x1 - 1, 3, zA, x1 - 1, 4, zA + 1, 'window');
    frameEW(kit, x1 + 1, 1, zA, 3, 2, 2);
    kit.clear(x0, 3, zA, x0, 4, zA + 1);
    kit.fill(x0 + 1, 3, zA, x0 + 1, 4, zA + 1, 'window');
    frameEW(kit, x0, -1, zA, 3, 2, 2);
  }

  // ---- gambrel roof, overhanging one block all round; the gable ends stay red board
  ROOF_HALF.forEach((h, i) => {
    const y = ROOF_Y0 + i;
    const h2 = i < ROOF_HALF.length - 1 ? ROOF_HALF[i + 1] : 0;
    const rim = Math.max(1, h - h2);
    const slate = i === ROOF_HALF.length - 1 ? 'roof_slate_cap' : 'roof_slate';
    for (let z = z0 - 1; z <= z1 + 1; z++) {
      const overhang = z < z0 || z > z1;
      const gable = z === z0 || z === z1;
      for (let x = cx - h; x <= cx + h - 1; x++) {
        const dx = x < cx ? x - (cx - h) : cx + h - 1 - x;
        const edge = dx < rim;
        if (overhang) {
          if (edge) kit.set(x, y, z, slate);
        } else if (gable && i < ROOF_HALF.length - 1) kit.set(x, y, z, 'barn_red');
        else kit.set(x, y, z, slate);
      }
    }
  });

  // ---- south gable: double door in the wall plane, proud cream posts, slim cream X braces on each leaf
  for (const px of [cx - 4, cx + 3]) kit.fill(px, 1, z1 + 1, px, 6, z1 + 1, 'cream');
  for (const xl of [cx - 3, cx]) {
    kit.detail(xl, 1, z1 + 1, xl + 3, 1.25, z1 + 1.25, 'cream');
    kit.detail(xl, 5.75, z1 + 1, xl + 3, 6, z1 + 1.25, 'cream');
    for (let j = 0; j < 10; j++) {
      const y = 1.25 + 0.45 * j;
      const dx = 0.25 * j + 0.1;
      kit.detail(xl + dx, y, z1 + 1, xl + dx + 0.5, y + 0.5, z1 + 1.25, 'cream');
      kit.detail(xl + 2.5 - dx, y, z1 + 1, xl + 3 - dx, y + 0.5, z1 + 1.25, 'cream');
    }
  }
  kit.detail(cx - 0.6, 3.2, z1 + 1, cx - 0.35, 4.2, z1 + 1.35, 'iron');
  kit.detail(cx + 0.35, 3.2, z1 + 1, cx + 0.6, 4.2, z1 + 1.35, 'iron');
  kit.detail(cx - 4, 0, z1 + 2, cx + 4, 0.5, z1 + 3, 'cobble');

  // ---- hay loft: dark opening with hay, cream jambs and lintel, a proud hood
  kit.clear(cx - 2, 9, z1, cx + 1, 11, z1);
  kit.fill(cx - 2, 9, z1 - 1, cx + 1, 11, z1 - 1, 'ink');
  kit.fill(cx - 3, 9, z1, cx - 3, 11, z1, 'cream');
  kit.fill(cx + 2, 9, z1, cx + 2, 11, z1, 'cream');
  kit.fill(cx - 3, 12, z1, cx + 2, 12, z1, 'cream');
  kit.detail(cx - 2.25, 8.75, z1 + 1, cx + 2.25, 9, z1 + 1.4, 'cream');
  kit.detail(cx - 0.2, 12.5, z1 + 1, cx + 0.2, 13, z1 + 1.5, 'timber');
  kit.detail(cx - 0.2, 12.75, z1 + 1.5, cx + 0.2, 13, z1 + 2, 'timber');
  kit.fill(cx - 2, 9, z1, cx + 1, 9, z1, 'hay');
  kit.fill(cx - 2, 10, z1, cx - 1, 10, z1, 'hay');
  kit.fill(cx, 10, z1 - 1, cx + 1, 10, z1 - 1, 'hay');
  kit.set(cx - 2, 11, z1 - 1, 'hay');
  kit.light(cx, 11, z1, 10);
  // hoist beam, pulley, rope and a hanging bale
  kit.detail(cx - 0.25, 13, z1 + 0.5, cx + 0.25, 13.5, z1 + 3.5, 'timber');
  kit.detail(cx - 0.25, 12.6, z1 + 3.0, cx + 0.25, 13, z1 + 3.5, 'iron');
  kit.detail(cx - 0.1, 11, z1 + 3.05, cx + 0.1, 12.6, z1 + 3.25, 'rope');
  kit.detail(cx - 0.55, 10.1, z1 + 2.7, cx + 0.55, 11, z1 + 3.6, 'hay');
  kit.detail(cx - 0.5, 10.9, z1 + 2.95, cx + 0.5, 11.1, z1 + 3.35, 'rope');

  // ---- north gable: a small loft window
  kit.clear(cx - 1, 9, z0, cx, 10, z0);
  kit.fill(cx - 1, 9, z0 + 1, cx, 10, z0 + 1, 'window');
  frameNS(kit, z0, -1, cx - 1, 9, 2, 2);
  // back door with a cream frame and one stone step
  kit.fill(cx - 1, 1, z0, cx, 4, z0, 'door');
  kit.detail(cx - 1.25, 1, z0 - 0.25, cx - 1, 4.3, z0, 'cream');
  kit.detail(cx + 1, 1, z0 - 0.25, cx + 1.25, 4.3, z0, 'cream');
  kit.detail(cx - 1.25, 4, z0 - 0.3, cx + 1.25, 4.3, z0, 'cream');
  kit.detail(cx - 1.25, 0, z0 - 1.5, cx + 1.25, 0.5, z0 - 1, 'cobble');

  // ---- door lanterns on iron arms
  for (const lx of [cx - 4.5, cx + 4.5]) {
    kit.detail(lx - 0.125, 5.15, z1 + 1, lx + 0.125, 5.4, z1 + 1.6, 'iron');
    kit.lantern(lx, 4.6, z1 + 1.5);
  }

  // ---- yard touches: hay bales, a cat door, a pitchfork
  kit.fill(cx - 8, 0, z1 + 2, cx - 6, 0, z1 + 3, 'hay');
  kit.fill(cx - 8, 1, z1 + 2, cx - 7, 1, z1 + 3, 'hay');
  kit.count('hay bales', 10);
  kit.set(cx + 5, 1, z1, 'ink');
  kit.detail(cx + 4.75, 1, z1 + 1, cx + 5, 2, z1 + 1.25, 'cream');
  kit.detail(cx + 6, 1, z1 + 1, cx + 6.25, 2, z1 + 1.25, 'cream');
  kit.detail(cx + 4.75, 2, z1 + 1, cx + 6.25, 2.25, z1 + 1.25, 'cream');
  kit.count('cat door');
  kit.detail(cx + 5.1, 1, z1 + 1.3, cx + 5.9, 1.5, z1 + 1.85, 'fur');
  kit.detail(cx + 5.15, 1.5, z1 + 1.35, cx + 5.65, 2, z1 + 1.8, 'fur');
  kit.detail(cx + 5.9, 1, z1 + 1.5, cx + 6.15, 1.25, z1 + 1.75, 'fur');
  kit.detail(cx + 6.15, 1, z1 + 1.5, cx + 6.4, 1.9, z1 + 1.75, 'fur');
  kit.count('cat');
  kit.detail(cx + 7.375, 1, z1 + 1, cx + 7.625, 4.75, z1 + 1.25, 'timber');
  kit.detail(cx + 7, 4.75, z1 + 1, cx + 8, 5, z1 + 1.25, 'iron');
  for (const tx of [7, 7.375, 7.75]) kit.detail(cx + tx, 5, z1 + 1, cx + tx + 0.25, 5.7, z1 + 1.25, 'iron');
  kit.count('pitchfork');

  // ---- cupola on the ridge: 4x4 so it sits square on the 4-wide ridge
  const cu0x = cx - 2;
  const cu1x = cx + 1;
  const cu0z = cz - 2;
  const cu1z = cz + 1;
  kit.walls(cu0x, 16, cu0z, cu1x, 16, cu1z, 'cream');
  kit.walls(cu0x, 17, cu0z, cu1x, 18, cu1z, 'iron');
  for (const px of [cu0x, cu1x]) for (const pz of [cu0z, cu1z]) kit.fill(px, 17, pz, px, 18, pz, 'cream');
  for (const yy of [17.15, 17.9, 18.65]) {
    kit.detail(cu1x + 1, yy, cu0z + 1, cu1x + 1.25, yy + 0.25, cu1z, 'cream');
    kit.detail(cu0x - 0.25, yy, cu0z + 1, cu0x, yy + 0.25, cu1z, 'cream');
    kit.detail(cu0x + 1, yy, cu1z + 1, cu1x, yy + 0.25, cu1z + 1.25, 'cream');
    kit.detail(cu0x + 1, yy, cu0z - 0.25, cu1x, yy + 0.25, cu0z, 'cream');
  }
  kit.fill(cu0x - 1, 19, cu0z - 1, cu1x + 1, 19, cu1z + 1, 'roof_slate');
  kit.fill(cu0x, 20, cu0z, cu1x, 20, cu1z, 'roof_slate');
  kit.fill(cx - 1, 21, cz - 1, cx, 21, cz, 'roof_slate_cap');
  kit.count('cupola');
  // weather vane: pole, cross arms, a golden arrow
  kit.detail(cx - 0.15, 22, cz - 0.15, cx + 0.15, 25.4, cz + 0.15, 'iron');
  kit.detail(cx - 0.125, 23.2, cz - 0.8, cx + 0.125, 23.45, cz + 0.8, 'iron');
  kit.detail(cx - 0.8, 23.2, cz - 0.125, cx + 0.8, 23.45, cz + 0.125, 'iron');
  kit.detail(cx - 1.1, 24.3, cz - 0.125, cx + 1.1, 24.55, cz + 0.125, 'hat');
  kit.detail(cx + 1.1, 24.1, cz - 0.25, cx + 1.45, 24.75, cz + 0.25, 'hat');
  kit.detail(cx - 1.35, 24.0, cz - 0.1, cx - 1.1, 24.85, cz + 0.1, 'hat');
  kit.detail(cx - 0.25, 25.4, cz - 0.25, cx + 0.25, 25.8, cz + 0.25, 'iron');
  kit.count('weather vane');

  kit.count('barn');
  silo(kit, cx + 13.5, cz - 2.5);

  kit.anchor('barnDoor', cx, 0, z1 + 3);
  kit.anchor('barnRoof', cx, 16, cz + 4);
}

// The silo. (x, z) is the ground centre; both should end in .5 so the tower is seven blocks across.
export function silo(kit, x, z) {
  const bx = Math.floor(x);
  const bz = Math.floor(z);
  kit.cyl(x, z, 0, 0, 3.9, 'cobble');
  kit.cyl(x, z, 1, 18, 3.5, 'metal');
  kit.cyl(x, z, 19, 19, 3.9, 'silo_red');
  kit.cyl(x, z, 20, 20, 3.2, 'silo_red');
  kit.cyl(x, z, 21, 21, 2.3, 'silo_red');
  kit.cyl(x, z, 22, 22, 1.5, 'silo_red');
  kit.set(bx, 23, bz, 'iron');
  kit.detail(x - 0.15, 24, z - 0.15, x + 0.15, 25.2, z + 0.15, 'iron');
  kit.detail(x - 0.25, 25.2, z - 0.25, x + 0.25, 25.7, z + 0.25, 'iron');

  // small door at the foot of the south face
  kit.fill(bx - 1, 1, bz + 3, bx, 3, bz + 3, 'door');
  kit.detail(bx - 1.25, 4, bz + 4, bx + 1.25, 4.25, bz + 4.25, 'cream');
  kit.detail(bx - 1.25, 1, bz + 4, bx - 1, 4, bz + 4.25, 'cream');
  kit.detail(bx + 1, 1, bz + 4, bx + 1.25, 4, bz + 4.25, 'cream');

  // ladder up the south-east side, in the column two east of centre
  const lx = bx + 2;
  let sz = bz + 6;
  while (sz > bz - 6 && !kit.get(lx, 10, sz)) sz--;
  const face = sz + 1;
  for (let seg = 1; seg < 19; seg++) {
    kit.detail(lx + 0.05, seg, face, lx + 0.3, seg + 1, face + 0.3, 'timber');
    kit.detail(lx + 0.7, seg, face, lx + 0.95, seg + 1, face + 0.3, 'timber');
  }
  for (let yy = 1.5; yy < 19; yy += 2) kit.detail(lx + 0.3, yy, face + 0.02, lx + 0.7, yy + 0.3, face + 0.27, 'timber');

  kit.count('silo');
  kit.anchor('silo', x, 0, z);
}
