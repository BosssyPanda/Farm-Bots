/**
 * One block island, built and running: the worker's payload made into the island's world, with its light and
 * sky, camera rig, bus and clocks, the sample shell's tick order and run wiring (look-samples commit 6362a5d,
 * main.js), and the one-time free. The host names no island: the island's data and code come from its scene.
 */
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { createRig, type PoseName, type Rig } from "@/components/world/blocky/shared/camera.mjs";
import type { Demo } from "@/components/world/blocky/shared/demo.mjs";
import { Emitter, Timeline, Tweens } from "@/components/world/blocky/shared/util.mjs";
import type { BlockyWorld, WorldContext, WorldField, WorldPointer } from "@/components/world/blocky/world.mjs";
import { blockySceneOf } from "@/components/world/islands/blockyScenes";
import type { PlotSize } from "@/lib/sim/types";
import type { CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";
import { createBlockyEnv, type BlockyEnv } from "./blockyEnv";
import { replayWorldOf } from "./blockyReplay";
import { createCameraRequests, returnToField, returnToHero, type CameraRequests } from "./cameraRequests";
import { hasLiveWork } from "./islandFrames";
import { createSkyFollower, type SkyFollower } from "./skyFollower";
import { createVictory, type Victory } from "./blockyVictory";
import { startDevOption, type DevOption } from "./devOption";
import { createListenerLedger, freeWorldResources, type FreeReport } from "./disposeWorld";
import type { IslandPayload } from "./islandPayload";
import type { IslandScene, IslandWorldModule } from "./islandScene";
import type { IslandWorkerClient } from "./islandWorkerClient";
import { createReplayDriver, type ReplayClock, type ReplayDriver } from "./replayDriver";
import { SILENT_AUDIO } from "./silentAudio";

/** main.js: 150 ticks of 1/30 s before the first picture, so smoke, petals and mist are under way. */
const WARM_UP = Object.freeze({ ticks: 150, dt: 1 / 30 });
/** [ui]'s crops sign: harvest sparkles fly to it (brief item 8). */
const CROPS_SIGN_SELECTOR = '[data-kit-target="crops"]';

export interface BlockyThree {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly gl: WebGLRenderer;
  readonly reducedMotion: boolean;
}

export interface BlockyRuntime {
  readonly islandId: string;
  readonly world: BlockyWorld;
  readonly rig: Rig;
  readonly env: BlockyEnv;
  readonly bus: Emitter;
  /** A look option the address asked for (`&opt=`, development only); null otherwise. */
  readonly dev: DevOption | null;
  readonly time: { readonly t: number; readonly frame: number };
  /** The look sample's scripted run, for dev pages only: its code loads (its own chunk) on first use. */
  demo(): Promise<Demo>;
  readonly demoRunning: boolean;
  /** A tween or a scheduled callback is still to run (islandFrames.ts): the frame loop keeps going until it has. */
  readonly animating: boolean;
  /** The first view: the sample's glide-in, or the hero pose at once (reduced motion, pictures). */
  openView(instant: boolean): void;
  pose(name: PoseName): boolean;
  /** Each drawn frame on the stage: brings the world to the playback clock's frame (replayDriver.ts). */
  /** `call`: the reply is a method challenge's (run.call set), which moves nothing on the island. */
  syncReplay(clock: ReplayClock, reduced: boolean, call: boolean): void;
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
  demo: Demo | null;
}

function cropsSignCentre(): { x: number; y: number } | null {
  const sign = document.querySelector(CROPS_SIGN_SELECTOR);
  if (sign === null) return null;
  const box = sign.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function hostContext(three: BlockyThree, tweens: Tweens): HostContext {
  return {
    scene: three.scene,
    camera: three.camera,
    canvas: three.gl.domElement,
    renderer: three.gl,
    reducedMotion: three.reducedMotion,
    bus: new Emitter(),
    tweens,
    timeline: new Timeline(),
    audio: SILENT_AUDIO,
    rig: null,
    points: {},
    ui: { counterScreenPos: cropsSignCentre },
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
  /** What the kit's papers cover, in px from each window edge: the sign (top), the clipboard (right), the plank (bottom). */
  readonly reserve: { readonly top: number; readonly right: number; readonly bottom: number };
}

export function startBlockyRuntime(three: BlockyThree, scene: IslandScene, payload: IslandPayload, module: IslandWorldModule, start: RuntimeStart): BlockyRuntime {
  const tweens = new Tweens();
  const ctx = hostContext(three, tweens);
  const time = { t: 0, dt: 0, frame: 0 };
  const pointer: WorldPointer = { x: 0, y: 0, seen: false };
  const listeners = createListenerLedger();
  trackPointer(three.gl.domElement, pointer, listeners);
  const env = createBlockyEnv(three.scene, three.gl, tweens, scene.sky.opening);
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
  const dev = startDevOption({ scene: three.scene, world, rig, bus: ctx.bus, tweens, field: ctx.field, reduced: three.reducedMotion, setPlot: (plot) => world.setField(module.fieldOf(payload, plot)) });
  const replay = replayDriverFor(ctx, world, (plot) => module.fieldOf(payload, plot), { victory, rig, view });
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
    dev?.update(dt);
    rig.update(dt);
  };
  for (let i = 0; i < WARM_UP.ticks; i += 1) tick(WARM_UP.dt);
  time.frame = 0;
  const free = (): FreeReport => {
    dev?.free();
    return freeRuntime({ ctx, world, rig, env, listeners, unwire });
  };
  const handle = runtimeHandle({ islandId: payload.islandId, ctx, world, rig, env, dev, time, tick, replay, victory, camera: createCameraRequests(rig), sky: createSkyFollower(env), view, free });
  if (start.fieldView) rig.pose("field", { instant: true });
  else handle.openView(start.instantView);
  dev?.open();
  return handle;
}

/**
 * The run's frames on this world: the field re-laid when a run's plot differs from the one it has. A method
 * challenge's reply: Bossy's arms come down, nothing else moves. Back to ready (the replay gone after a run):
 * Bossy's arms come down and the camera returns to the hero pose, a cut under reduced motion, or to the field close-up
 * while a lesson step or challenge is open.
 */
function replayDriverFor(ctx: HostContext, world: BlockyWorld, fieldOf: (plot: PlotSize) => WorldField, home: { victory: Victory; rig: Rig; view: FieldHold }): ReplayDriver {
  const field = ctx.field;
  if (field === undefined) throw new Error("the world wrote no field, so a run has nowhere to play");
  const setPlot = (plot: PlotSize): void => {
    if (field.cols !== plot.width || field.rows !== plot.height) world.setField(fieldOf(plot));
  };
  const onReady = (reduced: boolean): void => {
    home.victory.reset();
    if (home.view.field) returnToField(home.rig);
    else returnToHero(home.rig, reduced);
  };
  const onIdle = (): void => home.victory.reset();
  return createReplayDriver(replayWorldOf({ bus: ctx.bus, world, field, setPlot, onIdle, onReady }));
}

/** Whether a lesson step or challenge is open, shared by the runtime's camera moves. */
interface FieldHold {
  field: boolean;
}

interface RuntimeParts {
  readonly islandId: string;
  readonly ctx: HostContext;
  readonly world: BlockyWorld;
  readonly rig: Rig;
  readonly env: BlockyEnv;
  readonly dev: DevOption | null;
  readonly time: { t: number; dt: number; frame: number };
  readonly tick: (dt: number) => void;
  readonly replay: ReplayDriver;
  readonly victory: Victory;
  readonly camera: CameraRequests;
  readonly sky: SkyFollower;
  readonly view: FieldHold;
  readonly free: () => FreeReport;
}

function runtimeHandle(parts: RuntimeParts): BlockyRuntime {
  const { ctx, world, rig } = parts;
  const field = ctx.field;
  return {
    islandId: parts.islandId,
    world,
    rig,
    env: parts.env,
    dev: parts.dev,
    bus: ctx.bus,
    time: parts.time,
    async demo() {
      if (field === undefined) throw new Error("the world wrote no field, so the demo has nowhere to plant");
      if (ctx.demo === null) {
        const { createDemo } = await import("@/components/world/blocky/shared/demo.mjs");
        ctx.demo ??= createDemo({ bus: ctx.bus, field, world, stepOnce: parts.tick });
      }
      return ctx.demo;
    },
    get animating() {
      return hasLiveWork(ctx.tweens, ctx.timeline);
    },
    get demoRunning() {
      return ctx.demo?.running ?? false;
    },
    openView(instant) {
      if (instant || ctx.reducedMotion) rig.pose("hero", { instant: true });
      else rig.glideIn();
    },
    pose: (name) => rig.pose(name, { instant: true }),
    syncReplay: (clock, reduced, call) => parts.replay.sync(clock, parts.time.t, reduced, call),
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
    tick: parts.tick,
    free: parts.free,
  };
}

interface FreeParts {
  readonly ctx: HostContext;
  readonly world: BlockyWorld;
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
  return startBlockyRuntime(three, scene, built.payload, module, start);
}
