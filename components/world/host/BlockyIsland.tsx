"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { NoToneMapping, PerspectiveCamera } from "three";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import type { WrongTile } from "@/lib/runner/contract";
import type { PlotSize } from "@/lib/sim/types";
import { BLOCKY_CANVAS } from "./blockyCanvas";
import { createBlockyComposer, type BlockyComposer, type ComposerOptions } from "./blockyComposer";
import { buildBlockyRuntime, type BlockyRuntime, type BlockyThree, type RuntimeStart } from "./blockyRuntime";
import type { ReplayClock } from "./replayDriver";
import type { IslandPayload } from "./islandPayload";
import type { IslandReply } from "./islandScene";
import { createIslandWorkerClient, spawnIslandWorker, type IslandWorkerClient } from "./islandWorkerClient";
import { useWorldLease } from "./useWorldLease";
import { createWorldCache } from "./worldCache";
import type { CameraRequest } from "@/lib/stores/cockpit";
import type { SkyValues } from "@/lib/stores/sky";
import { useSqlStage } from "@/lib/stores/sqlStage";
import { winDue } from "./blockyVictory";
import { fieldInUse, type AskedTile } from "./fieldLooks";
import { createRunShownTracker } from "./runShown";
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
  /** A lesson step is open with this field: an island with a lesson strip stands it (lessonStrip.ts); null: none, or a challenge. */
  readonly lesson?: PlotSize | null;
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

/** Leases the island's running world from a per-canvas cache: built once, freed once, StrictMode included. */
function useRuntime(islandId: string, camera: PerspectiveCamera, start: RuntimeStart, reducedMotion: boolean): BlockyRuntime | null {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  // The island is built once (the cache keeps it until freed), but the motion setting can change while it stays
  // mounted: the runtime reads it through this ref (a getter), never as the value the build happened to see.
  const reducedNow = useRef(reducedMotion);
  useEffect(() => {
    reducedNow.current = reducedMotion;
  }, [reducedMotion]);
  const [first] = useState(() => ({
    three: {
      gl,
      scene,
      camera,
      get reducedMotion(): boolean {
        return reducedNow.current;
      },
    } satisfies BlockyThree,
    start,
  }));
  const [cache] = useState(() =>
    createWorldCache<BlockyRuntime>({
      build: (id) => buildBlockyRuntime(first.three, id, first.start, workerClient()),
      free: (runtime) => {
        runtime.free();
      },
    }),
  );
  const lease = useWorldLease(cache, islandId);
  if (lease.status === "error") throw lease.error;
  return lease.status === "ready" ? lease.world : null;
}

/**
 * Draws through the composer in place of the stage's plain render, refreshing shadows every `shadowEvery`
 * frames (every other frame on high), and at once when the shadow map was made again at another size.
 */
function useBlockyPainter(runtime: BlockyRuntime | null, activity: SceneActivity, composer: RefObject<BlockyComposer | null>, settings: RenderSettings): void {
  const gl = useThree((state) => state.gl);
  const { shadowEvery, shadowSize } = settings;
  const remade = useRef(true);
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
      if (target === null) return;
      gl.shadowMap.needsUpdate = remade.current || runtime.time.frame % shadowEvery === 0;
      remade.current = false;
      gl.info.reset();
      target.applyNight(runtime.env.env.night);
      target.render(delta);
    });
    return () => activity.setPainter(null);
  }, [runtime, activity, composer, gl, shadowEvery]);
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
export function BlockyIsland(props: BlockyIslandProps): null {
  const { islandId, activity, reducedMotion, reserve, reserveTop = 0, reserveBottom = 0, reserveLeft = 0, lesson = null, plot, clock = null, replyPassed = false, callReply = false, reply = null, cameraRequest = null, fieldView = false, lessonField = false, askedTiles = null, wrongTiles = null, sky = null, instantView = false, frozen = false, onRuntime, onReady } = props;
  const wonFor = useRef<ReplayClock | null>(null);
  const [tracker] = useState(createRunShownTracker);
  const size = useThree((state) => state.size);
  const invalidate = useThree((state) => state.invalidate);
  const camera = useBlockyCamera();
  useBlockyRenderer();
  useInputWake();
  const { settings } = useRenderSettings();
  const composer = useComposer(camera, settings);
  const live = useRef({ plot, instantView, fieldView, lesson, reserve: { top: reserveTop, right: reserve, bottom: reserveBottom, left: reserveLeft } });
  useLayoutEffect(() => {
    live.current = { plot, instantView, fieldView, lesson, reserve: { top: reserveTop, right: reserve, bottom: reserveBottom, left: reserveLeft } };
  }, [plot, instantView, fieldView, lesson, reserve, reserveTop, reserveBottom, reserveLeft]);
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
  const runtime = useRuntime(islandId, camera, start, reducedMotion);
  useBlockyPainter(runtime, activity, composer, settings);
  useFrameWatch(runtime, activity);
  useActivitySignals(runtime, activity, !reducedMotion && !frozen);
  useRuntimeCallbacks(runtime, onRuntime, onReady);
  useEffect(() => runtime?.rig.resize(size.width, size.height), [runtime, size.width, size.height]);
  useEffect(() => runtime?.rig.setReserve({ top: reserveTop, right: reserve, bottom: reserveBottom }), [runtime, reserve, reserveTop, reserveBottom, reserveLeft]);
  const lessonWidth = lesson?.width ?? 0;
  const lessonHeight = lesson?.height ?? 0;
  // Before holdField: the strip's tiles are what the field close-up frames.
  useEffect(() => {
    runtime?.holdStrip(lessonWidth > 0 && lessonHeight > 0 ? { width: lessonWidth, height: lessonHeight } : null);
    invalidate();
  }, [runtime, lessonWidth, lessonHeight, invalidate]);
  useEffect(() => {
    runtime?.holdField(fieldView);
    invalidate();
  }, [runtime, fieldView, invalidate]);
  // The field looks (fieldLooks.ts): the numbers on the field in use, the frames on the asked tiles, the marks on the missed ones.
  const inUse = fieldInUse(islandId, fieldView, lessonField);
  const resting = clock === null || clock.frameCount === 0;
  useEffect(() => {
    runtime?.looks({ inUse, asked: askedTiles, wrong: wrongTiles, resting });
    invalidate();
  }, [runtime, inUse, askedTiles, wrongTiles, resting, invalidate]);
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
  useIslandFrames(runtime, invalidate, { cameraRequest, sky, clock, reduced: reducedMotion });
  useFrame((_, delta) => {
    if (runtime === null) return;
    if (clock !== null) {
      runtime.syncReplay(clock, reducedMotion, callReply, reply);
      // The ending waits until the island has shown what the code did (design.md change 7).
      const shown = tracker.update(clock, runtime.stageBusy, reducedMotion, runtime.time.t);
      if (shown && winDue(clock, replyPassed, wonFor.current)) {
        wonFor.current = clock;
        runtime.win(reducedMotion);
      }
    }
    runtime.tick(frozen ? 0 : Math.min(Math.max(delta, 0), MAX_STEP_SECONDS));
    activity.setCameraMoving(!frozen && (runtime.rig.busy || runtime.rig.userActive));
    activity.setBossyMoving(!frozen && (runtime.demoRunning || runtime.animating));
  });
  return null;
}
