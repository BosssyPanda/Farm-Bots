// The ground a lesson step's tile box needs clear: the widest box a lesson uses (12 tiles), 1 tile round it, and the 3.5 m
// south of it between the box and the camera (the number pegs and anything tall that would stand in front of them).
// `place` is the strip's north-west corner in metres ({ x0, z0 }, as the island's blockyScene gives it); the test takes block
// coordinates (0.5 m), which is what the island plans place their props in.
const BOX_COLS = 12;
const MARGIN_M = 1;
const SOUTH_M = 3.5;

export function stripZoneTest(place) {
  const x0 = place.x0 - MARGIN_M;
  const x1 = place.x0 + BOX_COLS + MARGIN_M;
  const z0 = place.z0 - MARGIN_M;
  const z1 = place.z0 + 1 + SOUTH_M;
  return (xBlock, zBlock) => {
    const x = xBlock / 2;
    const z = zBlock / 2;
    return x >= x0 && x <= x1 && z >= z0 && z <= z1;
  };
}
