/**
 * Windmill Works as data for the blocky host. Values from the founder-approved look sample, look-samples commit 9f34654, the picked look
 * ("A", the brick tower mill): the camera poses and the Mill Floor's frame are blocky/islands/windmill/index.js CAMERA_A, the opening light
 * and the day order are main.js's ISLANDS entry (it opens at dusk and cycles dusk, night, afternoon, golden hour), the seed is the plan's own
 * (SITE.seed), and the words are screen.js windmillScreen (without its clipboard code: the player writes the code).
 * Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";

const DEG = Math.PI / 180;

/** The sample's pose tables. Whole-island poses use span 36 or 54 (metres kept in view beside the code card). */
export const WINDMILL_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole island from the south-west: the Mill Floor in front, the tower clearly the tallest thing behind it, the forge stack and the granary roof on either side.
    hero: { tx: 0, ty: 6.4, tz: -3, distance: 82, azimuth: -40 * DEG, elevation: 9 * DEG, span: 36 },
    // The tower and its six sails, aimed at the hub (12.5 m up) so the whole wheel is in frame.
    landmark: { tx: 0, ty: 9.5, tz: -10, distance: 62, azimuth: 8 * DEG, elevation: 9 * DEG },
    // Low over the forge forecourt and the pond: the stack, the glowing bay, the wheel and the spill off the east rim.
    forge: { tx: 15, ty: 3, tz: 3, distance: 46, azimuth: -34 * DEG, elevation: 16 * DEG },
    under: { tx: 0, ty: -12, tz: 0, distance: 76, azimuth: 40 * DEG, elevation: -14 * DEG },
    cat: { tx: -12, ty: 7.2, tz: -7.9, distance: 8, azimuth: -14 * DEG, elevation: 6 * DEG },
    pond: { tx: 11.8, ty: 0.4, tz: 9, distance: 24, azimuth: -28 * DEG, elevation: 24 * DEG },
    mice: { tx: -4.3, ty: 0.7, tz: -4.1, distance: 5, azimuth: -10 * DEG, elevation: 25 * DEG },
    // New with the game (not in the sample): the Control Post, 11 m east of the Mill Floor and outside the field frame; the two challenges that
    // use it (mill-governor, greenhouse-thermostat) take the camera here. Aimed at the housing's south face, the west gauge and the east tube.
    post: { tx: 11.2, ty: 2.2, tz: 3.5, distance: 20, azimuth: -22 * DEG, elevation: 16 * DEG },
    wide: { tx: 0, ty: 3, tz: -2, distance: 124, azimuth: 14 * DEG, elevation: 30 * DEG, span: 54 },
  }),
  // 'field' is the Mill Floor seen from the south, 50 degrees down. The rectangle is the ground the camera must see: x -7.9 (Bossy with his
  // rotors, hovering at x -6.5) .. 7.4, z -1.8 (the 5 m dial at z 2.45 reads 4.2 m further north, the 3 m job sacks 2.5 m) .. 9.4 (rail).
  field: { cx: -0.25, cy: 0, cz: 3.8, halfW: 8.9, halfD: 6.0, fillW: 0.66 },
  win: { tx: 0, ty: 7, tz: -4, distance: 66, azimuth: 24 * DEG, elevation: 20 * DEG },
  tour: ["hero", "landmark", "field", "forge", "under", "wide", "hero"],
});

/** Dusk, night, the afternoon, golden hour (main.js: cycle ['mill_dusk', 'night', 'mill_wind', 'golden']). */
const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["mill_dusk", "night", "mill_wind", "golden"]);

export const WINDMILL_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 07",
  name: "Windmill Works",
  objective: "Keep the mill turning.",
  hint: "First come, first served: the sack at the front of the lane goes under the stone first.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "mill_dusk" as const, label: "Dusk" },
    { value: "night" as const, label: "Night" },
    { value: "mill_wind" as const, label: "Day" },
    { value: "golden" as const, label: "Golden hour" },
  ]),
});

export const WINDMILL_WORKS_SCENE: IslandScene = Object.freeze({
  id: "windmill-works",
  seed: 20261222,
  sky: Object.freeze({ opening: "mill_dusk" as const, order: SKY_ORDER }),
  camera: WINDMILL_CAMERA,
  screen: WINDMILL_SCREEN,
  // The lesson strip: the lawn south of the apron round the Mill Floor (z 12 m and on), clear of the pond to the east.
  strip: Object.freeze({ x0: -5, z0: 10.3, y: 0 }),
  world: () => import("./blockyWorld"),
});
