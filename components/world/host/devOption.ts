/**
 * Look options for the beginner fixes, development only (`next dev`): the page's `&opt=` address parameter picks one
 * option the founder compares in pictures, and the picked one is built into the game later. Production builds never
 * start it (the NODE_ENV check folds away) and a page without `opt` is untouched.
 * - numbers-1, numbers-2, numbers-3 (tile numbers): the lesson step's field close-up with its numbers shown; the
 *   field is bare, as the step's own data says (`crops: []`), and the numbers follow whatever field the world has
 *   (the step's own, since the stage tills it). `&plot=5x1` forces a plot; `&asked=0.0,1.0` names the tiles option 3
 *   frames. Bossy hovers 1 m higher while they show, so he never covers one.
 * - missed-1, missed-2 (tiles a wrong run missed): with `&challenge=<id>`, when a replay ends on its last
 *   frame and the run did not pass, the tiles that should have had their crop and have none are marked for 3 s and
 *   Bossy shrugs. The expected tiles are a stand-in table here: the engine's reply carries no hidden-test expectation yet.
 */
import { createShrug, type Shrug } from "@/components/world/blocky/shared/bossyShrug.mjs";
import type { Rig } from "@/components/world/blocky/shared/camera.mjs";
import { createMissedMarks, MISSED_OPTIONS, type MissedMarks, type MissedOption, type MissedTile } from "@/components/world/blocky/shared/tileMissed.mjs";
import { buildTileNumbers, NUMBER_OPTIONS, type NumberOption } from "@/components/world/blocky/shared/tileNumbers.mjs";
import type { Emitter, Tweens } from "@/components/world/blocky/shared/util.mjs";
import { toGeometry } from "@/components/world/blocky/voxels.mjs";
import type { BlockyWorld } from "@/components/world/blocky/world.mjs";
import type { PlotSize } from "@/lib/sim/types";
import { Mesh } from "three";
import type { Scene } from "three";
import type { ReplayClock } from "./replayDriver";

export interface DevOption {
  /** The runtime has opened its first view. */
  open(): void;
  /** Each frame, after the world's update. */
  update(dt: number): void;
  /** Each frame a replay is on the stage. */
  frame(clock: ReplayClock, passed: boolean): void;
  free(): void;
}

export interface DevOptionParts {
  readonly scene: Scene;
  readonly world: BlockyWorld;
  readonly rig: Rig;
  readonly bus: Emitter;
  readonly tweens: Tweens;
  readonly field: { x0: number; z0: number; cols: number; rows: number } | undefined;
  readonly reduced: boolean;
  /** Re-lays the field for another plot (the world's setField; ctx.field follows in place). */
  readonly setPlot: (plot: PlotSize) => void;
}

/** What the pictures' scripts read: `window.__fbOpt`. */
interface OptState {
  option: string;
  fired: number;
  missed: number;
  shrug: number;
}

/** Stand-in for the hidden tests' expectation: the crop each challenge wants and the tiles it wants it on. */
const EXPECTED: Readonly<Record<string, { crop: string; tiles: ReadonlyArray<readonly [number, number]> }>> = {
  "first-sprout": { crop: "WHEAT", tiles: [[1, 0], [2, 0], [3, 0]] },
};
/** The four answers of Predict B2.3.1 (content/islands/home-farm/concepts/B2.3.1). */
const DEFAULT_ASKED: ReadonlyArray<readonly [number, number]> = [[0, 0], [1, 0], [2, 0], [3, 0]];
const MARKS_SECONDS = 3;
/** The marks wait for the camera to stand still this long, so the pictures of the options share one view. */
const CAMERA_CALM_SECONDS = 0.8;

function isNumberOption(value: string): value is NumberOption {
  return value in NUMBER_OPTIONS;
}

function isMissedOption(value: string): value is MissedOption {
  return value in MISSED_OPTIONS;
}

function askedOf(raw: string | null): ReadonlyArray<readonly [number, number]> {
  if (raw === null) return DEFAULT_ASKED;
  return raw.split(",").map((pair) => {
    const [c, r] = pair.split(".").map(Number);
    return [c, r] as const;
  });
}

function requireField(field: DevOptionParts["field"]): { x0: number; z0: number; cols: number; rows: number } {
  if (field === undefined) throw new Error("the world wrote no field, so the look option has nowhere to stand");
  return field;
}

function plotOf(raw: string | null): PlotSize | null {
  if (raw === null) return null;
  const [width, height] = raw.split("x").map(Number);
  if (!Number.isInteger(width) || !Number.isInteger(height)) throw new Error(`the look option's plot "${raw}" is not <width>x<height>`);
  return { width, height };
}

/** Bossy hovers this much higher while a numbers option shows, so his body never stands over a tile's number (the pairs are on the ground, the pegs at the near and left edges). */
const BOSSY_HOVER_M = 1;

const fieldSig = (f: { x0: number; z0: number; cols: number; rows: number }): string => `${f.x0},${f.z0},${f.cols},${f.rows}`;

function startNumbers(option: NumberOption, parts: DevOptionParts, asked: ReadonlyArray<readonly [number, number]>, plot: PlotSize | null): DevOption {
  let mesh: Mesh | null = null;
  let builtFor = "";
  let resting = true;
  const drop = (): void => {
    mesh?.removeFromParent();
    mesh?.geometry.dispose();
    mesh = null;
  };
  // Built for the field the world has now (the step's own plot, laid by the replay driver on the first frame, or the one the address names); laid again whenever the field changes.
  const place = (): void => {
    drop();
    const field = requireField(parts.field);
    parts.world.presetField("clear");
    mesh = new Mesh(toGeometry(buildTileNumbers(option, field, asked).toArrays()), parts.world.materials.block);
    mesh.name = `look-${option}`;
    // Never in the fence's or a tree's shadow: the digits stay bright wherever the sun is blocked.
    mesh.receiveShadow = false;
    mesh.userData.noPick = true;
    parts.scene.add(mesh);
    builtFor = fieldSig(field);
  };
  return {
    open() {
      if (plot !== null) parts.setPlot(plot);
      parts.rig.pose("field", { instant: true });
      place();
    },
    update() {
      const field = requireField(parts.field);
      if (fieldSig(field) !== builtFor) place();
      // After the world's own update has set his position for this frame (it is assigned there, never accumulated).
      if (resting) {
        const { position } = parts.world.bossy.root;
        position.y += BOSSY_HOVER_M;
      }
    },
    frame(clock) {
      resting = clock.frameCount === 0;
    },
    free() {
      drop();
    },
  };
}

function missedTiles(challenge: string, clock: ReplayClock): MissedTile[] {
  const expected = EXPECTED[challenge];
  if (expected === undefined) throw new Error(`the look option has no expectation for challenge "${challenge}"`);
  return expected.tiles.filter(([x, y]) => clock.tileAt(x, y).crop !== expected.crop).map(([c, r]) => ({ c, r, crop: expected.crop }));
}

/** One number that changes whenever the camera moves. */
function cameraReading(rig: Rig): number {
  const { target, distance, azimuth, elevation } = rig.state;
  return target[0] + target[1] + target[2] + distance + azimuth + elevation;
}

function startMissed(option: MissedOption, parts: DevOptionParts, challenge: string): DevOption {
  const marks: MissedMarks = createMissedMarks({ option, materials: parts.world.materials, tweens: parts.tweens, field: requireField(parts.field) });
  const shrug: Shrug = createShrug(parts.world.bossy.root, { reduced: parts.reduced });
  const state: OptState = { option, fired: 0, missed: 0, shrug: 0 };
  (window as unknown as { __fbOpt: OptState }).__fbOpt = state;
  let firedFor: ReplayClock | null = null;
  let marksLeft = 0;
  let calm = 0;
  let seen = cameraReading(parts.rig);
  const off = parts.bus.on("run:start", () => {
    marks.clear();
    marksLeft = 0;
  });
  return {
    open() {
      parts.scene.add(marks.group);
    },
    update(dt) {
      const now = cameraReading(parts.rig);
      calm = Math.abs(now - seen) < 1e-3 ? calm + dt : 0;
      seen = now;
      shrug.update(dt);
      state.shrug = shrug.weight;
      if (marksLeft <= 0) return;
      marksLeft -= dt;
      if (marksLeft <= 0) marks.clear();
    },
    frame(clock, passed) {
      const done = clock.frameCount > 0 && clock.index === clock.frameCount - 1;
      if (!done || passed || firedFor === clock || calm < CAMERA_CALM_SECONDS) return;
      firedFor = clock;
      const tiles = missedTiles(challenge, clock);
      marks.show(tiles);
      marksLeft = MARKS_SECONDS;
      shrug.play();
      Object.assign(state, { fired: state.fired + 1, missed: tiles.length });
    },
    free() {
      off();
      marks.dispose();
    },
  };
}

/** The option the address names, or null: not in development, no `opt`, or an unknown name (which throws). */
export function startDevOption(parts: DevOptionParts): DevOption | null {
  if (process.env.NODE_ENV !== "development" || typeof window === "undefined") return null;
  const query = new URLSearchParams(window.location.search);
  const option = query.get("opt");
  if (option === null) return null;
  if (isNumberOption(option)) return startNumbers(option, parts, askedOf(query.get("asked")), plotOf(query.get("plot")));
  if (isMissedOption(option)) return startMissed(option, parts, query.get("challenge") ?? "");
  throw new Error(`unknown look option "${option}"`);
}
