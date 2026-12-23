"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactElement, type RefObject } from "react";
import { FarmInWorld } from "./FarmInWorld";
import { NoToneMapping, PerspectiveCamera, Scene } from "three";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import type { WrongTile } from "@/lib/runner/contract";
import type { StartField } from "@/lib/sim/startField";
import type { PlotSize } from "@/lib/sim/types";
import { BLOCKY_CANVAS } from "./blockyCanvas";
import { createBlockyComposer, needsScene, type BlockyComposer, type ComposerOptions } from "./blockyComposer";
import { buildBlockyRuntime, type BlockyRuntime, type RuntimeStart } from "./blockyRuntime";
import type { ReplayClock } from "./replayDriver";
import type { IslandPayload } from "./islandPayload";
import type { IslandReply } from "./islandScene";
import { createIslandWorkerClient, spawnIslandWorker, type IslandWorkerClient } from "./islandWorkerClient";
import { useWorldLease } from "./useWorldLease";
import { useMapView } from "@/lib/stores/mapView";
import { SIGN_AREA_PX } from "@/components/world/mapfly/mapCam";
import { createMapDirector, type MapDirector, type MutableDirectorInput } from "@/components/world/mapfly/mapDirector";
import { installMapHands } from "@/components/world/mapfly/mapHands";
import { SKY_BAND_PX, createSunRig, type SunRig } from "@/components/world/mapfly/dailySun";
import { installShotHand } from "./loadingShot";
import { useFlyIn } from "@/lib/stores/flyIn";
import { loadingVersion, poseHold, readLoading, subscribeLoading } from "@/components/world/stage/loadingHub";
import { createWorldCache, type WorldCache } from "./worldCache";
import type { CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";
import { useSqlStage } from "@/lib/stores/sqlStage";
import { useStepWin } from "@/lib/stores/stepWin";
import { winDue } from "./blockyVictory";
import { fieldInUse, type AskedTile } from "./fieldLooks";
import { createRunShownTracker } from "./runShown";
import { useTitleHold } from "@/lib/stores/titleHold";
import { useIslandFrames } from "./islandFrames";
import { useFrameWatch, useRenderSettings } from "./useBlockyQuality";
import type { RenderSettings } from "./qualitySettings";

/** main.js: a frame advances at most 50 ms, so a stalled tab does not jump the world. */
const MAX_STEP_SECONDS = 0.05;
/** Input on the canvas asks for a frame, so the rig answers it even when nothing else moves (reduced motion). */
const WAKE_EVENTS = ["pointerdown", "pointermove", "wheel", "dblclick"] as const;

export interface BlockyIslandProps {
  readonly islandId: string;
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  /** The kit's right-hand reserve in CSS px (open card or folded tab): the sample's `ui:code { reserve }`. */
  readonly reserve: number;
  /** The px the task sign (top) and the Run plank (bottom) cover: the field close-up is framed between them. Omitted: 0. */
  readonly reserveTop?: number;
  readonly reserveLeft?: number;
  readonly reserveBottom?: number;
  /** The open step's or challenge's own field with its crops: an island with a lesson strip stands it (lessonStrip.ts); null: none. */
  readonly lesson?: StartField | null;
  /** The plot the island is built with; null tills its whole field. A replay's own plot re-lays it later. */
  readonly plot: PlotSize | null;
  /** The playback store's clock: the world follows its frames (the stage). Omitted, the world keeps its own field (dev pages). */
  readonly clock?: ReplayClock | null;
  /** The reply behind `clock` passed: at its last frame the island has its win moment (win pose, fireworks). */
  readonly replyPassed?: boolean;
  /** The reply is a method challenge's (run.call set): its one frame moves nothing on a drone island. */
  readonly callReply?: boolean;
  /** The reply's run itself (its start frame and visible call), for islands whose stage shows a method's arrays. */
  readonly reply?: IslandReply | null;
  /** The kit's latest Tour or Reset view request (lib/stores/cockpit.ts); each new id moves the camera once. */
  readonly cameraRequest?: CameraRequest | null;
  /** A lesson step or challenge is open (lib/stores/cockpit.ts fieldView): the island opens in the field close-up and the camera never drifts. */
  readonly fieldView?: boolean;
  /** The open lesson step has a field of its own (a Predict, Fill or Watch step): an island with no farm field of its own stands one for it. */
  readonly lessonField?: boolean;
  /** The tiles the open question names (the step's own answer choices), or null: they get the orange frame with their number pair. */
  readonly askedTiles?: ReadonlyArray<AskedTile> | null;
  /** The tiles the last failed run got wrong, once its replay has ended (engine run.wrongTiles), or null: a pale frame and crop each. */
  readonly wrongTiles?: ReadonlyArray<WrongTile> | null;
  /** The kit's Sky popover values (lib/stores/sky.ts); null on pages without the kit. */
  readonly sky?: SkyValues | null;
  /**
   * The stage's island (the world map's flights and its camera): every island lives in a scene of its own, the world map's
   * director owns the camera while the map is shown, and the same running world serves /map and /island/<id>.
   */
  readonly mapAware?: boolean;
  /** The stage shows the world map (not the island's page): the island stands in the map's close view. Needs `mapAware`. */
  readonly mapView?: boolean;
  /** The hero pose at once instead of the glide-in (dev pictures). */
  readonly instantView?: boolean;
  /** Holds the clock: frames draw only when asked and the world does not advance (dev pictures step it). */
  readonly frozen?: boolean;
  /** The running island once it is drawn, then null when it goes. Pass a stable function. */
  readonly onRuntime?: (runtime: BlockyRuntime | null) => void;
  /** Pass a stable function. */
  readonly onReady?: (ready: boolean) => void;
}

let sharedClient: IslandWorkerClient<IslandPayload> | null = null;

/** One island worker for the page; a reply nobody asked for is thrown where the console and overlays show it. */
function workerClient(): IslandWorkerClient<IslandPayload> {
  sharedClient ??= createIslandWorkerClient<IslandPayload>({
    spawn: spawnIslandWorker,
    onUnexpected: (error) =>
      queueMicrotask(() => {
        throw error;
      }),
  });
  return sharedClient;
}

/** The block island's own camera, the canvas's default while the island is shown; the stage's comes back after. */
function useBlockyCamera(): PerspectiveCamera {
  const set = useThree((state) => state.set);
  const get = useThree((state) => state.get);
  const [camera] = useState(() => new PerspectiveCamera(BLOCKY_CANVAS.fov, 1, BLOCKY_CANVAS.near, BLOCKY_CANVAS.far));
  useLayoutEffect(() => {
    const previous = get().camera;
    set({ camera });
    return () => set({ camera: previous });
  }, [camera, get, set]);
  return camera;
}

/** The renderer settings the composer path needs (main.js); the stage's come back when the island goes. */
function useBlockyRenderer(): void {
  const get = useThree((state) => state.get);
  useLayoutEffect(() => {
    const { gl } = get();
    const saved = { toneMapping: gl.toneMapping, autoUpdate: gl.shadowMap.autoUpdate, autoReset: gl.info.autoReset };
    gl.toneMapping = NoToneMapping;
    gl.shadowMap.autoUpdate = false;
    gl.info.autoReset = false;
    return () => {
      gl.toneMapping = saved.toneMapping;
      gl.shadowMap.autoUpdate = saved.autoUpdate;
      gl.info.autoReset = saved.autoReset;
    };
  }, [get]);
}

/** Input on the canvas asks for a frame: the rig turns the camera in the frame that follows. */
function useInputWake(): void {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    const canvas = gl.domElement;
    const wake = (): void => invalidate();
    for (const type of WAKE_EVENTS) canvas.addEventListener(type, wake, { passive: true });
    return () => {
      for (const type of WAKE_EVENTS) canvas.removeEventListener(type, wake);
    };
  }, [gl, invalidate]);
}

/** The composer for this canvas and camera, sized with the canvas and its pixel ratio, disposed with the island; made again when the tier changes its passes. */
function useComposer(camera: PerspectiveCamera, { bloomLevels, fxaa }: ComposerOptions): RefObject<BlockyComposer | null> {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const size = useThree((state) => state.size);
  const dpr = useThree((state) => state.viewport.dpr);
  const composer = useRef<BlockyComposer | null>(null);
  useEffect(() => {
    const made = createBlockyComposer(gl, scene, camera, { bloomLevels, fxaa });
    composer.current = made;
    return () => {
      made.dispose();
      composer.current = null;
    };
  }, [gl, scene, camera, bloomLevels, fxaa]);
  // Runs after the effect above in the same commit, so a composer made for a new tier is sized at once.
  useEffect(() => composer.current?.setSize(size.width, size.height), [size.width, size.height, dpr, bloomLevels, fxaa]);
  return composer;
}

/** The per-canvas cache of built worlds: built once, freed once, StrictMode included. */
function useRuntimeCache(camera: PerspectiveCamera, start: RuntimeStart, reducedMotion: boolean, ownScenes: boolean): WorldCache<BlockyRuntime> {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  // The island is built once (the cache keeps it until freed), but the motion setting can change while it stays
  // mounted: the runtime reads it through this ref (a getter), never as the value the build happened to see.
  const reducedNow = useRef(reducedMotion);
  useEffect(() => {
    reducedNow.current = reducedMotion;
  }, [reducedMotion]);
  const [first] = useState(() => ({ base: { gl, camera }, scene, start, ownScenes }));
  const [cache] = useState(() =>
    createWorldCache<BlockyRuntime>({
      build: (id) =>
        buildBlockyRuntime(
          {
            gl: first.base.gl,
            scene: first.ownScenes ? new Scene() : first.scene,
            camera: first.base.camera,
            get reducedMotion(): boolean {
              return reducedNow.current;
            },
          },
          id,
          first.start,
          workerClient(),
        ),
      free: (runtime) => {
        runtime.free();
      },
    }),
  );
  return cache;
}

/** Leases the island's running world from the cache (null: none wanted). */
function useRuntime(cache: WorldCache<BlockyRuntime>, islandId: string | null): BlockyRuntime | null {
  const lease = useWorldLease(cache, islandId);
  if (lease.status === "error") throw lease.error;
  return lease.status === "ready" ? lease.world : null;
}

/**
 * Draws through the composer in place of the stage's plain render, refreshing shadows every `shadowEvery`
 * frames (every other frame on high), and at once when the shadow map was made again at another size.
 */
function useBlockyPainter(runtime: BlockyRuntime | null, drawn: RefObject<BlockyRuntime | null>, activity: SceneActivity, composer: RefObject<BlockyComposer | null>, settings: RenderSettings): void {
  const gl = useThree((state) => state.gl);
  const { shadowEvery, shadowSize } = settings;
  const remade = useRef(true);
  const painted = useRef<{ island: BlockyRuntime; composer: BlockyComposer } | null>(null);
  useEffect(() => {
    if (runtime === null) return undefined;
    runtime.env.setShadowSize(shadowSize);
    remade.current = true;
    return undefined;
  }, [runtime, shadowSize]);
  useEffect(() => {
    if (runtime === null) return undefined;
    activity.setPainter((delta) => {
      const target = composer.current;
      const showing = drawn.current ?? runtime;
      if (target === null) return;
      if (needsScene(painted.current, showing, target)) {
        // Another island's scene (a flight's swap) or a new composer (the quality step): the scene is set again and its shadow map is drawn at once, at the tier's size.
        painted.current = { island: showing, composer: target };
        target.setScene(showing.scene);
        showing.env.setShadowSize(shadowSize);
        remade.current = true;
      }
      gl.shadowMap.needsUpdate = remade.current || showing.time.frame % shadowEvery === 0;
      remade.current = false;
      gl.info.reset();
      target.applyNight(showing.env.env.night);
      target.render(delta);
    });
    return () => activity.setPainter(null);
  }, [runtime, drawn, activity, composer, gl, shadowEvery, shadowSize]);
}

/** Frames hold until the island is built; then smoke, water and petals ask for ambient frames unless held still. */
function useActivitySignals(runtime: BlockyRuntime | null, activity: SceneActivity, ambient: boolean): void {
  useLayoutEffect(() => (runtime === null ? activity.hold() : undefined), [activity, runtime]);
  useEffect(() => {
    if (runtime === null) return undefined;
    activity.setAmbient(ambient);
    return () => {
      activity.setAmbient(false);
      activity.setCameraMoving(false);
      activity.setBossyMoving(false);
    };
  }, [runtime, activity, ambient]);
}

function useRuntimeCallbacks(runtime: BlockyRuntime | null, onRuntime: BlockyIslandProps["onRuntime"], onReady: BlockyIslandProps["onReady"]): void {
  useEffect(() => {
    if (runtime === null) return undefined;
    onRuntime?.(runtime);
    onReady?.(true);
    return () => {
      onRuntime?.(null);
      onReady?.(false);
    };
  }, [runtime, onRuntime, onReady]);
}


/**
 * The approved block island inside the one R3F canvas (brief-world-w6 item 8): built in the island worker,
 * lit, fogged and post-processed like the sample, framed by the sample's rig with the kit's reserve kept clear.
 */
/** "Bossy flies in" (order fly-in): its 3D loads only when a sign is up. */
const LazyFlyIn = lazy(() => import("./FlyInLayer"));

export function BlockyIsland(props: BlockyIslandProps): ReactElement | null {
  const { islandId, activity, reducedMotion, reserve, reserveTop = 0, reserveBottom = 0, reserveLeft = 0, lesson = null, plot, clock = null, replyPassed = false, callReply = false, reply = null, cameraRequest = null, fieldView = false, lessonField = false, askedTiles = null, wrongTiles = null, sky = null, mapAware = false, mapView: onMap = false, instantView = false, frozen = false, onRuntime, onReady } = props;
  const mapShown = mapAware && onMap;
  const flySign = useFlyIn((state) => state.sign !== null);
  // The whole island is in view while the sign is up (the camera goes back, the card's side of the picture is free).
  const flyWhole = useFlyIn((state) => state.sign !== null && state.phase === "in");
  const flyView = useRef(0);
  const wonFor = useRef<ReplayClock | null>(null);
  const [tracker] = useState(createRunShownTracker);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useBlockyCamera();
  useBlockyRenderer();
  useInputWake();
  const { settings } = useRenderSettings();
  const composer = useComposer(camera, settings);
  // On the map the signs cover the bottom of the window and nothing else: the island is framed above them.
  // While the loading page holds the camera at its pose, the lesson view's reserve (the card's side) waits: the picture and the live island lie exactly on each other; it slides in with the flight.
  useSyncExternalStore(subscribeLoading, loadingVersion, loadingVersion);
  const holdZero = (poseHold() !== null && readLoading().flight === 0) || flyWhole;
  const wantReserve = mapShown ? { top: SKY_BAND_PX, right: 0, bottom: SIGN_AREA_PX, left: 0 } : holdZero ? { top: 0, right: 0, bottom: 0, left: 0 } : { top: reserveTop, right: reserve, bottom: reserveBottom, left: reserveLeft };
  const live = useRef({ plot, instantView: instantView || mapShown, fieldView: fieldView && !mapShown, lesson: mapShown ? null : lesson, reserve: wantReserve });
  useLayoutEffect(() => {
    live.current = { plot, instantView: instantView || mapShown, fieldView: fieldView && !mapShown, lesson: mapShown ? null : lesson, reserve: wantReserve };
  });
  // Read when the island is built (the world code loads first), so a plot or a reserve that arrived meanwhile is the one it opens with.
  const [start] = useState<RuntimeStart>(() => ({
    get plot() {
      return live.current.plot;
    },
    get instantView() {
      return live.current.instantView;
    },
    get fieldView() {
      return live.current.fieldView;
    },
    get lesson() {
      return live.current.lesson;
    },
    get reserve() {
      return live.current.reserve;
    },
  }));
  const cache = useRuntimeCache(camera, start, reducedMotion, mapAware);
  const runtime = useRuntime(cache, islandId);
  // During a flight the next island is built beside this one, from the same cache (at most 2 worlds, only while it lasts).
  const flightTo = useMapView((state) => (state.phase === "flying" ? state.to : null));
  // During a flight the next island is built beside this one (inside the clouds); at rest nothing else is built.
  const target = useRuntime(cache, mapAware && onMap && flightTo !== islandId ? flightTo : null);
  const drawn = useRef<BlockyRuntime | null>(null);
  const [director] = useState<MapDirector | null>(() => (mapAware ? createMapDirector(camera) : null));
  useEffect(() => () => director?.dispose(), [director]);
  // The daily goal sun stands behind whichever island is drawn on the map (components/world/mapfly/dailySun.ts).
  const [sunRig] = useState<SunRig | null>(() => (mapAware ? createSunRig() : null));
  useEffect(() => () => sunRig?.dispose(), [sunRig]);
  const gl = useThree((state) => state.gl);
  const directorInput = useRef<MutableDirectorInput | null>(null);
  useEffect(() => (director === null ? undefined : installMapHands(director, invalidate, gl)), [director, invalidate, gl]);
  useEffect(() => (director === null ? undefined : director.listen(gl.domElement, invalidate)), [director, invalidate, gl]);
  useEffect(() => installShotHand(gl, camera, () => ({ runtime, composer: composer.current })), [gl, camera, runtime, composer]);
  useBlockyPainter(runtime, drawn, activity, composer, settings);
  const mapState = useCallback(() => director?.state ?? null, [director]);
  useFrameWatch(runtime, activity, mapState);
  useActivitySignals(runtime, activity, !reducedMotion && !frozen);
  useRuntimeCallbacks(runtime, onRuntime, onReady);
  useEffect(() => runtime?.rig.resize(size.width, size.height), [runtime, size.width, size.height]);
  useEffect(() => target?.rig.resize(size.width, size.height), [target, size.width, size.height]);
  useEffect(() => runtime?.rig.setReserve({ top: wantReserve.top, right: wantReserve.right, bottom: wantReserve.bottom }), [runtime, wantReserve.top, wantReserve.right, wantReserve.bottom]);
  const lessonWidth = lesson?.width ?? 0;
  const lessonHeight = lesson?.height ?? 0;
  // Before holdField: the strip's tiles are what the field close-up frames.
  useEffect(() => {
    runtime?.holdStrip(!mapShown && lessonWidth > 0 && lessonHeight > 0 ? { width: lessonWidth, height: lessonHeight } : null);
    invalidate();
  }, [runtime, lessonWidth, lessonHeight, mapShown, invalidate]);
  useEffect(() => {
    runtime?.holdField(fieldView && !mapShown);
    invalidate();
  }, [runtime, fieldView, mapShown, invalidate]);
  // The field looks (fieldLooks.ts): the numbers on the field in use, the frames on the asked tiles, the marks on the missed ones.
  const inUse = fieldInUse(islandId, fieldView && !mapShown, lessonField && !mapShown);
  const resting = clock === null || clock.frameCount === 0;
  const standing = lesson?.crops ?? null;
  useEffect(() => {
    runtime?.looks({ inUse, asked: askedTiles, wrong: wrongTiles, resting, standing, run: clock });
    invalidate();
  }, [runtime, inUse, askedTiles, wrongTiles, resting, standing, clock, invalidate]);
  // A database task's picture (the screen writes it): the island's floor draws it and asks for frames while it plays.
  const sqlView = useSqlStage((state) => state.view);
  const reducedRef = useRef(reducedMotion);
  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);
  useEffect(() => {
    if (runtime === null) return;
    runtime.showSql(sqlView, reducedRef.current);
    invalidate();
  }, [runtime, sqlView, invalidate]);
  // The small win of a right answer in a lesson step (the screen fires it with RIGHT): a hop and sparkles; none (cleared) stops it.
  const stepWin = useStepWin((state) => state.win);
  useEffect(() => {
    if (runtime === null || mapShown) return;
    runtime.smallWin(stepWin);
    invalidate();
  }, [runtime, stepWin, mapShown, invalidate]);
  // The map keeps every island in its own light: the player's Sky popover belongs to the island's page.
  useIslandFrames(runtime, invalidate, { cameraRequest, sky: mapShown ? null : sky, clock, reduced: reducedMotion });
  // A flight, a blend or a wish wakes the frame loop.
  useEffect(() => (mapAware ? useMapView.subscribe(() => invalidate()) : undefined), [mapAware, invalidate]);
  useFrame((_, delta) => {
    if (runtime === null) return;
    const step = frozen ? 0 : Math.min(Math.max(delta, 0), MAX_STEP_SECONDS);
    if (clock !== null) {
      runtime.syncReplay(clock, reducedMotion, callReply, reply);
      // The ending waits until the island has shown what the code did (design.md change 7).
      const shown = tracker.update(clock, runtime.stageBusy, reducedMotion, runtime.time.t);
      if (shown && winDue(clock, replyPassed, wonFor.current)) {
        wonFor.current = clock;
        runtime.win(reducedMotion);
      }
    }
    if (director === null) {
      runtime.tick(step);
      activity.setCameraMoving(!frozen && (runtime.rig.busy || runtime.rig.userActive));
    } else {
      // One input object for the life of the director, written in place every frame (nothing is made per frame).
      const input = (directorInput.current ??= {
        mapView: false,
        hold: null,
        reduced: false,
        width: 0,
        height: 0,
        shown: null,
        target: null,
        tick: (rt, dt) => rt.tick(dt),
        compile: (object, scene) => composer.current?.withInput(() => void gl.compileAsync(object, camera, scene)),
      });
      input.mapView = onMap;
      // Bossy's moment: the camera eases back to the island's whole view (the loading pose) and returns; the picture's hold otherwise.
      const flyGoal = flyWhole ? 1 : 0;
      flyView.current = reducedMotion ? flyGoal : flyView.current + Math.sign(flyGoal - flyView.current) * Math.min(Math.abs(flyGoal - flyView.current), step / 1.0);
      if (flyView.current !== flyGoal) invalidate();
      input.hold = poseHold() ?? (flyView.current > 0 ? 1 - flyView.current : null);
      input.reduced = reducedMotion;
      input.width = size.width;
      input.height = size.height;
      input.shown = runtime;
      input.target = target;
      const frame = director.frame(step, input);
      drawn.current = frame.drawn;
      if (frame.drawn !== null && useTitleHold.getState().image !== null) useTitleHold.getState().release();
      const live = frame.drawn ?? runtime;
      const mapPhase = useMapView.getState().phase;
      sunRig?.frame(live.scene, camera, size.width, size.height, step, onMap && (mapPhase === "here" || mapPhase === "opening"), reducedMotion);
      activity.setCameraMoving(!frozen && (frame.moving || live.rig.busy || live.rig.userActive || (sunRig?.busy ?? false)));
    }
    activity.setBossyMoving(!frozen && (runtime.demoRunning || runtime.animating));
  });
  if (runtime === null || mapShown) return null;
  return (
    <>
      {/* The player's own farm (/farm) stands in the running Home Farm world while its page holds a port (lib/stores/farmStage.ts). */}
      {islandId === "home-farm" && <FarmInWorld activity={activity} scene={runtime.scene} camera={camera} bossy={runtime.world.bossy} audio={runtime.audio} />}
      {flySign && (
        <Suspense fallback={null}>
          <LazyFlyIn runtime={runtime} camera={camera} activity={activity} reduced={reducedMotion} />
        </Suspense>
      )}
    </>
  );
}
