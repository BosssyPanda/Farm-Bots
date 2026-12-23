/**
 * The title's live scene: the game's own Home Farm world (built in the island worker, put together by home-farm's world
 * module) with the wooden block letters above it, in the golden evening light the founder picked on 22 Dec 2026. Birds,
 * vine sway, lantern flicker and the farm's own life run on their own; Bossy drops in and squashes the last letter with dust;
 * Play flies the camera down into the farm. It draws through the game's post stack and quality tiers, and the game's frame
 * watch takes a step down the tiers when frames stay slow (the automatic light mode). The loop stops while the tab is hidden.
 *
 * Loaded on its own, after the title page can be used (components/screens/title/TitleScreen.tsx): nothing on the page
 * imports this file statically. The first frame it draws is the still picture's frame, so the picture fades into it unseen.
 */
import {
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  Fog,
  type Material,
  type Object3D,
} from "three";
import type { Bossy } from "@/components/world/blocky/bossy.mjs";
import { blendEnv, makeEnv } from "@/components/world/blocky/shared/timeofday.mjs";
import { Particles, srgb } from "@/components/world/blocky/shared/fx.mjs";
import { Emitter, Timeline, Tweens, clamp, ease, mulberry32 } from "@/components/world/blocky/shared/util.mjs";
import type { BlockyWorld, WorldContext } from "@/components/world/blocky/world.mjs";
import { createBlockyComposer, type BlockyComposer } from "@/components/world/host/blockyComposer";
import { BLOCKY_CANVAS } from "@/components/world/host/blockyCanvas";
import { createBeatHandler, createFrameWatch, type FrameWatch } from "@/components/world/host/qualityWatch";
import { settingsFor, type RenderSettings } from "@/components/world/host/qualitySettings";
import type { IslandPayload } from "@/components/world/host/islandPayload";
import { createIslandWorkerClient, spawnIslandWorker } from "@/components/world/host/islandWorkerClient";
import { acquireWorldAudio } from "@/lib/audio/worldAudio";
import { HOME_FARM_SCENE } from "@/components/world/islands/home-farm/blockyScene";
import { lowerDetectedTier, selectEffectiveTier, useQualityStore } from "@/lib/stores/quality";
import { FLIGHT_END, FLIGHT_SECONDS, TITLE_VIEW, titleLens, titlePosition } from "./titleFrame";
import { LETTER_PX, TITLE_NAME, buildLetter } from "./titleLetters";

const DEG = Math.PI / 180;
/** A frame advances at most 50 ms, so a stalled tab does not jump the world (the game's host does the same). */
const MAX_STEP_SECONDS = 0.05;
/** Where the light comes from and how high: low over the left, so the letters' faces and their right edges catch it. */
const KEY = Object.freeze({ azimuth: -50, elevation: 20, box: 62, near: 10, far: 300, distance: 130 });
/** The world's own warm-up before the first picture, in fixed steps, so the still and the live scene start from one state. */
const WARM_UP = Object.freeze({ ticks: 90, dt: 1 / 30, from: 25 });
/** Seconds after the first live frame when Bossy starts to drop in, and how long he takes (standing name; with the fall he comes later, as in the picked film). */
const DROP_AT = 1.1;
const DROP_SECONDS = 1.3;
const FALL_DROP_AT = 0.9;
const FALL_DROP_SECONDS = 1.2;
/** The fall of the 12 letters (owner's pick "Drop"): letter k starts at LETTER_START + k * LETTER_GAP, falls LETTER_FALL seconds from LETTER_HEIGHT m up, then squashes and settles. */
const LETTER_START = 0.15;
const LETTER_GAP = 0.09;
const LETTER_FALL = 0.42;
const LETTER_HEIGHT = 26;
/** The picture fades into the live view over 0.6 s (title.module.css .canvas): the fall starts after it, so no letter is seen as a ghost. */
const FADE_WAIT = 0.7;
const LETTER_ROW_Y = 21;
const LETTER_Z = -22;
const LETTER_AZIMUTH = -4 * DEG;
/** Bossy's size, and how far his feet sit below the letter's top (so he stands on the T, not above it). */
const BOSSY_SCALE = 4.2;
const BOSSY_SIT = -0.54 + 0.04 * BOSSY_SCALE - 0.3 * BOSSY_SCALE - 0.4;
/** The last letter's squash when Bossy lands on it. */
const HIT = 0.34;

export interface TitleSceneOptions {
  readonly canvas: HTMLCanvasElement;
  /** The still picture on show: its width over its height (read each time the window changes). */
  readonly stillAspect: () => number;
  /** The 12 letters fall in once from the first live frame (false: the name stands from the start). */
  readonly drop: boolean;
  /** The flight has ended: the screen opens the game now. */
  readonly onFlightEnd: () => void;
  /** The scene stopped working (a lost context); the still picture stays. */
  readonly onFailed: (reason: string) => void;
}

export interface TitleScene {
  readonly flying: boolean;
  /** Plays the camera flight into the farm (once); `onFlightEnd` follows. */
  fly(): void;
  /** Draws one frame and returns a copy of it (the picture the next page holds); null when the copy cannot be made. */
  snapshot(): HTMLCanvasElement | null;
  /** Stops the loop and frees the world, the letters, the composer and the context. */
  dispose(): void;
}

interface LetterState {
  readonly group: Group;
  readonly x: number;
  readonly y: number;
  readonly topM: number;
}

function disposeMaterial(material: Material | Material[]): void {
  for (const one of Array.isArray(material) ? material : [material]) one.dispose();
}

function disposeTree(root: Object3D): void {
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (mesh.geometry !== undefined) mesh.geometry.dispose();
    if (mesh.material !== undefined) disposeMaterial(mesh.material);
  });
}

async function buildPayload(): Promise<IslandPayload> {
  const client = createIslandWorkerClient<IslandPayload>({
    spawn: spawnIslandWorker,
    onUnexpected: (error) =>
      queueMicrotask(() => {
        throw error;
      }),
  });
  try {
    return (await client.build(HOME_FARM_SCENE.id, HOME_FARM_SCENE.seed)).payload;
  } finally {
    client.dispose();
  }
}

export async function mountTitleScene(options: TitleSceneOptions): Promise<TitleScene> {
  const { canvas, drop } = options;
  const fallDelay = drop ? FADE_WAIT : 0;
  const dropAt = (drop ? FALL_DROP_AT : DROP_AT) + fallDelay;
  const dropSeconds = drop ? FALL_DROP_SECONDS : DROP_SECONDS;
  const [payload, worldModule] = await Promise.all([buildPayload(), import("@/components/world/islands/home-farm/blockyWorld")]);

  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = NoToneMapping;
  renderer.info.autoReset = false;
  const scene = new Scene();
  scene.fog = new Fog(0xffffff, 150, 620);
  const camera = new PerspectiveCamera(TITLE_VIEW.fov, 1.6, BLOCKY_CANVAS.near, BLOCKY_CANVAS.far);

  // ---- light: the game's golden evening, with the key light turned to the letters (as in the picture) ----
  const key = new DirectionalLight(0xffffff, 3);
  key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -KEY.box, right: KEY.box, top: KEY.box, bottom: -KEY.box, near: KEY.near, far: KEY.far });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.05;
  const hemi = new HemisphereLight(0xffffff, 0x888888, 1);
  scene.add(key, key.target, hemi);
  const env = makeEnv();
  env.rain = 0;
  env.wind = 0.8;
  blendEnv(env, "golden", "golden", 1);
  env.keyEl = KEY.elevation;
  env.keyAz = KEY.azimuth;
  const az = KEY.azimuth * DEG;
  const el = KEY.elevation * DEG;
  env.keyDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  key.target.position.set(0, 12, 0);
  key.position.copy(key.target.position).addScaledVector(env.keyDir, KEY.distance);
  key.color.copy(env.sun);
  key.intensity = env.sunPower;
  hemi.color.copy(env.hemiSky);
  hemi.groundColor.copy(env.hemiGround);
  hemi.intensity = env.hemiPower;
  scene.fog.color.copy(env.fog);
  scene.fog.near = env.fogNear;
  scene.fog.far = env.fogFar;
  renderer.toneMappingExposure = env.exposure;

  // ---- the game's own Home Farm world ----
  const tweens = new Tweens();
  const timeline = new Timeline();
  // The world's sound on the game's audio bus: silent until the player's first press, and after the warm-up.
  const audio = acquireWorldAudio({ armed: false });
  const ctx: WorldContext = {
    scene,
    bus: new Emitter(),
    tweens,
    timeline,
    camera,
    audio,
    rig: { addTrauma: () => undefined },
    renderer: { getPixelRatio: () => renderer.getPixelRatio() },
    points: {},
    ui: { counterScreenPos: () => null },
    demo: null,
    env,
  };
  const world: BlockyWorld = worldModule.createIslandWorld(ctx, payload, { plot: null, pointer: { x: 0, y: 0, seen: false } });
  const bossy: Bossy = world.bossy;
  world.applyEnv(env);

  // ---- the letters ----
  const letters: LetterState[] = [];
  const row = new Group();
  scene.add(row);
  const pxM = LETTER_PX * 0.5;
  const rowWidth = (TITLE_NAME.length * 4 - 1) * pxM;
  for (let k = 0; k < TITLE_NAME.length; k += 1) {
    const built = buildLetter(TITLE_NAME.charAt(k), k);
    const mesh = new Mesh(built.geometry, world.materials.block);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const group = new Group();
    group.scale.setScalar(0.5);
    group.add(mesh);
    const x = -rowWidth / 2 + (k * 4 + 1.5) * pxM;
    group.position.set(x, LETTER_ROW_Y, 0);
    row.add(group);
    letters.push({ group, x, y: LETTER_ROW_Y, topM: 5 * pxM });
  }
  row.rotation.y = LETTER_AZIMUTH;
  row.position.set(0, 0, LETTER_Z);
  const lastLetter = letters[letters.length - 1];
  if (lastLetter === undefined) throw new Error("the title has no letters");

  const pools = { solid: new Particles(scene, 300), soft: new Particles(scene, 300, { opacity: 0.6 }), glow: new Particles(scene, 300, { glow: true }) };
  const dust = srgb(0xe9d9b0);
  const cream = srgb(0xf6e9c8);
  const sparkle = srgb(0xffd27a, 3.2);
  const rnd = mulberry32(777);

  function puff(x: number, y: number, z: number, width: number, amount: number, life: number, size: number): void {
    for (let i = 0; i < Math.round(16 * amount); i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = rnd() * width;
      pools.soft.spawn({
        x: x + Math.cos(a) * r,
        y: y + 0.2 + rnd() * 0.4,
        z: z + Math.sin(a) * r * 0.7,
        vx: Math.cos(a) * (1.4 + rnd() * 2.2) * size,
        vy: 0.5 + rnd() * 1.6,
        vz: Math.sin(a) * (1.4 + rnd() * 2.2) * size,
        life: (0.8 + rnd() * 0.6) * life,
        size: (0.5 + rnd() * 0.6) * size * (0.6 + 0.4 * life),
        endSize: (1.1 + rnd() * 0.9) * size * (0.5 + 0.5 * life),
        drag: 1.8,
        color: i % 3 === 0 ? cream : dust,
      });
    }
    for (let i = 0; i < Math.round(10 * amount); i += 1) {
      const a = rnd() * Math.PI * 2;
      pools.solid.spawn({
        x,
        y: y + 0.2,
        z,
        vx: Math.cos(a) * (2 + rnd() * 3) * size,
        vy: 2 + rnd() * 3,
        vz: Math.sin(a) * (2 + rnd() * 3) * size,
        life: 0.9,
        size: 0.26 * size,
        endSize: 0.08,
        gravity: 11,
        spin: 8,
        color: i % 2 === 0 ? dust : srgb(0xd8a84e),
      });
    }
    for (let i = 0; i < Math.round(8 * amount); i += 1) pools.glow.spawn({ x: x + (rnd() - 0.5) * width, y: y + 0.6, z, vy: 1.4 + rnd(), life: 0.7, size: 0.45 * size, endSize: 0.05, color: sparkle });
  }

  const scratch = new Vector3();
  function worldOf(local: Vector3): Vector3 {
    row.updateMatrixWorld(true);
    return row.localToWorld(scratch.copy(local)).clone();
  }

  // ---- the order of the show ----
  const lastTop = worldOf(new Vector3(lastLetter.x, lastLetter.y + lastLetter.topM, 0));
  const landAt = dropAt + dropSeconds;
  // Bossy waits out of the picture, above the T, then drops in onto it.
  const from = { x: lastTop.x - 2, z: lastTop.z + 4, h: 22 };
  bossy.root.scale.setScalar(BOSSY_SCALE);
  bossy.state.yawGoal = LETTER_AZIMUTH;
  bossy.state.yaw = LETTER_AZIMUTH;
  bossy.state.idle = 0;
  bossy.state.x = from.x;
  bossy.state.z = from.z;
  bossy.state.lift = from.h;
  bossy.state.baseY = lastTop.y + BOSSY_SIT;

  // ---- quality tiers, the composer and the size ----
  let settings: RenderSettings = settingsFor(selectEffectiveTier(useQualityStore.getState()));
  let composer: BlockyComposer | null = null;
  let size = { width: 1, height: 1 };
  let shadowsDue = true;

  function applySettings(): void {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, settings.maxDpr));
    if (key.shadow.mapSize.x !== settings.shadowSize) {
      key.shadow.mapSize.set(settings.shadowSize, settings.shadowSize);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    }
    composer?.dispose();
    composer = createBlockyComposer(renderer, scene, camera, { bloomLevels: settings.bloomLevels, fxaa: settings.fxaa });
    composer.setSize(size.width, size.height);
    shadowsDue = true;
  }

  let aspectOverride: number | null = null;
  const stillAspect = (): number => {
    const aspect = aspectOverride ?? options.stillAspect();
    return Number.isFinite(aspect) && aspect > 0 ? aspect : TITLE_VIEW.designAspect;
  };

  const target = new Vector3();
  function rigCamera(flight: number): void {
    const lens = titleLens(stillAspect(), size.width / size.height);
    const base = titlePosition(lens.dist);
    const t = ease.inOutCubic(clamp(flight, 0, 1));
    const end = FLIGHT_END;
    camera.position.set(base[0] + (end.position[0] - base[0]) * t, base[1] + (end.position[1] - base[1]) * t, base[2] + (end.position[2] - base[2]) * t);
    target.set(
      TITLE_VIEW.target[0] + (end.target[0] - TITLE_VIEW.target[0]) * t,
      TITLE_VIEW.target[1] + (end.target[1] - TITLE_VIEW.target[1]) * t,
      TITLE_VIEW.target[2] + (end.target[2] - TITLE_VIEW.target[2]) * t,
    );
    camera.fov = lens.fov + (end.fov - lens.fov) * t;
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
  }

  function resize(): void {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    size = { width, height };
    renderer.setSize(width, height, false);
    composer?.setSize(width, height);
  }

  // ---- one step of the show ----
  const state = { t: 0, flightStart: -1, landed: false, ended: false };

  const landedLetter: boolean[] = letters.map(() => false);
  /** How far up (m), how squashed (1 = rest) and whether it is there yet, for letter k at time t. Without the fall every letter stands at rest. */
  function letterPose(k: number, t: number): { dy: number; sy: number; vis: boolean } {
    if (!drop) return { dy: 0, sy: 1, vis: true };
    const a = t - (LETTER_START + fallDelay + k * LETTER_GAP);
    if (a < 0) return { dy: 0, sy: 1, vis: false };
    if (a < LETTER_FALL) {
      const u = a / LETTER_FALL;
      return { dy: LETTER_HEIGHT * (1 - u * u), sy: 1 + 0.12 * (1 - u), vis: true };
    }
    const since = a - LETTER_FALL;
    return { dy: 0, sy: 1 - 0.3 * Math.exp(-7 * since) * Math.cos(15 * since), vis: true };
  }

  function animate(): void {
    const { t } = state;
    if (drop) {
      letters.forEach((letter, k) => {
        const pose = letterPose(k, t);
        letter.group.visible = pose.vis;
        letter.group.position.y = letter.y + pose.dy;
        if (k < letters.length - 1) letter.group.scale.set(0.5 / Math.sqrt(pose.sy), 0.5 * pose.sy, 0.5 / Math.sqrt(pose.sy));
        if (t >= LETTER_START + fallDelay + k * LETTER_GAP + LETTER_FALL && !landedLetter[k]) {
          landedLetter[k] = true;
          const w = worldOf(new Vector3(letter.x, letter.y, 0));
          puff(w.x, w.y - 0.5, w.z - 0.8, 0.9, 0.55, 0.7, 0.6);
        }
      });
    }
    let squash = 1;
    if (t > landAt) {
      const since = t - landAt;
      squash = 1 - HIT * Math.exp(-4.2 * since) * Math.cos(6.5 * since);
    }
    const own = letterPose(letters.length - 1, t);
    const both = squash * own.sy;
    lastLetter.group.scale.set(0.5 / Math.sqrt(both), 0.5 * both, 0.5 / Math.sqrt(both));
    const top = worldOf(new Vector3(lastLetter.x, lastLetter.y + own.dy + lastLetter.topM * both, 0));
    const f = clamp((t - dropAt) / dropSeconds, 0, 1);
    const e = ease.inOutSine(f);
    bossy.state.x = from.x + (top.x - from.x) * e;
    bossy.state.z = from.z + (top.z - from.z) * e;
    bossy.state.lift = (1 - ease.outCubic(f)) * from.h + Math.sin(f * Math.PI) * 1.5;
    bossy.state.baseY = top.y + BOSSY_SIT;
    bossy.state.pitch = f < 1 ? -0.22 * (1 - f) : 0;
    if (t >= landAt) {
      const since = t - landAt;
      if (!state.landed) {
        state.landed = true;
        puff(top.x, top.y, top.z - 2.5, 2.2 * (BOSSY_SCALE / 3), 1.3, 0.8, 0.8 * (BOSSY_SCALE / 3));
        audio.play("pop");
        bossy.state.cheer = 0;
      }
      bossy.state.lift = -0.1 * Math.exp(-6 * since) * Math.cos(18 * since);
      bossy.state.dip = 0.8 * Math.exp(-5 * since);
      bossy.state.cheer = clamp((since - 0.1) * 3, 0, 1) * 0.9;
    }
  }

  function advance(dt: number): void {
    state.t += dt;
    tweens.update(dt);
    timeline.update(dt);
    animate();
    world.update(dt, WARM_UP.from + 5 + state.t);
    audio.update(dt, { night: env.night, rain: env.rain, wind: env.wind, waterfallDist: camera.position.distanceTo(world.life.fallPoint), zoom: 0.5 });
    bossy.update(dt, WARM_UP.from + 5 + state.t);
    bossy.root.rotation.y = LETTER_AZIMUTH;
    for (const pool of Object.values(pools)) pool.update(dt);
    if (state.flightStart >= 0) {
      const progress = (state.t - state.flightStart) / FLIGHT_SECONDS;
      rigCamera(progress);
      if (progress >= 1 && !state.ended) {
        state.ended = true;
        options.onFlightEnd();
      }
    } else rigCamera(0);
  }

  function render(shadows: boolean): void {
    if (composer === null) return;
    renderer.shadowMap.needsUpdate = shadows || shadowsDue;
    shadowsDue = false;
    renderer.info.reset();
    composer.applyNight(env.night);
    composer.render(1 / 60);
  }

  // ---- start: the warm-up, then the first frame, which is the still picture's frame ----
  resize();
  applySettings();
  for (let i = 0; i < WARM_UP.ticks; i += 1) {
    world.update(WARM_UP.dt, WARM_UP.from + i / 30);
    bossy.update(WARM_UP.dt, WARM_UP.from + i / 30);
  }
  advance(0);
  render(true);
  audio.arm();

  // ---- the loop ----
  const watch: FrameWatch = createFrameWatch();
  watch.restart(performance.now());
  const beat = createBeatHandler(watch, {
    visible: () => document.visibilityState === "visible",
    calm: () => state.flightStart < 0,
    lower: () => {
      lowerDetectedTier();
    },
  });
  const unsubscribeQuality = useQualityStore.subscribe((next, previous) => {
    const was = selectEffectiveTier(previous);
    const now = selectEffectiveTier(next);
    if (was === now) return;
    settings = settingsFor(now);
    applySettings();
    watch.restart(performance.now());
  });
  let frame = 0;
  let last = 0;
  let count = 0;
  let disposed = false;
  let lost = false;
  const loop = (now: number): void => {
    frame = requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, MAX_STEP_SECONDS);
    last = now;
    advance(dt);
    count += 1;
    render(count % settings.shadowEvery === 0);
    beat(true, now);
  };
  const start = (): void => {
    if (disposed || lost || frame !== 0) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  };
  const stop = (): void => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    watch.interrupt();
  };
  const onVisibility = (): void => (document.visibilityState === "visible" ? start() : stop());
  const onLost = (event: Event): void => {
    event.preventDefault();
    lost = true;
    stop();
    options.onFailed("the graphics context was lost");
  };
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  const observer = new ResizeObserver(() => {
    resize();
    shadowsDue = true;
  });
  observer.observe(canvas);
  if (document.visibilityState === "visible") start();

  if (process.env.NODE_ENV !== "production") {
    // The picture tool's hands (dev only): hold the loop, set the show to an exact second or flight position, draw it.
    (window as unknown as { __title: unknown }).__title = {
      hold: () => stop(),
      aspect: (value: number) => {
        aspectOverride = value;
      },
      /** The picture without the name (public/title/title-bare-*.webp): the scene as it is, every letter hidden, one frame drawn. */
      bare: () => {
        for (const letter of letters) letter.group.visible = false;
        render(true);
      },
      at: (seconds: number) => {
        advance(Math.max(0, seconds - state.t));
        render(true);
        return { t: Math.round(state.t * 100) / 100, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      },
      bench: (frames: number) => {
        const gl = renderer.getContext();
        const pixel = new Uint8Array(4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const started = performance.now();
        for (let i = 0; i < frames; i += 1) {
          advance(1 / 60);
          render(i % settings.shadowEvery === 0);
        }
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        return { msPerFrame: Math.round(((performance.now() - started) / frames) * 100) / 100, tier: selectEffectiveTier(useQualityStore.getState()) };
      },
      flight: (progress: number) => {
        state.flightStart = state.t - progress * FLIGHT_SECONDS;
        state.ended = true;
        advance(0);
        render(true);
      },
    };
  }

  return {
    get flying() {
      return state.flightStart >= 0;
    },
    fly() {
      if (state.flightStart >= 0) return;
      state.flightStart = state.t;
    },
    snapshot() {
      if (disposed || lost) return null;
      render(false);
      const copy = document.createElement("canvas");
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
      const ctx = copy.getContext("2d");
      if (ctx === null) return null;
      ctx.drawImage(canvas, 0, 0);
      return copy;
    },
    dispose() {
      disposed = true;
      stop();
      audio.release();
      unsubscribeQuality();
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("webglcontextlost", onLost);
      world.dispose();
      disposeTree(scene);
      composer?.dispose();
      composer = null;
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
