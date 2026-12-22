/**
 * Signal Lighthouse as data for the blocky host. Values from the founder-approved look sample, look-samples commit 012bd1c, option A
 * (picked in previews/lighthouse/final/ui1-A-hero.jpg): the camera poses and the Signal Deck's frame are blocky/islands/lighthouse/index.js
 * LIGHTHOUSE_CAMERA, the opening light and the day order are the sample's (it opens in the teal dusk, `lh_teal`, and cycles teal dusk,
 * night, day, golden hour), the seed is the island's own (plan.mjs: 20261221), and the words are screen.js LIGHTHOUSE_SCREEN (without its
 * clipboard code: the player writes the code). Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";

const DEG = Math.PI / 180;

/** The sample's pose tables. Whole-island poses use span 38 to 52 (metres kept in view beside the code card). */
export const LIGHTHOUSE_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole headland from the south: the deck and its lamp row in front, the tower clearly the tallest thing on the right, the cliff rim behind.
    hero: { tx: 4, ty: 5.5, tz: -2, distance: 90, azimuth: -14 * DEG, elevation: 14 * DEG, span: 38 },
    // The tower and its lantern, aimed at the middle of its 16 m so the foot, the gallery and the beam all show.
    landmark: { tx: 12, ty: 9, tz: -10, distance: 56, azimuth: -32 * DEG, elevation: 12 * DEG },
    // Low over the south path looking north-east: lamp posts, the deck's lamps, the tower behind.
    harbour: { tx: 6, ty: 2, tz: 12, distance: 42, azimuth: -56 * DEG, elevation: 9 * DEG },
    under: { tx: 0, ty: -12, tz: 0, distance: 76, azimuth: 40 * DEG, elevation: -14 * DEG },
    wide: { tx: 0, ty: 2, tz: 0, distance: 124, azimuth: 14 * DEG, elevation: 30 * DEG, span: 52 },
  }),
  // 'field' is the Signal Deck seen from the south 50 degrees down: x -6.9 (the levers) to 7.2 (the truth board is outside), z -2 (the 5 m
  // counter gantry stands at z 1 and reads like a point 4.2 m further north) to 9.8 (the rail).
  field: { cx: 0.2, cy: 0, cz: 3.9, halfW: 7.6, halfD: 5.9, fillW: 0.84 },
  win: { tx: 6, ty: 7, tz: -6, distance: 64, azimuth: -20 * DEG, elevation: 18 * DEG },
  tour: ["hero", "landmark", "field", "harbour", "under", "wide", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["lh_teal", "night", "day", "golden"]);

export const LIGHTHOUSE_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 06",
  name: "Signal Lighthouse",
  objective: "Talk to ships in ones and zeros.",
  hint: "A lamp that is on is a 1. A lamp that is off is a 0.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "lh_teal" as const, label: "Dusk" },
    { value: "day" as const, label: "Day" },
    { value: "night" as const, label: "Night" },
    { value: "golden" as const, label: "Golden hour" },
  ]),
});

export const SIGNAL_LIGHTHOUSE_SCENE: IslandScene = Object.freeze({
  id: "signal-lighthouse",
  seed: 20261221,
  sky: Object.freeze({ opening: "lh_teal" as const, order: SKY_ORDER }),
  camera: LIGHTHOUSE_CAMERA,
  screen: LIGHTHOUSE_SCREEN,
  // The lesson strip: the lawn south of the Signal Deck's fence and its barrel (z 12.5 m and on), 9 tiles across.
  strip: Object.freeze({ x0: -4.5, z0: 12.5, y: 0 }),
  world: () => import("./blockyWorld"),
});
