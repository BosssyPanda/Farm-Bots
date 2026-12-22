// D1: the lantern light of a movable model's boxes, baked in the island worker (where the voxel world is) and sent to the page as data.
// Same lookup as modelKit.mjs createModel did on the page in the sample: the box's centre at rest, in blocks.
//   bakeModelLight({ model, world, origin }) -> { partName: [[warm, cool] | null, ...] }  (null for an emissive box)
export function bakeModelLight({ model, world, origin }) {
  const out = {};
  for (const [name, part] of Object.entries(model.parts)) {
    out[name] = part.boxes.map(([x0, y0, z0, x1, y1, z1, , emissive]) => {
      if (emissive) return null;
      const wx = (origin[0] + part.pivot[0] + (x0 + x1) / 2) * 2;
      const wy = (origin[1] + part.pivot[1] + (y0 + y1) / 2) * 2;
      const wz = (origin[2] + part.pivot[2] + (z0 + z1) / 2) * 2;
      return world.lightAt(wx, wy, wz);
    });
  }
  return out;
}
