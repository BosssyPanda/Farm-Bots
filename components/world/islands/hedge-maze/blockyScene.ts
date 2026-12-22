/**
 * Hedge Maze as data for the blocky host. Values from the founder-approved look sample, look-samples commit 59f111a, option B
 * (the 12 m Topiary Tree and the moonlit night; the founder's pick, ui1-B-hero): the camera poses are blocky/islands/hedge/index.js
 * HEDGE_CAMERA with POSES_B laid over them, the opening light and the day order are main.js's ISLANDS entry for option B (it opens
 * on Moonlit and cycles moonlit, day, dusk, night), and the words are screen.js hedgeScreen('B') without its clipboard code (the
 * player writes the code). Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";

const DEG = Math.PI / 180;

/** The sample's pose tables (option B's landmark pose sits lower, so the moon stands over the Topiary Tree). */
export const HEDGE_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole island from the south-south-west: the Call Rail and the maze in front, the landmark clearly the tallest thing behind them.
    hero: { tx: 1.5, ty: 5, tz: 1, distance: 92, azimuth: -14 * DEG, elevation: 31 * DEG, span: 43 },
    // Option B's landmark pose: lower, so the moon (preset silver, discAz -158, discEl 11) stands over the Topiary Tree.
    landmark: { tx: 0, ty: 7, tz: -12, distance: 56, azimuth: 24 * DEG, elevation: 6 * DEG },
    // Low across the front terrace: the arch, the Call Rail, the maze wall behind.
    terrace: { tx: 1, ty: 1.5, tz: 13, distance: 40, azimuth: -34 * DEG, elevation: 14 * DEG },
    // The glasshouse, fountain and Topiary Tree side.
    garden: { tx: 15, ty: 1.5, tz: -3, distance: 44, azimuth: 30 * DEG, elevation: 18 * DEG },
    under: { tx: 0, ty: -12, tz: 0, distance: 74, azimuth: 40 * DEG, elevation: -14 * DEG },
    wide: { tx: 0, ty: 2, tz: 2, distance: 122, azimuth: 12 * DEG, elevation: 30 * DEG, span: 58 },
  }),
  // 'field' = the maze and the Call Rail seen from the south 50 degrees down. The rectangle is the ground the camera must see:
  // x -7.5..9.5 (the maze and the rail), z -2..16.5; Bossy (3.1 m with his rotors) hovers at the arch, x -6, so the west edge reaches -8.
  field: { cx: 0.7, cy: 0, cz: 7.6, halfW: 9.4, halfD: 10.4, fillW: 0.84 },
  // Close enough that the gold wave, the fireworks from the tree and the lit nodes would read.
  win: { tx: 0, ty: 5, tz: -2, distance: 66, azimuth: 8 * DEG, elevation: 20 * DEG },
  tour: ["hero", "landmark", "field", "terrace", "garden", "under", "wide", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["silver", "day", "verdant", "night"]);

export const HEDGE_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 08",
  name: "Hedge Maze",
  objective: "Find the way out. Then find it faster.",
  hint: "Find the way out. Then find it faster.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "silver" as const, label: "Moonlit" },
    { value: "day" as const, label: "Day" },
    { value: "verdant" as const, label: "Dusk" },
    { value: "night" as const, label: "Night" },
  ]),
});

export const HEDGE_MAZE_SCENE: IslandScene = Object.freeze({
  id: "hedge-maze",
  seed: 0,
  sky: Object.freeze({ opening: "silver" as const, order: SKY_ORDER }),
  camera: HEDGE_CAMERA,
  screen: HEDGE_SCREEN,
  // The lesson strip: the south lawn in front of the Call Rail (rail z 15 .. 17 m), between the two flower beds (x -6 .. 5.8 m): 10 tiles across.
  strip: Object.freeze({ x0: -5, z0: 18.5, y: 0 }),
  world: () => import("./blockyWorld"),
});
