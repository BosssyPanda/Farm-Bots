/**
 * Clockwork Workshop as data for the blocky host. Values from the founder-approved look sample (look-samples commit b452884, option B):
 * the camera poses are blocky/islands/clockwork/index.js CLOCKWORK_CAMERA.B, the opening light and the day order are main.js's ISLANDS
 * entry (it opens on the cold night and cycles cold night, day, copper dusk, golden hour), and the words are screen.js clockworkScreen('B')
 * (without its clipboard code: the player writes the code). The build takes no seed. Main-thread safe: data, and a loader for the world
 * code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";

const DEG = Math.PI / 180;

/** The sample's pose tables. Whole-island poses use span 46 (metres kept in view beside the code card). */
export const CLOCKWORK_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole island from the south-east, low enough that the sky band, the moon and the stars are in frame; the mill is the tallest
    // thing at the back, the Assembly Floor in front, the foundry on the right.
    hero: { tx: -3, ty: 3, tz: 0, distance: 72, azimuth: 16 * DEG, elevation: 19 * DEG, span: 46 },
    landmark: { tx: -2, ty: 8, tz: -13, distance: 58, azimuth: 20 * DEG, elevation: 14 * DEG },
    // The foundry and its four forge arches, the conveyor, the boiler dome and the water tank behind.
    foundry: { tx: 14, ty: 3.5, tz: -2, distance: 46, azimuth: -18 * DEG, elevation: 16 * DEG },
    // The hanging gears, the iron bands and the six forge vents under the island.
    under: { tx: 0, ty: -13, tz: 4, distance: 78, azimuth: 34 * DEG, elevation: -14 * DEG },
    wide: { tx: 0, ty: 2, tz: 0, distance: 120, azimuth: 12 * DEG, elevation: 30 * DEG, span: 52 },
    mice: { tx: -9, ty: 0.5, tz: 6, distance: 22, azimuth: 24 * DEG, elevation: 24 * DEG },
  }),
  // 'field' is the Assembly Floor seen from the south 50 degrees down. Ground the camera must see: x -7.4 (Bossy and his rotors at -5.5)
  // .. 6.6 (the east kerb), z from -2 (the bench; the 4.5 m blueprint wall at z -5.5 reads like z -1.7, and the 4.5 m gantry beam at z -1.2
  // like z -5, so the wall is in frame to its upper chalk) to 9.8 (the south gate). h metres up reads like 0.84 h further north.
  field: { cx: -0.4, cy: 0, cz: -0.6, halfW: 7.2, halfD: 10.4, fillW: 0.84 },
  win: { tx: -2, ty: 5, tz: -4, distance: 60, azimuth: 20 * DEG, elevation: 20 * DEG },
  tour: ["hero", "landmark", "field", "foundry", "under", "wide", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["coldnight", "day", "copper", "golden"]);

export const CLOCKWORK_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 03",
  name: "Clockwork Workshop",
  objective: "Machines need blueprints.",
  hint: "Classes, constructors, encapsulation, static vs instance, UML.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "coldnight" as const, label: "Night" },
    { value: "day" as const, label: "Day" },
    { value: "copper" as const, label: "Dusk" },
    { value: "golden" as const, label: "Golden hour" },
  ]),
});

export const CLOCKWORK_WORKSHOP_SCENE: IslandScene = Object.freeze({
  id: "clockwork-workshop",
  seed: 0,
  sky: Object.freeze({ opening: "coldnight" as const, order: SKY_ORDER }),
  camera: CLOCKWORK_CAMERA,
  screen: CLOCKWORK_SCREEN,
  // The lesson strip: the lawn south of the test bed and both its lamp rows (z 14.5 m and on).
  strip: Object.freeze({ x0: -2, z0: 14.5, y: 0 }),
  world: () => import("./blockyWorld"),
});
