// Ported as written from the founder-approved look sample (look-samples commit 17ecbbc, blocky/islands/observatory/buildings/planetarium.js). Changes: D0. To re-sync: copy the file again and re-apply the named changes.
// The Planetarium (Observatory, island 09): a squat white dome 7 m across and 4 m tall on a stone plinth, a violet-lit hall inside, an
// arched entrance on the SOUTH side (the camera side) and a ring of starlight cubes that turns inside it (one turn per 20 s).
// FOOTPRINT 14 x 14 blocks, HEIGHT 8 blocks (plinth 1 + dome 7, the skylight is flush with the top). at = the block the footprint is
// centred on: cells at.x - 7 .. at.x + 6, at.z - 7 .. at.z + 6. The dome's centre is the corner point (at.x, at.z).
// ANCHORS (ABSOLUTE blocks; relative to at in brackets):
//   planetarium_door [ 0, 0, 7 ]      in front of the arch
//   planetarium_ring [ 0, 3, 0 ]      pivot of the star ring, 1.5 m above the floor top (floor top y = 1)
//   planetarium_top  [ 0, 8, 0 ]      the skylight, an owl or a firework could start here
// MOVABLE PART  STAR_RING_MODEL (metres, origin = the dome centre on the floor, y up, +z front): part 'ring', pivot [0, 1.0, 0]
//   (turn about y; 12 starlight cubes on a ring of radius 1.45 m, a hub, three spokes). build() draws it at rest unless opts.parts === false.

export const STAR_RING_MODEL = (() => {
  const boxes = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1.45;
    const cx = Math.round(Math.cos(a) * r * 20) / 20;
    const cz = Math.round(Math.sin(a) * r * 20) / 20;
    const s = i % 3 === 0 ? 0.2 : 0.15;
    boxes.push([cx - s, -s, cz - s, cx + s, s, cz + s, 'starlight', 1]);
  }
  boxes.push([-0.15, -0.15, -0.15, 0.15, 0.15, 0.15, 'violet_glow', 1]);
  for (const a of [0, 2.094, 4.189]) {
    const dx = Math.round(Math.cos(a) * 20) / 20;
    const dz = Math.round(Math.sin(a) * 20) / 20;
    for (let k = 1; k <= 5; k++) boxes.push([dx * k * 0.25 - 0.05, -0.05, dz * k * 0.25 - 0.05, dx * k * 0.25 + 0.05, 0.05, dz * k * 0.25 + 0.05, 'violet_glow', 1]);
  }
  return { height: 2.0, parts: { ring: { pivot: [0, 1.0, 0], boxes } } };
})();

export function build(kit, at, opts = {}) {
  const cx = at.x;
  const cz = at.z;
  const R = 7;
  // plinth and the glowing floor
  kit.cyl(cx, cz, 0, 0, R, 'stone');
  kit.cyl(cx, cz, 0, 0, 5.6, 'violet_glow');
  kit.cyl(cx, cz, 0, 0, 3.4, 'indigo');
  // the dome shell, 7 courses; the top course is solid and carries the skylight
  for (let j = 0; j < 7; j++) {
    const y = 1 + j;
    const r = Math.sqrt(R * R - (j + 0.5) ** 2);
    if (r <= 3) kit.cyl(cx, cz, y, y, r + 0.3, j === 6 ? 'dome_white' : 'dome_white');
    else kit.cyl(cx, cz, y, y, r + 0.3, 'dome_white', { hollow: true });
  }
  // a base ring in indigo and a pale band at the third course
  kit.cyl(cx, cz, 1, 1, Math.sqrt(R * R - 0.25) + 0.3, 'indigo', { hollow: true });
  // skylight: 2 x 2 of starlight flush with the top
  kit.fill(cx - 1, 7, cz - 1, cx, 7, cz, 'starlight');
  kit.detail(cx - 1.2, 8.0, cz - 1.2, cx + 1.2, 8.0, cz + 1.2, 'starlight', { emissive: 1 });
  // six portholes in violet, none on the south side
  for (const deg of [-150, -105, -60, -15, 20, 140, 190]) {
    const a = (deg * Math.PI) / 180;
    const r = Math.sqrt(R * R - 3.5 ** 2) + 0.3;
    const px = Math.round(cx + Math.cos(a) * (r - 0.4) - 0.5);
    const pz = Math.round(cz + Math.sin(a) * (r - 0.4) - 0.5);
    if (pz > cz + 3) continue;
    kit.set(px, 3, pz, 'violet_glow');
    kit.set(px, 4, pz, 'violet_glow');
  }
  // entrance: clear a 4 wide arch on the south side (x cx-2..cx+1), 4 courses high with the top corners rounded
  kit.clear(cx - 2, 1, cz + 3, cx + 1, 4, cz + 8);
  kit.set(cx - 2, 4, cz + 4, 'dome_white');
  kit.set(cx + 1, 4, cz + 4, 'dome_white');
  kit.set(cx - 2, 4, cz + 5, 'dome_white');
  kit.set(cx + 1, 4, cz + 5, 'dome_white');
  // the far wall of the hall behind the arch is the shell itself; paint the arch reveal in indigo and make a stone threshold
  kit.fill(cx - 2, 0, cz + 5, cx + 1, 0, cz + 6, 'cobble');
  kit.detail(cx - 2.25, 1, cz + 6.5, cx - 2.0, 4.2, cz + 7.2, 'indigo');
  kit.detail(cx + 2.0, 1, cz + 6.5, cx + 2.25, 4.2, cz + 7.2, 'indigo');
  kit.detail(cx - 2.25, 4.0, cz + 6.2, cx + 2.25, 4.45, cz + 7.2, 'indigo');
  // wall lanterns beside the arch
  kit.lantern(cx - 3.6, 2.8, cz + 6.0);
  kit.lantern(cx + 3.6, 2.8, cz + 6.0);
  // cool-violet glow inside the hall (cool channel: the nearest light colour the kit has)
  kit.world.addLight(cx, 2, cz, 11, 'cool');
  kit.anchor('planetarium_door', cx, 0, cz + 7);
  kit.anchor('planetarium_ring', cx, 3, cz);
  kit.anchor('planetarium_top', cx, 8, cz);
  kit.count('planetarium');
  if (opts.parts !== false) drawModel(kit, cx, 1, cz, STAR_RING_MODEL); // at rest
}

// Draws a model's parts as free boxes in blocks (model units: metres, origin on the floor top at block (x, y, z)).
function drawModel(kit, ox, oy, oz, model) {
  for (const part of Object.values(model.parts)) {
    for (const b of part.boxes) {
      const [x0, y0, z0, x1, y1, z1, colour, emissive] = b;
      const p = part.pivot;
      kit.detail(ox + (p[0] + x0) * 2, oy + (p[1] + y0) * 2, oz + (p[2] + z0) * 2, ox + (p[0] + x1) * 2, oy + (p[1] + y1) * 2, oz + (p[2] + z1) * 2, colour, { emissive: emissive ? 1 : 0 });
    }
  }
}
