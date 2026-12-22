// The Mill Floor's movable parts, as data (new file, not in the look sample). Blocks (0.5 m), the deck centred on (0, 0, 10); +z is south.
// STAGE_LIGHT_SPOTS: where the worker samples the baked lantern light for each zone's movable parts (one value per zone, so every instance
// of a part shares one geometry and the batcher can draw them in one call).
export const STAGE_LIGHT_SPOTS = {
  tape: [[-12, 1, 3], [-6, 1, 3], [0, 1, 3], [6, 1, 3], [12, 1, 3]],
  lane: [[-12, 1, 7], [-8, 1, 7], [-4, 1, 7], [0, 1, 7]],
  cipher: [[-9, 1, 12], [-9, 1, 16], [-12, 1, 14], [-6, 1, 14]],
  hatch: [[-3, 1, 13], [0, 1, 13], [-3, 1, 16], [0, 1, 16]],
  post: [[20, 3, 10], [22, 3, 10], [24, 3, 10]],
};
