/**
 * Archive Tower as data for the blocky host. Values from the founder-approved look sample, look-samples commit 8a8aeba, option B (the tower of
 * stacked books; the founder's pick, light-day-B-hero): the camera poses are blocky/islands/archive/index.js ARCHIVE_CAMERA with CAMERA_B's two
 * lower poses laid over them, the seed is the plan's own (the build takes none: its seed is fixed in plan.js), and the words are screen.js
 * archiveScreen('B') without its clipboard code (the player writes the code) and with the sample's opening light changed: the founder picked
 * the picture in clear daylight, so the island opens on Day (the sample's Gilt morning is the Golden hour button; its dusk and night are kept).
 * Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";

const DEG = Math.PI / 180;

/** The sample's pose tables (option B keeps the camera low: the horizon band and the blue sit behind the tower of books). */
export const ARCHIVE_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole island from the south-south-west, low: the tower of books the tallest thing, the Ledger Floor in front of it.
    hero: { tx: 0, ty: 8.5, tz: -1, distance: 93, azimuth: -20 * DEG, elevation: 7 * DEG, span: 34 },
    landmark: { tx: 0, ty: 8.5, tz: -12, distance: 46, azimuth: -14 * DEG, elevation: 10 * DEG },
    wide: { tx: 0, ty: 5, tz: 0, distance: 130, azimuth: 16 * DEG, elevation: 20 * DEG, span: 54 },
    under: { tx: 0, ty: -12, tz: 0, distance: 78, azimuth: 36 * DEG, elevation: -14 * DEG },
  }),
  // The Ledger Floor from the south 50 degrees down: x -7.4 (Bossy's rotors) .. 7.4 (the east rail), z -1 (the Result Wall) .. 10.2.
  field: { cx: 0, cy: 0, cz: 4.6, halfW: 7.6, halfD: 5.6, fillW: 0.82 },
  // The tower behind the stage, close enough that the fireworks from its roof, the drawers and the seal on the wall would read.
  win: { tx: 0, ty: 8, tz: -6, distance: 56, azimuth: 20 * DEG, elevation: 18 * DEG },
  tour: ["hero", "landmark", "field", "wide", "under", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["day", "dusk", "night", "golden"]);

export const ARCHIVE_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 05",
  name: "Archive Tower",
  objective: "Every harvest gets recorded.",
  hint: "Every harvest gets recorded.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "day" as const, label: "Day" },
    { value: "dusk" as const, label: "Dusk" },
    { value: "night" as const, label: "Night" },
    { value: "golden" as const, label: "Golden hour" },
  ]),
});

export const ARCHIVE_TOWER_SCENE: IslandScene = Object.freeze({
  id: "archive-tower",
  seed: 0,
  sky: Object.freeze({ opening: "day" as const, order: SKY_ORDER }),
  camera: ARCHIVE_CAMERA,
  screen: ARCHIVE_SCREEN,
  // The lesson strip: the lawn south of the stool and the mailbox (z 16 m); both stand north of it.
  strip: Object.freeze({ x0: -3, z0: 16, y: 0 }),
  world: () => import("./blockyWorld"),
});
