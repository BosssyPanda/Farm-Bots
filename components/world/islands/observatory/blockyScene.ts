/**
 * The Observatory as data for the blocky host. Values from the founder-approved look sample (look-samples commit 17ecbbc, option A, the
 * Great Dome at night with the aurora): the camera poses are blocky/islands/observatory/index.js OBSERVATORY_CAMERA, the opening light and
 * the day order are main.js's ISLANDS entry (it opens at night and cycles night, dawn, day, dusk), and the words are screen.js
 * OBSERVATORY_SCREEN (without its clipboard code: the player writes the code). The brief is islands/observatory-brief.md.
 * Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";

const DEG = Math.PI / 180;

/** The sample's pose tables. Whole-island poses use span 33 to 52 (metres kept in view beside the code card). */
export const OBSERVATORY_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // A low three-quarter view from the south: the dome clearly the tallest thing, the board and the field in front of it, the sky and the aurora above.
    hero: { tx: -2.5, ty: 9, tz: -3, distance: 77, azimuth: 12 * DEG, elevation: 5 * DEG, span: 33 },
    // The landmark close: the dome and the board, the sky above.
    landmark: { tx: -2, ty: 7.5, tz: -10, distance: 50, azimuth: 24 * DEG, elevation: 12 * DEG },
    // The whole island from above and further away.
    wide: { tx: 0, ty: 2, tz: 0, distance: 120, azimuth: 14 * DEG, elevation: 30 * DEG, span: 52 },
    // From below: the lens-glints, the crystals and the starfall.
    under: { tx: 4, ty: -11, tz: 3, distance: 76, azimuth: 38 * DEG, elevation: -14 * DEG },
    // The pool and the starfall off the rim.
    pool: { tx: 16, ty: 1, tz: 8, distance: 36, azimuth: -28 * DEG, elevation: 16 * DEG },
  }),
  // 'field' is the stage seen from the south 50 degrees down: the Data Board's top, the Forecast Field and the Gene Rack's jars.
  field: { cx: 0, cy: 0, cz: 1.4, halfW: 7.4, halfD: 9.7, fillW: 0.84 },
  win: { tx: -2, ty: 5, tz: -4, distance: 66, azimuth: 8 * DEG, elevation: 18 * DEG },
  tour: ["hero", "landmark", "field", "pool", "under", "wide", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["obsNight", "obsDawn", "day", "dusk"]);

export const OBSERVATORY_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 09",
  name: "Observatory",
  objective: "Predict the harvest before it happens.",
  hint: "Cleaning data, regression, k-nearest neighbours, decision trees.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "obsNight" as const, label: "Night" },
    { value: "day" as const, label: "Day" },
    { value: "dusk" as const, label: "Dusk" },
    { value: "obsDawn" as const, label: "Dawn" },
  ]),
});

export const OBSERVATORY_SCENE: IslandScene = Object.freeze({
  id: "observatory",
  seed: 0,
  sky: Object.freeze({ opening: "obsNight" as const, order: SKY_ORDER }),
  camera: OBSERVATORY_CAMERA,
  screen: OBSERVATORY_SCREEN,
  // The lesson strip: exactly the Forecast Field's tiles (12 x 8 tiles, x -6 .. 6, z 1 .. 9 m); the 6 x 10 step (A4.3.1) runs 2 m past its south fence.
  strip: Object.freeze({ x0: -6, z0: 1, y: 0 }),
  world: () => import("./blockyWorld"),
});
