/**
 * The block island's light, fog and time of day, with the sample shell's values (look-samples commit 6362a5d,
 * main.js): the key light and its shadow box, the hemisphere light, the fog, the 3 s preset blend, the day
 * cycle, the rain easing and the per-frame apply. The host owns them; the world reads `env` through applyEnv.
 */
import { Color, DirectionalLight, Fog, HemisphereLight, type Scene } from "three";
import { blendEnv, cycleEnv, makeEnv, type Env } from "@/components/world/blocky/shared/timeofday.mjs";
import { clamp, ease, noise2, type Cancelable, type Tweens } from "@/components/world/blocky/shared/util.mjs";
import type { PresetName } from "@/components/world/blocky/shared/timeofday.mjs";
import type { SkyWeather } from "@/lib/stores/sky";

const KEY_LIGHT = Object.freeze({ intensity: 3, mapSize: 2048, box: 36, near: 20, far: 260, bias: -0.0004, normalBias: 0.035, distance: 130 });
const HEMI_LIGHT = Object.freeze({ sky: 0xffffff, ground: 0x888888, intensity: 1 });
const FOG = Object.freeze({ color: 0xffffff, near: 150, far: 620 });
const PRESET_BLEND_SECONDS = 3;
const CYCLE_PERIOD_SECONDS = 120;
const START_WIND = 0.5;
const RAIN = Object.freeze({ grey: 0x8f9bb0, easePerSecond: 0.9, settle: 0.003 });

/** The renderer setting applyEnv drives. */
export interface ExposureTarget {
  toneMappingExposure: number;
}

export interface BlockyEnv {
  readonly env: Env;
  /** Blends to the preset over 3 s; `instant` cuts to it (reduced motion, and the sky chosen before the island opened). */
  setPreset(preset: PresetName, instant?: boolean): void;
  /** On: the cycle starts from the preset on show. Off: the sky stays on the cycle's nearest preset (main.js ui:cycle). */
  setCycle(on: boolean, now: number): void;
  /** Eases the rain in or out; `instant` sets it at once. */
  setWeather(weather: SkyWeather, instant?: boolean): void;
  /** Per frame, before the world updates: blends or cycles the presets, eases the rain, sets lights and fog. */
  apply(t: number, dt: number): void;
  /** The key light's shadow map side in texels; the map is made again at the new size on its next draw. */
  setShadowSize(size: number): void;
  /** Removes the lights (and their shadow map) and the fog. */
  dispose(): void;
}

interface SkyBlend {
  from: PresetName;
  to: PresetName;
  k: number;
  cycle: boolean;
  cycleStart: number;
  rainGoal: number;
  blend: Cancelable | null;
  /** The preset on show: the blend's target, or the cycle's nearest preset while it cycles. */
  shown: PresetName;
}

function createLights(scene: Scene): { key: DirectionalLight; hemi: HemisphereLight } {
  const key = new DirectionalLight(0xffffff, KEY_LIGHT.intensity);
  key.castShadow = true;
  key.shadow.mapSize.set(KEY_LIGHT.mapSize, KEY_LIGHT.mapSize);
  Object.assign(key.shadow.camera, { left: -KEY_LIGHT.box, right: KEY_LIGHT.box, top: KEY_LIGHT.box, bottom: -KEY_LIGHT.box, near: KEY_LIGHT.near, far: KEY_LIGHT.far });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = KEY_LIGHT.bias;
  key.shadow.normalBias = KEY_LIGHT.normalBias;
  const hemi = new HemisphereLight(HEMI_LIGHT.sky, HEMI_LIGHT.ground, HEMI_LIGHT.intensity);
  scene.add(key, key.target, hemi);
  return { key, hemi };
}

/**
 * main.js ui:cycle: where a preset sits in the island's day cycle, so the cycle starts from the sky on show. Home Farm's
 * order (golden, dusk, night, day) gives 0, 30, 60 and 90 s of 120; a preset the order never reaches starts the cycle at 0.
 */
function cycleOffset(order: ReadonlyArray<PresetName>, shown: PresetName): number {
  const at = order.indexOf(shown);
  return at < 0 ? 0 : (at * CYCLE_PERIOD_SECONDS) / order.length;
}

export function createBlockyEnv(scene: Scene, renderer: ExposureTarget, tweens: Tweens, opening: PresetName, order: ReadonlyArray<PresetName>): BlockyEnv {
  const env = makeEnv();
  Object.assign(env, { rain: 0, wind: START_WIND });
  scene.fog = new Fog(FOG.color, FOG.near, FOG.far);
  const fog = scene.fog;
  const { key, hemi } = createLights(scene);
  const sky: SkyBlend = { from: opening, to: opening, k: 1, cycle: false, cycleStart: 0, rainGoal: 0, blend: null, shown: opening };
  const rainGrey = new Color(RAIN.grey);
  blendEnv(env, opening, opening, 1);

  const lightsFromEnv = (): void => {
    const wet = env.rain;
    const dark = 1 - env.night * 0.6;
    env.fog.lerp(rainGrey, wet * 0.45 * dark);
    env.skyMid.lerp(rainGrey, wet * 0.5 * dark);
    env.skyDeep.lerp(rainGrey, wet * 0.4 * dark);
    key.position.copy(env.keyDir).multiplyScalar(KEY_LIGHT.distance);
    key.color.copy(env.sun);
    key.intensity = env.sunPower * (1 - 0.5 * wet);
    hemi.color.copy(env.hemiSky);
    hemi.groundColor.copy(env.hemiGround);
    hemi.intensity = env.hemiPower * (1 - 0.12 * wet);
    fog.color.copy(env.fog);
    fog.near = env.fogNear * (1 - 0.3 * wet);
    fog.far = env.fogFar * (1 - 0.35 * wet);
    renderer.toneMappingExposure = env.exposure;
  };

  return {
    env,
    setPreset(preset, instant = false) {
      if (instant) {
        sky.blend?.cancel();
        sky.blend = null;
        sky.from = preset;
        sky.to = preset;
        sky.k = 1;
        sky.shown = preset;
        return;
      }
      if (preset === sky.to) return;
      sky.from = sky.k > 0.5 ? sky.to : sky.from;
      sky.to = preset;
      sky.k = 0;
      sky.blend?.cancel();
      sky.blend = tweens.to(sky, { k: 1 }, { duration: PRESET_BLEND_SECONDS, ease: ease.inOutSine });
    },
    setCycle(on, now) {
      if (on === sky.cycle) return;
      sky.cycle = on;
      if (on) {
        sky.cycleStart = now - cycleOffset(order, sky.shown);
        return;
      }
      sky.blend?.cancel();
      sky.blend = null;
      sky.from = sky.shown;
      sky.to = sky.shown;
      sky.k = 1;
    },
    setWeather(weather, instant = false) {
      sky.rainGoal = weather === "rain" ? 1 : 0;
      if (instant) env.rain = sky.rainGoal;
    },
    apply(t, dt) {
      if (sky.cycle) sky.shown = cycleEnv(env, t - sky.cycleStart, CYCLE_PERIOD_SECONDS, order);
      else {
        blendEnv(env, sky.from, sky.to, sky.k);
        sky.shown = sky.to;
      }
      env.rain += (sky.rainGoal - env.rain) * Math.min(1, dt * RAIN.easePerSecond);
      if (Math.abs(sky.rainGoal - env.rain) < RAIN.settle) env.rain = sky.rainGoal;
      env.wind = clamp(0.32 + noise2(t * 0.11, 4.2) * 0.5 + env.rain * 0.3, 0, 1);
      lightsFromEnv();
    },
    setShadowSize(size) {
      if (key.shadow.mapSize.x === size) return;
      key.shadow.mapSize.set(size, size);
      key.shadow.map?.dispose();
      key.shadow.map = null;
    },
    dispose() {
      sky.blend?.cancel();
      for (const light of [key, hemi]) {
        light.removeFromParent();
        light.dispose();
      }
      key.target.removeFromParent();
      if (scene.fog === fog) scene.fog = null;
    },
  };
}
