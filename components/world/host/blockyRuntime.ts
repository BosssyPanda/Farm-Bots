/**
 * One block island, built and running: the worker's payload made into the island's world, with its light and
 * sky, camera rig, bus and clocks, the sample shell's tick order and run wiring (look-samples commit 6362a5d,
 * main.js), and the one-time free. The host names no island: the island's data and code come from its scene
 * (camera poses, sky order, screen text) and from its world module (the world, and the stage a run plays on).
 */
import type { SqlStageView } from "@/lib/stores/sqlStage";
import type { StepWin } from "@/lib/stores/stepWin";
import { markStep } from "@/components/world/stage/loadingHub";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { createRig, type PoseName, type Rig, type RigIsland } from "@/components/world/blocky/shared/camera.mjs";
import { Emitter, Timeline, Tweens } from "@/components/world/blocky/shared/util.mjs";
import type { WorldContext, WorldPointer } from "@/components/world/blocky/world.mjs";
import { blockySceneOf } from "@/components/world/islands/blockyScenes";
import type { PlotSize } from "@/lib/sim/types";
import type { CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";
import { publishBossyScreen, useBossyScreen } from "@/lib/stores/bossyScreen";
import { createBlockyEnv, type BlockyEnv } from "./blockyEnv";
import { createCameraRequests, returnToField, returnToHero, type CameraRequests } from "./cameraRequests";
import { hasLiveWork } from "./islandFrames";
import { createSkyFollower, type SkyFollower } from "./skyFollower";
import { createVictory, type Victory } from "./blockyVictory";
import { createFieldLooks, type FieldLooks, type LooksInput } from "./fieldLooks";
import { createSmallWin, type SmallWin } from "./smallWin";
import { createListenerLedger, freeWorldResources, type FreeReport } from "./disposeWorld";
import type { IslandPayload } from "./islandPayload";
import type { IslandDemo, IslandReply, IslandScene, IslandScreen, IslandStage, IslandWorld, IslandWorldModule } from "./islandScene";
import type { IslandWorkerClient } from "./islandWorkerClient";
import { createLessonStrip, type LessonStrip } from "./lessonStrip";
import type { ReplayClock } from "./replayDriver";
import { acquireWorldAudio, type WorldAudio } from "@/lib/audio/worldAudio";

/** main.js: 150 ticks of 1/30 s before the first picture, so smoke, petals and mist are under way. */
const WARM_UP = Object.freeze({ ticks: 150, dt: 1 / 30 });
/** [ui]'s crops sign: harvest sparkles fly to it (brief item 8). */
const CROPS_SIGN_SELECTOR = '[data-kit-target="crops"]';

/** The database close-up box in metres: the floor's region (x -2..5.6, z 1.4..8.4) plus Bossy's stand in front of it. */
const SQL_VIEW_BOX = { cx: 1.8, cz: 6.7, halfW: 4.1, halfD: 5.3, fillW: 0.97, fillH: 0.95 } as const;

export interface BlockyThree {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly gl: WebGLRenderer;
  readonly reducedMotion: boolean;
}

export interface BlockyRuntime {
  readonly islandId: string;
  /** The scene this island lives in: the stage's own, or (the world map keeps one island per scene) one made for it. */
  readonly scene: Scene;
  readonly world: IslandWorld;
  readonly rig: Rig;
  readonly env: BlockyEnv;
  readonly bus: Emitter;
  /** The world's sound on the game's audio bus, for what the host mounts in the world (the player's own farm). */
  readonly audio: Pick<WorldAudio, "play">;
  readonly time: { readonly t: number; readonly frame: number };
  /** A lesson step is open with this field (the island's lesson strip stands, if it has a place for one) or none is (a challenge, or no screen): see lessonStrip.ts. */
  holdStrip(plot: PlotSize | null): void;
  /** The island's signs (its scene's screen text), or null when the page's own words stand. */
  readonly screen: IslandScreen | null;
  /** A lesson step is open with this field (the island's lesson strip stands, if it has a place for one), or none is (a challenge, or no screen): lessonStrip.ts. */
  holdStrip(plot: PlotSize | null): void;
  /** The look sample's scripted run, for dev pages only: its code loads (its own chunk) on first use. */
  demo(): Promise<IslandDemo>;
  readonly demoRunning: boolean;
  /** What the stage says about the field in use: which tiles the question names, which tiles a wrong run missed (fieldLooks.ts). */
  looks(input: LooksInput): void;
  /** A tween or a scheduled callback is still to run (islandFrames.ts): the frame loop keeps going until it has. */
  readonly animating: boolean;
  /** The island's stage still has motion to play for the run on show (islandScene.ts IslandStage.busy). */
  readonly stageBusy: boolean;
  /** The small win of a right answer in a lesson step (lib/stores/stepWin.ts): a hop and sparkles; null stops it at once. */
  smallWin(win: StepWin | null): void;
  /** The first view: the sample's glide-in, or the hero pose at once (reduced motion, pictures). */
  openView(instant: boolean): void;
  pose(name: PoseName): boolean;
  /** Each drawn frame on the stage: brings the world to the playback clock's frame (the island's stage module). */
  /** `call`: the reply is a method challenge's (run.call set); `reply`: the run itself, for stages that show its call. */
  syncReplay(clock: ReplayClock, reduced: boolean, call: boolean, reply?: IslandReply | null): void;
  /** A database task's picture for the island's floor (lib/stores/sqlStage.ts; null: no task open). A no-op on islands without one. */
  showSql(view: SqlStageView | null, reduced: boolean): void;
  /** Lays the island's whole field again (islandScene.ts IslandStage.wholeField). A no-op on islands without a crop field. */
  wholeField(): void;
  /** The kit's Tour and Reset view (cameraRequests.ts): the first request seen is the baseline, then each new id moves once. */
  cameraRequest(request: CameraRequest | null, reduced: boolean): void;
  /**
   * A lesson step or challenge opened (true) or the screen left (false): while open the camera never drifts and a run's
   * end brings it back to the field close-up, not the hero pose. Turning it on takes the close-up (the rig cuts under reduced motion).
   */
  holdField(on: boolean): void;
  /** The kit's Sky popover (skyFollower.ts): the first values at once, then each change, cut under reduced motion. */
  applySky(values: SkyValues, reduced: boolean): void;
  /** A passed run's end: the sample's win (blockyVictory.ts): win pose, fireworks, Bossy's loop and cheer. */
  win(reduced: boolean): void;
  /** Advances everything but the drawing, in the sample's order. */
  tick(dt: number): void;
  free(): FreeReport;
}

interface HostContext extends WorldContext {
  readonly canvas: HTMLCanvasElement;
  readonly reducedMotion: boolean;
  /** The island's camera tables for the rig (createRig reads it). */
  readonly island?: RigIsland;
  demo: IslandDemo | null;
}

function cropsSignCentre(): { x: number; y: number } | null {
  const sign = document.querySelector(CROPS_SIGN_SELECTOR);
  if (sign === null) return null;
  const box = sign.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/** Bossy's head on the screen for the tags that point at him (lib/stores/bossyScreen.ts), only while one is wanted. */
const BOSSY_HEAD_METRES = 1.6;
let headScratch: { copy(v: unknown): { y: number; project(camera: unknown): { x: number; y: number; z: number } } } | null = null;
function reportBossy(three: BlockyThree, ctx: HostContext): void {
  const bossy = ctx.points.bossy as unknown as { clone(): typeof headScratch } | undefined;
  if (bossy === undefined) return;
  headScratch ??= bossy.clone();
  if (headScratch === null) return;
  const head = headScratch.copy(bossy);
  head.y += BOSSY_HEAD_METRES;
  const ndc = head.project(three.camera);
  if (ndc.z > 1) {
    publishBossyScreen(null);
    return;
  }
  const box = three.gl.domElement.getBoundingClientRect();
  publishBossyScreen({ x: box.left + ((ndc.x + 1) / 2) * box.width, y: box.top + ((1 - ndc.y) / 2) * box.height });
}

function hostContext(three: BlockyThree, tweens: Tweens, island: RigIsland | undefined, audio: WorldAudio): HostContext {
  return {
    scene: three.scene,
    camera: three.camera,
    canvas: three.gl.domElement,
    renderer: three.gl,
    // Live, not a copy: the world modules read ctx.reducedMotion each frame and the setting can change mid-visit.
    get reducedMotion(): boolean {
      return three.reducedMotion;
    },
    bus: new Emitter(),
    tweens,
    timeline: new Timeline(),
    audio,
    rig: null,
    points: {},
    ui: { counterScreenPos: cropsSignCentre },
    island,
    demo: null,
  };
}

/** The canvas pointer in NDC for the world's cursor (D1), through a ledger the free empties. */
function trackPointer(canvas: HTMLCanvasElement, pointer: WorldPointer, ledger: ReturnType<typeof createListenerLedger>): void {
  ledger.listen(canvas, "pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const { clientX, clientY } = event as PointerEvent;
    pointer.x = ((clientX - box.left) / box.width) * 2 - 1;
    pointer.y = -((clientY - box.top) / box.height) * 2 + 1;
    pointer.seen = true;
  });
}

/** What an island starts with: the run's plot (null tills the whole field) and whether the first view cuts in. */
export interface RuntimeStart {
  readonly plot: PlotSize | null;
  readonly instantView: boolean;
  /** A lesson step or challenge is open as the island is built: it opens in the field close-up, no glide-in. */
  readonly fieldView: boolean;
  /** A lesson step is open as the island is built, with this field (the strip stands at once); null: none. */
  readonly lesson: PlotSize | null;
  /** What the kit's papers cover, in px from each window edge: the sign (top), the clipboard (right), the plank (bottom). */
  readonly reserve: { readonly top: number; readonly right: number; readonly bottom: number; readonly left?: number };
}

export function startBlockyRuntime(three: BlockyThree, scene: IslandScene, payload: IslandPayload, module: IslandWorldModule, start: RuntimeStart): BlockyRuntime {
  const tweens = new Tweens();
  const time = { t: 0, dt: 0, frame: 0 };
  // The world's sound on the game's audio bus: it starts after the warm-up, follows the sky and the camera, and ends with free().
  const audio = acquireWorldAudio({ armed: false, frame: () => time.frame });
  const ctx = hostContext(three, tweens, scene.camera, audio);
  const pointer: WorldPointer = { x: 0, y: 0, seen: false };
  const listeners = createListenerLedger();
  trackPointer(three.gl.domElement, pointer, listeners);
  const env = createBlockyEnv(three.scene, three.gl, tweens, scene.sky.opening, scene.sky.order);
  ctx.env = env.env;
  const world = module.createIslandWorld(ctx, payload, { plot: start.plot, pointer });
  const rig = createRig(ctx);
  ctx.rig = rig;
  rig.setReserve(start.reserve, { snap: true });
  const victory = createVictory({ bus: ctx.bus, timeline: ctx.timeline, bossy: world.bossy, rig });
  // While a lesson step or challenge is open the camera holds the field close-up (design.md change 1).
  const view = { field: start.fieldView };
  rig.holdStill(view.field);
  const unwire = [
    ctx.bus.on("run:start", () => rig.focusField()),
    ctx.bus.on("run:start", () => victory.reset()),
    ctx.bus.on("run:win", () => rig.pullBackWin()),
  ];
  const islandStage = module.createStage({
    ctx,
    world,
    payload,
    rig,
    bus: ctx.bus,
    tweens,
    timeline: ctx.timeline,
    resetVictory: () => victory.reset(),
    returnToHero: (reduced) => (view.field ? returnToField(rig) : returnToHero(rig, reduced)),
  });
  const looks = createFieldLooks({ scene: three.scene, world, tweens, reduced: () => three.reducedMotion, field: () => ctx.field });
  const smallWin = createSmallWin({ scene: three.scene, bossy: world.bossy, field: () => ctx.field });
  // An island with a place for the lesson strip gets the host's row of tiles in front of its own stage (lessonStrip.ts).
  const strip =
    scene.strip === undefined
      ? null
      : createLessonStrip({
          scene: three.scene,
          ctx,
          world,
          tweens,
          islandId: payload.islandId,
          place: scene.strip,
          reduced: three.reducedMotion,
          resetVictory: () => victory.reset(),
          returnToField: () => returnToField(rig),
        });
  const replay = strip === null ? islandStage : strip.wrap(islandStage);
  const tick = (dt: number): void => {
    time.dt = dt;
    time.t += dt;
    time.frame += 1;
    tweens.update(dt);
    ctx.timeline.update(dt);
    ctx.demo?.update(dt);
    env.apply(time.t, dt);
    world.applyEnv(env.env);
    world.update(dt, time.t);
    audio.update(dt, { night: env.env.night, rain: env.env.rain, wind: env.env.wind, waterfallDist: ctx.points.waterfall === undefined ? Infinity : rig.distanceTo(ctx.points.waterfall), zoom: rig.zoom01 });
    strip?.update(dt);
    looks.update(dt);
    smallWin.update(dt);
    rig.update(dt);
    if (useBossyScreen.getState().wanted) reportBossy(three, ctx);
  };
  for (let i = 0; i < WARM_UP.ticks; i += 1) tick(WARM_UP.dt);
  time.frame = 0;
  audio.arm();
  const free = (): FreeReport => {
    audio.release();
    strip?.free();
    looks.free();
    smallWin.free();
    return freeRuntime({ ctx, world, rig, env, listeners, unwire });
  };
  const handle = runtimeHandle({ islandId: payload.islandId, scene: three.scene, ctx, world, rig, env, time, tick, strip, looks, smallWin, screen: scene.screen ?? null, demoOf: module.createDemo ?? null, replay, victory, camera: createCameraRequests(rig), sky: createSkyFollower(env, scene.sky.opening), view, free });
  strip?.hold(start.lesson);
  if (start.fieldView) rig.pose("field", { instant: true });
  else handle.openView(start.instantView);
  return handle;
}

/** Whether a lesson step or challenge is open, shared by the runtime's camera moves. */
interface FieldHold {
  field: boolean;
}

interface RuntimeParts {
  readonly islandId: string;
  readonly scene: Scene;
  readonly ctx: HostContext;
  readonly world: IslandWorld;
  readonly rig: Rig;
  readonly env: BlockyEnv;
  readonly time: { t: number; dt: number; frame: number };
  readonly tick: (dt: number) => void;
  readonly strip: LessonStrip | null;
  readonly looks: FieldLooks;
  readonly smallWin: SmallWin;
  readonly screen: IslandScreen | null;
  readonly demoOf: ((host: { ctx: WorldContext; world: IslandWorld; stepOnce(step: number): void }) => Promise<IslandDemo>) | null;
  readonly replay: IslandStage;
  readonly victory: Victory;
  readonly camera: CameraRequests;
  readonly sky: SkyFollower;
  readonly view: FieldHold;
  readonly free: () => FreeReport;
}

function runtimeHandle(parts: RuntimeParts): BlockyRuntime {
  const { ctx, world, rig } = parts;
  return {
    islandId: parts.islandId,
    scene: parts.scene,
    world,
    rig,
    env: parts.env,
    bus: ctx.bus,
    audio: ctx.audio,
    time: parts.time,
    screen: parts.screen,
    holdStrip(plot) {
      parts.strip?.hold(plot);
    },
    async demo() {
      if (parts.demoOf === null) throw new Error(`island "${parts.islandId}" has no scripted demo run`);
      ctx.demo ??= await parts.demoOf({ ctx, world, stepOnce: parts.tick });
      return ctx.demo;
    },
    get animating() {
      return hasLiveWork(ctx.tweens, ctx.timeline) || parts.replay.busy || parts.looks.busy || parts.smallWin.busy || world.harvesting === true;
    },
    get stageBusy() {
      return parts.replay.busy;
    },
    smallWin(win) {
      if (win === null) parts.smallWin.cancel();
      else parts.smallWin.play(win);
    },
    get demoRunning() {
      return ctx.demo?.running ?? false;
    },
    openView(instant) {
      if (instant || ctx.reducedMotion) rig.pose("hero", { instant: true });
      else rig.glideIn();
    },
    pose: (name) => rig.pose(name, { instant: true }),
    syncReplay: (clock, reduced, call, reply = null) => parts.replay.sync(clock, reply, parts.time.t, reduced, call),
    showSql: (view, reduced) => {
      // A database task: the close-up fits the tables and Bossy (not the whole floor), so they stay as big as the papers allow.
      rig.setFieldBox(view === null ? null : SQL_VIEW_BOX);
      parts.replay.showSql?.(view, reduced);
    },
    wholeField: () => parts.replay.wholeField?.(),
    win: (reduced) => parts.victory.win(reduced),
    cameraRequest: (request, reduced) => parts.camera.take(request, reduced),
    holdField(on) {
      const opened = on && !parts.view.field;
      parts.view.field = on;
      rig.holdStill(on);
      if (opened) returnToField(rig);
    },
    applySky: (values, reduced) => {
      parts.sky.follow(values, reduced, parts.time.t);
    },
    looks: (input) => parts.looks.set(input),
    tick: parts.tick,
    free: parts.free,
  };
}

interface FreeParts {
  readonly ctx: HostContext;
  readonly world: IslandWorld;
  readonly rig: Rig;
  readonly env: BlockyEnv;
  readonly listeners: ReturnType<typeof createListenerLedger>;
  readonly unwire: ReadonlyArray<() => void>;
}

function freeRuntime({ ctx, world, rig, env, listeners, unwire }: FreeParts): FreeReport {
  for (const off of unwire) off();
  ctx.tweens.clear();
  ctx.timeline.clear();
  rig.dispose();
  env.dispose();
  return freeWorldResources({ roots: world.roots, renderTargets: [], listeners, dispose: () => world.dispose() });
}

/** Builds the island in the worker while its world code loads, then starts it. */
export async function buildBlockyRuntime(three: BlockyThree, islandId: string, start: RuntimeStart, client: IslandWorkerClient<IslandPayload>): Promise<BlockyRuntime> {
  const scene = blockySceneOf(islandId);
  const [built, module] = await Promise.all([client.build(islandId, scene.seed), scene.world()]);
  // The island's data (built by the worker) and its code have both arrived: a real step of the loading page.
  markStep("world");
  const runtime = startBlockyRuntime(three, scene, built.payload, module, start);
  markStep("built");
  return runtime;
}
