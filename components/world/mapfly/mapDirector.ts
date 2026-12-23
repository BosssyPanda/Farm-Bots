/**
 * The world map's director (the owner's pick of 22 Dec 2026, "Fly island to island"): it decides which island's scene is
 * drawn, owns the camera on the map (the close view with its drone shot, the 1.6 s blend to and from an island's own
 * page, the flights between 2 islands) and tells the store when an island has arrived. It runs each frame inside the
 * stage's frame loop, around the shown island's tick. It never builds an island: the stage hands it the runtimes.
 */
import { Color, Fog, PerspectiveCamera, ShaderMaterial, Vector3, type Light, type Mesh, type Object3D, type Scene } from "three";
import { heroPoseOf } from "@/components/world/blocky/shared/camera.mjs";
import type { BlockyRuntime } from "@/components/world/host/blockyRuntime";
import { blockySceneOf } from "@/components/world/islands/blockyScenes";
import { useMapView, type MapWay } from "@/lib/stores/mapView";
import { closeOrbit, createMapCam, type MapCam } from "./mapCam";
import { blendPose, clamp, copyPose, easeInOutCubic, lerp, makePose, orbitPose, readCamera, smooth, writeCamera, type Orbit } from "./camPose";
import type { CrateStage } from "@/lib/stores/mapView";
import { createCrateScene, type CrateScene } from "./crateScene";
import { createFlightBossy, type FlightBossy } from "./flightBossy";
import { FLIGHT_END } from "@/components/world/title/titleFrame";
import { useTitleHold } from "@/lib/stores/titleHold";
import { createClosedMist, MIST_FOG, type ClosedMist } from "./closedMist";
import { createFlightFx, type FlightFx } from "./flightFx";
import { collectFitPoints, fitClose, measureIsland, projectBounds, type FitPoints, type Measured } from "./mapFit";
import { beginFlight, type FlightRun, type FlightStep } from "./flights";

/** The camera's move between the map and an island's own page, in seconds (the brief). */
export const PAGE_BLEND_SECONDS = 1.6;
/** The first sight of the map: the island comes out of the cloud over this long. */
const REVEAL_SECONDS = 1.7;
/** The map opening out of the title's flight: the camera starts where the flight ended and rises to the close view (no mist, no far start). */
const TITLE_REVEAL_SECONDS = 1.6;
const FADE_SECONDS = 0.1;
/** The fog a flight's cover pulls the island's own fog to. */
const COVER_FOG = Object.freeze({ near: 12, far: 140 });
const WHITE = new Color(0xffffff);
const RIG_FOV = 30;

export interface DirectorInput {
  /** The stage shows the map (not an island's page). */
  readonly mapView: boolean;
  /** The island's loading page holds the camera at the picture's pose (loadingOrbit): null when free, else how far (0 to 1) the flight from that pose to the lesson view has gone. */
  readonly hold: number | null;
  readonly reduced: boolean;
  readonly width: number;
  readonly height: number;
  /** The runtime of the store's `at` island, once built. */
  readonly shown: BlockyRuntime | null;
  /** The runtime of the flight's target, once built. */
  readonly target: BlockyRuntime | null;
  /** Compiles an object's shaders for this scene without stopping the frame (the flights' materials, ahead of the first take-off). */
  readonly compile?: (object: Object3D, scene: Scene) => void;
  /** Advances one island's world by dt (the stage's tick, with its step limit). */
  readonly tick: (runtime: BlockyRuntime, dt: number) => void;
}

/** The same input every frame, written in place by the host (no object or closure is made per frame). */
export type MutableDirectorInput = { -readonly [K in keyof DirectorInput]: DirectorInput[K] };

export interface DirectorFrame {
  /** Whose scene is drawn this frame; null: nothing is ready yet. */
  readonly drawn: BlockyRuntime | null;
  /** The picture changes by itself (a flight, a blend, the drone shot): the stage draws at the display's rate. */
  readonly moving: boolean;
}

type Stage = "idle" | "reveal" | "out" | "in" | "fade-out" | "fade-in";

export interface MapDirector {
  frame(dt: number, input: DirectorInput): DirectorFrame;
  /** The canvas's pointer events belong to the map camera while an island is shown on the map (a drag turns it). */
  listen(canvas: HTMLCanvasElement, wake: () => void): () => void;
  /** Dev pictures: holds the running flight at this second since take-off (null lets it go on). The world's clock stands still. */
  hold(seconds: number | null): void;
  /** Dev pictures: the next island is held back this many seconds after the earliest time it could have been swapped in (null: no delay). */
  late(seconds: number | null): void;
  /** Picture tools: the shown island's land measured on the window through the camera as it stands (null before an island is drawn). */
  measure(width: number, height: number): Measured | null;
  readonly state: { readonly stage: Stage; readonly flightSeconds: number; readonly blend: number; readonly drawn: string | null };
  dispose(): void;
}

/** An island's close view for this window. */
const closeMemo = new WeakMap<BlockyRuntime, { width: number; height: number; orbit: Orbit }>();
const fitPoints = new WeakMap<BlockyRuntime, FitPoints | null>();

/** The island's silhouette points, taken once from its built scene (null: the scene has no land to measure). */
function pointsOf(runtime: BlockyRuntime): FitPoints | null {
  let points = fitPoints.get(runtime);
  if (points === undefined) {
    points = collectFitPoints(runtime.scene);
    fitPoints.set(runtime, points);
  }
  return points;
}

/** How the close views were made, for the picture tools: "fitted" from the island's own points, or "span" from the hero pose's number alone (an island whose scene shows no land). */
const tipCuts: Record<string, boolean> = {};
const fills: Record<string, number> = {};
export const closeHow: Record<string, "fitted" | "span"> = {};

function closeOf(runtime: BlockyRuntime, width: number, height: number): Orbit {
  // Made once per island and window size, then reused (it is asked for every frame of an arrival); nobody changes the returned orbit.
  const memo = closeMemo.get(runtime);
  if (memo !== undefined && memo.width === width && memo.height === height) return memo.orbit;
  const hero = heroPoseOf(blockySceneOf(runtime.islandId).camera);
  const points = pointsOf(runtime);
  closeHow[runtime.islandId] = points === null ? "span" : "fitted";
  let orbit: Orbit;
  if (points === null) orbit = closeOrbit(hero, width, height);
  else {
    const fit = fitClose(points, hero, width, height);
    orbit = fit.orbit;
    tipCuts[runtime.islandId] = fit.tipCut;
    fills[runtime.islandId] = fit.fill;
  }
  closeMemo.set(runtime, { width, height, orbit });
  return orbit;
}

/** The window the loading pictures are made at; the live camera hands over from the same orbit, so only the crop differs with the window (the picture scales with its height). */
export const LOADING_REF = Object.freeze({ width: 1536, height: 960 });
export const LOADING_FOV = RIG_FOV;
/** The orbit of an island's loading picture (its close view at the reference window); nobody changes the returned orbit. */
export const LOADING_BACK = 1.3;
export const loadingOrbit = (runtime: BlockyRuntime): Orbit => {
  const close = closeOf(runtime, LOADING_REF.width, LOADING_REF.height);
  return { ...close, distance: close.distance * LOADING_BACK };
};

const tintOf = (out: Color, runtime: BlockyRuntime): Color => out.copy(runtime.env.env.fog).lerp(WHITE, 0.5 - 0.3 * runtime.env.env.night);

export function createMapDirector(camera: PerspectiveCamera): MapDirector {
  const cam: MapCam = createMapCam();
  const fx: FlightFx = createFlightFx();
  const mist: ClosedMist = createClosedMist();
  const mistColor = new Color();
  let revealTitle = false;
  /** The title's picture is held and the island is not Home Farm: it comes out of the cloud whiteout in its own close view (no far start). */
  let revealHold = false;
  const titlePose = makePose();
  const baseMapPose = makePose();
  {
    const view = new PerspectiveCamera();
    view.position.set(...FLIGHT_END.position);
    view.lookAt(...FLIGHT_END.target);
    view.updateMatrixWorld();
    readCamera(titlePose, view);
    titlePose.fov = FLIGHT_END.fov;
  }
  const DOME_COLOURS = ["uTop", "uHorizon", "uMid", "uDeep", "uGlow", "uBelow"] as const;
  const domes = new WeakMap<BlockyRuntime, ShaderMaterial | null>();
  function domeOf(runtime: BlockyRuntime): ShaderMaterial | null {
    let found = domes.get(runtime);
    if (found === undefined) {
      found = null;
      runtime.scene.traverse((o) => {
        const m = (o as Mesh).material;
        if (found === null && m instanceof ShaderMaterial && m.uniforms.uHorizon !== undefined && m.uniforms.uBelow !== undefined) found = m;
      });
      domes.set(runtime, found);
    }
    return found;
  }
  const rigPose = makePose();
  const mapPose = makePose();
  const finalPose = makePose();
  const coverColor = new Color();
  const midTop = new Color();
  const midHorizon = new Color();
  const fromTop = new Color();
  const fromHorizon = new Color();
  const toTop = new Color();
  const toHorizon = new Color();
  const pivotTop = new Color();
  const glowTint = new Color();
  const MOON_GLOW = new Color(0xcfe0ff);
  const GOLD_GLOW = new Color(1.0, 0.82, 0.5);
  const pivotHorizon = new Color();
  const skyTop = new Color();
  const skyHorizon = new Color();
  const closeTarget = new Vector3();
  const forward = new Vector3(0, 0, -1);
  let current: BlockyRuntime | null = null;
  let boundTo: string | null = null;
  let boundW = 0;
  let boundH = 0;
  let stage: Stage = "idle";
  let blend = 0;
  let stageTime = 0;
  let flight: FlightRun | null = null;
  let flightSeconds = 0;
  let flightWay: MapWay = 1;
  let flightFrom: Orbit | null = null;
  let fromBossy: Vector3 | null = null;
  let last: FlightStep | null = null;
  let held: number | null = null;
  let heldDone: number | null = null;
  let lateBy: number | null = null;
  let waited = 0;
  let hiddenScene: Scene | null = null;
  const hiddenKids: Object3D[] = [];
  let revealPending = false;
  let freshFx = false;
  const known = new WeakSet<BlockyRuntime>();
  let pilot: FlightBossy | null = null;
  const crate: CrateScene = createCrateScene();
  const crateTop = new Vector3();
  let crateHopped = false;
  let crateApplied: CrateStage = "none";
  let cheerSeen = useMapView.getState().cheer.n;
  let cheerLeft = 0;
  let cheerOn: BlockyRuntime | null = null;
  const bossyHidden = new Set<BlockyRuntime>();
  let pilotOn = false;
  let warmStep = 0;
  let loadBound: BlockyRuntime | null = null;
  let warmWait = 0;

  function bind(runtime: BlockyRuntime, width: number, height: number): void {
    cam.reset(closeOf(runtime, width, height));
    boundTo = runtime.islandId;
    boundW = width;
    boundH = height;
  }

  function prepareTarget(target: BlockyRuntime | null): void {
    if (target === null || known.has(target)) return;
    known.add(target);
    target.rig.setInput(false);
  }

  function beginRun(): void {
    flight = beginFlight({ way: flightWay, from: { ...(flightFrom ?? cam.orbit) }, bossyAt: fromBossy });
    midTop.set(flight.mid.top);
    midHorizon.set(flight.mid.horizon);
    pilotOn = flight.pilot;
    flightSeconds = 0;
    waited = 0;
    last = null;
    freshFx = true;
  }

  /** Once the cover is whole, nothing of the old island (its sky dome, ground, clouds) may show through it: its scene keeps only the lights and the flight's own things. */
  function hideOld(scene: Scene): void {
    if (hiddenScene === scene) return;
    restoreOld();
    hiddenScene = scene;
    for (const child of scene.children) {
      if (child === fx.root || child === pilot?.root || (child as Light).isLight || !child.visible) continue;
      child.visible = false;
      hiddenKids.push(child);
    }
  }

  function restoreOld(): void {
    for (const child of hiddenKids) child.visible = true;
    hiddenKids.length = 0;
    hiddenScene = null;
  }

  function startFlight(to: string, way: MapWay, drawn: BlockyRuntime): void {
    void to;
    flightWay = way;
    flightFrom = { ...cam.orbit };
    fromTop.copy(drawn.env.env.skyTop);
    fromHorizon.copy(drawn.env.env.skyHorizon);
    fromBossy = drawn.world.bossy.position.clone();
    beginRun();
    if (pilotOn) hideBossy(drawn);
    stage = "out";
    stageTime = 0;
    fx.attach(drawn.scene);
  }

  function hideBossy(runtime: BlockyRuntime): void {
    runtime.world.bossy.root.visible = false;
    bossyHidden.add(runtime);
    pilot ??= createFlightBossy();
  }

  function showBossies(): void {
    for (const runtime of bossyHidden) runtime.world.bossy.root.visible = true;
    bossyHidden.clear();
    pilot?.hide();
    pilot?.detach();
  }

  function endFlight(): void {
    restoreOld();
    showBossies();
    flight = null;
    last = null;
    flightFrom = null;
    held = null;
    heldDone = null;
    fx.hide();
    fx.detach();
    stage = "idle";
    stageTime = 0;
  }

  function swapTo(next: BlockyRuntime): void {
    restoreOld();
    fx.detach();
    current = next;
    boundTo = null;
    fx.attach(next.scene);
    if (pilotOn) {
      hideBossy(next);
      pilot?.detach();
    }
    stage = "in";
    stageTime = 0;
  }

  /** Puts the cover into the island's own fog: the clouds and the swap hide inside it. */
  function coverFog(runtime: BlockyRuntime, k: number, color: Color): void {
    const fog = runtime.scene.fog;
    if (!(fog instanceof Fog) || k <= 0) return;
    fog.color.lerp(color, k);
    fog.near = lerp(fog.near, COVER_FOG.near, k);
    fog.far = lerp(fog.far, COVER_FOG.far, k);
  }

  return {
    listen(canvas, wake) {
      return cam.listen(canvas, wake, () => stage === "idle" && blend > 0.9 && useMapView.getState().phase === "here");
    },
    late(seconds) {
      lateBy = seconds;
    },
    measure(width, height) {
      if (current === null) return null;
      const measured = measureIsland(current.scene, camera, width, height);
      const points = pointsOf(current);
      if (measured === null || points === null) return measured;
      // What the solver predicted for the orbit the camera stands on: the two must agree.
      const predicted = projectBounds(points.land, closeOf(current, width, height), width, height, { minX: 0, maxX: 0, minY: 0, maxY: 0 });
      return { ...measured, tipCut: tipCuts[current.islandId] === true, fitFill: fills[current.islandId], predicted, orbit: { ...closeOf(current, width, height) }, points: points.count } as Measured;
    },
    hold(seconds) {
      held = seconds;
      heldDone = null;
    },
    get state() {
      return { stage, flightSeconds, blend, drawn: current?.islandId ?? null };
    },
    frame(dtRaw, input) {
      const dt = held !== null ? 0 : dtRaw;
      const { mapView, reduced, width, height } = input;
      const state = useMapView.getState();
      prepareTarget(input.target);

      // Which island is on screen: the one the store stands on, until a flight has swapped it for the next.
      const flying = stage === "out" || stage === "in" || stage === "fade-out" || stage === "fade-in";
      if (flying && !mapView) endFlight();
      if (stage !== "out" && stage !== "in" && stage !== "fade-out" && stage !== "fade-in") {
        const shown = input.shown;
        if (shown !== null && (current === null || current.islandId !== shown.islandId)) {
          if (current !== null) fx.detach();
          current = shown;
          boundTo = null;
          revealPending = mapView && current !== null && !known.has(shown);
          known.add(shown);
          if (!revealPending) blend = 0;
        }
      }
      const drawn = current;
      if (drawn === null) return { drawn: null, moving: false };
      drawn.rig.setInput(!mapView);
      // Signal Lighthouse: its beam softens when it points at the map's camera (the world reads this flag).
      const lamp = (drawn.world as unknown as { beam?: { mapFade?: boolean } }).beam;
      if (lamp !== undefined) lamp.mapFade = mapView;
      if (boundTo !== drawn.islandId) bind(drawn, width, height);
      else if (stage === "idle" && input.hold === null && (boundW !== width || boundH !== height)) {
        // The window was resized while nothing flies: the camera stands at the new close distance.
        cam.refit(closeOf(drawn, width, height));
        boundW = width;
        boundH = height;
      }
      // The island's loading page: the camera stands at the picture's pose (the same orbit at every window size, only the crop differs), then flies to the lesson view.
      if (input.hold !== null && loadBound !== drawn) {
        cam.reset(loadingOrbit(drawn));
        loadBound = drawn;
      }
      input.tick(drawn, dt);

      // The page blend: toward the map (1) or toward the island's own page (0).
      const wantMap = mapView && state.phase !== "entering" ? 1 : 0;
      if (input.hold !== null) blend = 1 - input.hold;
      else if (dt > 0) blend = reduced ? wantMap : clamp(blend + Math.sign(wantMap - blend) * (dt / PAGE_BLEND_SECONDS), Math.min(blend, wantMap), Math.max(blend, wantMap));
      else if (held !== null) blend = 1;

      // Right after the first island is ready, the flights' shaders compile in idle moments (0.4 s apart), so no frame of the first flight has to.
      if (input.compile !== undefined && mapView && stage === "idle" && blend >= 1 && state.phase === "here" && warmStep < 2 && !reduced) {
        warmWait += dtRaw;
        if (warmWait > 0.4) {
          warmWait = 0;
          if (warmStep === 0) input.compile(fx.root, drawn.scene);
          else {
            pilot ??= createFlightBossy();
            input.compile(pilot.root, drawn.scene);
          }
          warmStep += 1;
        }
      }

      // Take-off, or the first sight.
      if (mapView && stage === "idle" && state.phase === "flying" && state.to !== null && blend >= 0.999) {
        if (reduced) {
          stage = "fade-out";
          stageTime = 0;
        } else startFlight(state.to, state.way, drawn);
      }
      if (held !== null) revealPending = false;
      if (mapView && stage === "idle" && revealPending) {
        stage = "reveal";
        const holding = useTitleHold.getState().image !== null && !reduced;
        revealTitle = holding && drawn.islandId === "home-farm";
        revealHold = holding && !revealTitle;
        stageTime = 0;
        blend = 1;
        revealPending = false;
      }

      cam.update(dt, !reduced && stage === "idle" && mapView);
      let moving = !reduced && mapView && stage === "idle";
      let step: FlightStep | null = null;
      let cover = 0;
      let size = 1;

      if (stage === "out" && flight !== null) {
        if (held !== null && heldDone !== held) {
          // Pictures: the first half is simulated again in small steps up to the held second.
          beginRun();
          const to = Math.min(held, flight.outMinimum);
          while (flightSeconds + 1e-6 < to) {
            const h = Math.min(1 / 60, to - flightSeconds);
            flightSeconds += h;
            last = flight.out(h);
          }
          heldDone = held;
        } else if (held === null) {
          // Whole cover and the next island not here yet: the camera stops travelling away and the cloud goes on in steady colours.
          const target = input.target;
          const here = target !== null && state.to === target.islandId;
          const parked = last !== null && flightSeconds >= flight.outMinimum && last.cover >= 0.985 && !(here && (lateBy === null || waited >= lateBy));
          if (parked) waited += dt;
          else {
            flightSeconds += dt;
            last = flight.out(dt);
          }
        }
        step = last;
        cover = step?.cover ?? 0;
        const next = input.target;
        const ready = next !== null && state.to === next.islandId && (lateBy === null || held !== null || waited >= lateBy);
        const settled = held === null || held > flight.outMinimum;
        if (ready && next !== null && flightSeconds >= flight.outMinimum && cover >= 0.985 && settled) swapTo(next);
        else if (cover >= 0.97) hideOld((current ?? drawn).scene);
        moving = true;
      } else if (stage === "fade-out") {
        stageTime += dt;
        cover = smooth(stageTime / FADE_SECONDS);
        const next = input.target;
        if (cover >= 1 && next !== null && state.to === next.islandId) {
          current = next;
          boundTo = null;
          stage = "fade-in";
          stageTime = 0;
        }
        moving = true;
      } else if (stage === "fade-in") {
        stageTime += dt;
        cover = 1 - smooth(stageTime / FADE_SECONDS);
        if (cover <= 0) {
          stage = "idle";
          state.arrived();
        }
        moving = true;
      } else if (stage === "reveal") {
        stageTime += dt;
        const u = reduced ? 1 : clamp(stageTime / (revealTitle ? TITLE_REVEAL_SECONDS : REVEAL_SECONDS), 0, 1);
        cover = revealTitle ? 0 : 1 - smooth(u / 0.9);
        moving = true;
        if (u >= 1) stage = "idle";
      }
      let arrivedNow = false;
      let inSeconds = 0;
      if (stage === "in" && flight !== null) {
        const close = closeOf(current ?? drawn, width, height);
        const seconds = held !== null ? Math.max(0, held - flight.outMinimum) : (stageTime += dt);
        inSeconds = seconds;
        const arrival = flight.arrive(seconds, close, { bossyAt: (current ?? drawn).world.bossy.position });
        step = arrival;
        cover = arrival.cover;
        size = arrival.size;
        moving = true;
        if (arrival.done && held === null) {
          cam.reset(close);
          arrivedNow = true;
        }
      }

      // The camera: the island rig's pose (it has just been written), the map's, or the flight's.
      const showing = current ?? drawn;
      // A new island has opened on the chain: Bossy cheers on it, once the map stands there (about 2.6 s).
      if (mapView && state.cheer.n !== cheerSeen && stage === "idle" && state.phase === "here" && showing.islandId === state.cheer.id) {
        cheerSeen = state.cheer.n;
        showing.world.bossy.cheer(true);
        cheerLeft = 2.6;
        cheerOn = showing;
      }
      // The surprise crate: lands on Home Farm's island while the map stands there, and is lifted off when the player leaves.
      if (mapView && showing.islandId === "home-farm" && state.phase === "here" && stage === "idle") {
        crate.attach(showing.scene, showing.world.bossy.position);
        const want = state.crate.stage;
        if (want !== crateApplied) {
          crate.set(want, state.crate.decor, reduced);
          crateApplied = want;
        }
        crate.update(dt, showing.time.t);
        if (want === "fall" && !crateHopped && state.crate.spot === null) {
          crateHopped = true;
          showing.world.bossy.cheer(true);
          cheerLeft = 2.2;
          cheerOn = showing;
        }
        if (want === "none") crateHopped = false;
        if (want === "fall" && crate.stage === "wait") state.crateLanded();
        const top = want === "wait" ? crate.topOf(crateTop) : null;
        if (top === null) state.crateSpot(null);
        else {
          top.project(camera);
          state.crateSpot({ x: Math.round((top.x * 0.5 + 0.5) * width), y: Math.round((-top.y * 0.5 + 0.5) * height) });
        }
        if (crate.busy) moving = true;
      } else {
        crate.set("none", null, true);
        crate.detach();
        crateApplied = "none";
      }
      if (cheerLeft > 0) {
        cheerLeft -= dt;
        if (cheerLeft <= 0 && cheerOn !== null) {
          cheerOn.world.bossy.cheer(false);
          cheerOn = null;
        }
      }
      // A closed island on the map: thick mist, and a slow ring of block clouds round it.
      if (mapView && (state.closed as ReadonlyArray<string>).includes(showing.islandId)) {
        const fog = showing.scene.fog;
        if (fog instanceof Fog) {
          fog.color.lerp(tintOf(mistColor, showing), 0.9);
          fog.near = MIST_FOG.near;
          fog.far = MIST_FOG.far;
        }
        mist.attach(showing.scene);
        // The sky dome ignores fog: tint it to the mist so no purple band or hard edge shows above the floor.
        const dome = domeOf(showing);
        if (dome !== null && fog instanceof Fog) {
          for (const key of DOME_COLOURS) dome.uniforms[key]?.value.copy(fog.color);
        }
        const middle = closeOf(showing, width, height);
        mist.update(reduced ? 0 : dt, middle.tx, middle.ty, middle.tz);
      } else mist.detach();
      readCamera(rigPose, camera);
      rigPose.fov = RIG_FOV;
      if (step !== null) copyPose(finalPose, step.pose);
      else {
        orbitPose(mapPose, cam.orbit, RIG_FOV);
        if (stage === "reveal" && !reduced && revealTitle) {
          const rise = easeInOutCubic(clamp(stageTime / TITLE_REVEAL_SECONDS, 0, 1));
          copyPose(baseMapPose, mapPose);
          blendPose(mapPose, titlePose, baseMapPose, rise);
        } else if (stage === "reveal" && !reduced && !revealHold) {
          const lift = 1 - easeInOutCubic(clamp(stageTime / REVEAL_SECONDS, 0, 1));
          orbitPose(mapPose, { ...cam.orbit, distance: cam.orbit.distance * (1 + 0.6 * lift), azimuth: cam.orbit.azimuth - 0.55 * lift }, RIG_FOV + 14 * lift);
        }
        blendPose(finalPose, rigPose, mapPose, easeInOutCubic(blend));
      }
      if (blend > 0 || step !== null) writeCamera(camera, finalPose);
      if (blend > 0 && blend < 1) moving = true;

      // The cover and the clouds.
      if (cover > 0 || stage === "out" || stage === "in") {
        const flightOn = stage === "out" || stage === "in";
        let sky = 0;
        let glow = 0;
        let p = 0;
        if (stage === "out" && flight !== null) {
          const a = clamp(flightSeconds / flight.outMinimum, 0, 1);
          p = 0.5 * a;
          sky = smooth((flightSeconds - 0.1) / 0.5);
          glow = smooth((flightSeconds - 0.25) / 0.95) * flight.mid.glow;
        } else if (stage === "in" && flight !== null) {
          const u = clamp(inSeconds / flight.inSeconds, 0, 1);
          p = 0.5 + 0.5 * u;
          sky = 1 - smooth((u - 0.45) / 0.5);
          glow = (1 - smooth(u / 0.55)) * flight.mid.glow;
        }
        // The sky of the flight in full colour: the old island's, then gold-white, then the new island's; never grey.
        const toRuntime = stage === "in" ? showing : input.target;
        if (toRuntime !== null) {
          toTop.copy(toRuntime.env.env.skyTop);
          toHorizon.copy(toRuntime.env.env.skyHorizon);
        } else {
          toTop.copy(midTop);
          toHorizon.copy(midHorizon);
        }
        if (p < 0.5) {
          const k = smooth(p * 2);
          skyTop.copy(fromTop).lerp(midTop, k);
          skyHorizon.copy(fromHorizon).lerp(midHorizon, k);
        } else {
          // The new island's own sky stands before the island is first seen (cover 0.65 and lower). The way there goes through
          // near white by day, and through the new horizon's own light tone by night: never straight from gold to blue (grey).
          const j = smooth(clamp((1 - cover) / 0.35, 0, 1));
          const day = toTop.r * 0.3 + toTop.g * 0.59 + toTop.b * 0.11 > 0.45;
          if (day) pivotTop.setRGB(0.97, 0.97, 0.96);
          else pivotTop.copy(toHorizon);
          pivotHorizon.copy(day ? pivotTop : toHorizon);
          if (j < 0.5) {
            skyTop.copy(midTop).lerp(pivotTop, j * 2);
            skyHorizon.copy(midHorizon).lerp(pivotHorizon, j * 2);
          } else {
            skyTop.copy(pivotTop).lerp(toTop, j * 2 - 1);
            skyHorizon.copy(pivotHorizon).lerp(toHorizon, j * 2 - 1);
          }
        }
        // Arriving at a night island, the glow is a cool moon tone, not a warm sun on blue (that mixes to grey).
        glowTint.copy(GOLD_GLOW);
        if (stage === "in" && toTop.r * 0.3 + toTop.g * 0.59 + toTop.b * 0.11 <= 0.45) glowTint.lerp(MOON_GLOW, smooth(clamp((1 - cover) / 0.35, 0, 1)));
        if (flightOn) coverColor.copy(skyHorizon);
        else {
          tintOf(coverColor, drawn);
        }
        coverFog(showing, cover, coverColor);
        forward.set(0, 0, -1).applyQuaternion(finalPose.quat);
        const aim = step?.forward ?? forward;
        closeTarget.set(0, 0, 0);
        let spawnMax = 420;
        if (stage === "in") {
          const close = closeOf(showing, width, height);
          closeTarget.set(close.tx, close.ty, close.tz);
          spawnMax = finalPose.pos.distanceTo(closeTarget) - 25;
        }
        fx.attach(showing.scene);
        fx.update(
          dt,
          { camera: finalPose, forward: aim, speed: step?.speed ?? 0, spawnMax: flightOn ? spawnMax : 0, cover, coverColor, size: flightOn ? size : 0, skyTop, skyHorizon, sky, glow, glowColor: glowTint, half: stage === "in" ? "in" : "out", giants: flight?.giants ?? false },
          freshFx,
        );
        freshFx = false;
      } else fx.hide();

      if (pilotOn && pilot !== null && step?.bossy !== undefined && (stage === "out" || stage === "in")) {
        pilot.attach(showing.scene);
        pilot.update(dt, step.bossy, showing.env.env.lamps);
      }

      if (arrivedNow) {
        endFlight();
        blend = 1;
        state.arrived();
      } else if (mapView && stage === "idle" && blend >= 1 && state.phase === "opening" && !revealPending) state.arrived();
      return { drawn: showing, moving };
    },
    dispose() {
      restoreOld();
      showBossies();
      mist.dispose();
      crate.dispose();
      pilot?.dispose();
      fx.dispose();
    },
  };
}
