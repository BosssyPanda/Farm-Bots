/**
 * Harbor Warehouse as data for the blocky host. Values from the founder-approved look sample, look-samples commit 587a904:
 * the camera poses and the Loading Dock's frame are blocky/islands/harbor/index.js HARBOR_CAMERA, the opening light and the
 * day order are main.js's ISLANDS entry (it opens at blue hour and cycles blue, night, day, dusk), the seed is the plan's own
 * (the build takes none: its seed is fixed in plan.js), and the words are screen.js HARBOR_SCREEN (without its clipboard code:
 * the player writes the code). The kicker reads "Island 04" as the task for this port says; the sample says "Island 03".
 * Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";

const DEG = Math.PI / 180;

/** The sample's pose tables. Whole-island poses use span 48 or 52 (metres kept in view beside the code card). */
export const HARBOR_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole island from the south-west: the quay and its lamp row in front, the basin on the right, the 13 m crane the tallest thing.
    hero: { tx: 0, ty: 3.5, tz: 0, distance: 104, azimuth: -22 * DEG, elevation: 22 * DEG, span: 48 },
    // The tower and its jib, aimed at the middle of the 13 m: foot and lamp both in frame, jib broadside toward the stage.
    crane: { tx: -8, ty: 6.8, tz: -3, distance: 50, azimuth: -40 * DEG, elevation: 14 * DEG },
    // Low along the south pier looking east: the six lamp posts in a row and the quay wall, the basin at the end.
    quay: { tx: 4, ty: 2, tz: 12, distance: 38, azimuth: -68 * DEG, elevation: 7 * DEG },
    // The basin: three idle boats, the seals, the link to the dock channel, the warehouse behind.
    basin: { tx: 16, ty: 1, tz: 0.5, distance: 32, azimuth: -32 * DEG, elevation: 24 * DEG },
    // The eight hanging buoy lamps (y -9.5 to -21 m) under the island.
    under: { tx: 0, ty: -12, tz: 0, distance: 74, azimuth: 40 * DEG, elevation: -14 * DEG },
    wide: { tx: 0, ty: 2, tz: 0, distance: 120, azimuth: 12 * DEG, elevation: 30 * DEG, span: 52 },
  }),
  // 'field' is the Loading Dock seen from the south 50 degrees down (the rig's focusField): x -7.4 (Bossy, 3.1 m across with his
  // rotors, hovering at x -5.75) to 6.6 (channel kerb), z -0.6 to 9.8.
  field: { cx: -0.4, cy: 0, cz: 4.6, halfW: 7.0, halfD: 5.2, fillW: 0.82 },
  // The stage with the crane behind it, close enough that the gold wave, the boats ringing and the crane lifting the golden crate read.
  win: { tx: -4, ty: 5, tz: 0, distance: 58, azimuth: 34 * DEG, elevation: 20 * DEG },
  tour: ["hero", "crane", "field", "quay", "basin", "under", "wide", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["blue", "night", "day", "dusk"]);

export const HARBOR_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 04",
  name: "Harbor Warehouse",
  objective: "Stack the 6 crates in the well, then load them onto the boats.",
  hint: "Last in, first out: the crate you stacked last is the first one you can lift off.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "blue" as const, label: "Blue hour" },
    { value: "day" as const, label: "Day" },
    { value: "dusk" as const, label: "Dusk" },
    { value: "night" as const, label: "Night" },
  ]),
});

export const HARBOR_WAREHOUSE_SCENE: IslandScene = Object.freeze({
  id: "harbor-warehouse",
  seed: 0,
  sky: Object.freeze({ opening: "blue" as const, order: SKY_ORDER }),
  camera: HARBOR_CAMERA,
  screen: HARBOR_SCREEN,
  // The lesson strip: the stone promenade south of the cabinets (z 9 .. 12 m), from x -12.5 m, east of the corner lamp (x -14 m) and north of the lamp row (z 11 m): up to 10 tiles across.
  strip: Object.freeze({ x0: -12.5, z0: 9.2, y: 0 }),
  world: () => import("./blockyWorld"),
});
