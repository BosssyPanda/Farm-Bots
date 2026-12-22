/**
 * Market Town as data for the blocky host. Values from the founder-approved look sample, look-samples commit 3541bc7:
 * the camera poses and the Sorting Row's frame are blocky/islands/market/index.js MARKET_CAMERA, the opening light and the
 * day order are main.js's ISLANDS entry (it opens in the morning light and cycles morning, day, dusk, night), the seed is
 * the town's own (the build takes none: its islet seeds are fixed in town.js), and the words are screen.js MARKET_SCREEN
 * (without its clipboard code: the player writes the code). Main-thread safe: data, and a loader for the world code's chunk.
 */
import type { RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import type { IslandScene, IslandScreen } from "@/components/world/host/islandScene";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";

const DEG = Math.PI / 180;

/** The sample's pose tables. Whole-island poses use span 52 (metres kept in view beside the code card). */
export const MARKET_CAMERA: RigIsland = Object.freeze({
  poses: Object.freeze({
    // The whole island, the clock tower clearly the tallest thing, stalls and canal readable in front.
    hero: { tx: 0, ty: 5, tz: -1, distance: 110, azimuth: 18 * DEG, elevation: 24 * DEG, span: 52 },
    // Aimed low so the clock face and belfry (y 6..12 m) sit in the upper middle of the free area and the plaza fills the bottom.
    tower: { tx: 0, ty: 3.5, tz: -10, distance: 46, azimuth: 28 * DEG, elevation: 12 * DEG },
    canal: { tx: -2, ty: 1, tz: 14, distance: 40, azimuth: -22 * DEG, elevation: 16 * DEG },
    under: { tx: 0, ty: -8, tz: 0, distance: 72, azimuth: 40 * DEG, elevation: -14 * DEG },
    wide: { tx: 0, ty: 2, tz: 0, distance: 120, azimuth: 15 * DEG, elevation: 30 * DEG, span: 52 },
  }),
  // 'field' is the Sorting Row, seen from the south 50 degrees down (the rig's focusField). The rectangle is the row's ground
  // footprint stretched north by the stacks' height, so the 4.2 m stacks and the stall fronts both stay in frame. It reaches
  // x -12.3 so Bossy (3.1 m across with his rotors, hovering at x -10.3) is inside the frame; fillW 0.9 (Home: 0.78) wins the
  // width back so the number plates stay about 41 px per metre at 1440 wide.
  field: { cx: -1.35, cy: 0, cz: 3.1, halfW: 10.95, halfD: 3.8, fillW: 0.9 },
  // Close enough that the gold wave along the staircase, the clapping shoppers and the ringing bell read.
  win: { tx: 0, ty: 4, tz: -1, distance: 60, azimuth: 8 * DEG, elevation: 20 * DEG },
  tour: ["hero", "tower", "field", "canal", "under", "wide", "hero"],
});

const SKY_ORDER: ReadonlyArray<PresetName> = Object.freeze<ReadonlyArray<PresetName>>(["morning", "day", "dusk", "night"]);

export const MARKET_SCREEN: IslandScreen = Object.freeze({
  kicker: "Island 02",
  name: "Market Town",
  objective: "Sort the 12 crate stacks, shortest to tallest",
  hint: "Compare neighbours and swap them when the left one is taller. Repeat until no swap happens.",
  file: "Strategy.java",
  times: Object.freeze([
    { value: "morning" as const, label: "Morning" },
    { value: "day" as const, label: "Day" },
    { value: "dusk" as const, label: "Dusk" },
    { value: "night" as const, label: "Night" },
  ]),
});

export const MARKET_TOWN_SCENE: IslandScene = Object.freeze({
  id: "market-town",
  seed: 0,
  sky: Object.freeze({ opening: "morning" as const, order: SKY_ORDER }),
  camera: MARKET_CAMERA,
  screen: MARKET_SCREEN,
  // The lesson strip: the plaza in front of the price stacks (x -9 .. 9, z 7.5 .. 12.5 is paved and free): 10 tiles across, 1 deep.
  strip: Object.freeze({ x0: -5, z0: 8.5, y: 0 }),
  world: () => import("./blockyWorld"),
});
