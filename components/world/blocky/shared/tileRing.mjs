// New file (look options for the beginner fixes, development only until one is picked). A ring of low plain-colour
// blocks around one 1 m tile, used by the "asked tile" and "missed tile" options. Units are metres.

/**
 * The ring's blocks: 5 along each of the top and bottom sides and 3 between them down each of the other two, with a
 * hair of ground showing between blocks so it reads as a row of low blocks, not a bar.
 */
export function addTileRing(builder, { x, z, y = 0, size = 0.94, thick = 0.09, height = 0.07, color }) {
  const half = size / 2;
  const gap = 0.02;
  const across = (size - gap * 4) / 5;
  const down = (size - thick * 2 - gap * 4) / 3;
  const put = (x0, z0, x1, z1) => builder.box(x + x0, y, z + z0, x + x1, y + height, z + z1, color);
  for (let i = 0; i < 5; i += 1) {
    const x0 = -half + i * (across + gap);
    put(x0, -half, x0 + across, -half + thick);
    put(x0, half - thick, x0 + across, half);
  }
  for (let i = 0; i < 3; i += 1) {
    const z0 = -half + thick + gap + i * (down + gap);
    put(-half, z0, -half + thick, z0 + down);
    put(half - thick, z0, half, z0 + down);
  }
}
