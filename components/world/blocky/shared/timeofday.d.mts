/** Types for shared/timeofday.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';

export type PresetName = 'golden' | 'morning' | 'dusk' | 'night' | 'day' | 'blue' | 'verdant' | 'silver' | 'obsNight' | 'obsDawn' | 'mill_dusk' | 'mill_wind' | 'copper' | 'coldnight' | 'lh_teal';

/** One preset as written: hex colours, plain numbers, angles in degrees. */
export interface Preset {
  keyAz: number;
  keyEl: number;
  discAz: number;
  discEl: number;
  moon: number;
  sun: number;
  sunPower: number;
  hemiSky: number;
  hemiGround: number;
  hemiPower: number;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  skyDeep: number;
  skyGlow: number;
  glowPower: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  cloud: number;
  cloudGlow: number;
  emissive: number;
  lamps: number;
  stars: number;
  night: number;
  water: number;
  exposure: number;
  disc: number;
  discPower: number;
}

export const PRESETS: Record<string, Preset>;

/** The blended environment: colours as THREE.Color, the rest as numbers. */
export interface Env {
  sun: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  skyTop: THREE.Color;
  skyMid: THREE.Color;
  skyHorizon: THREE.Color;
  skyDeep: THREE.Color;
  skyGlow: THREE.Color;
  fog: THREE.Color;
  cloud: THREE.Color;
  cloudGlow: THREE.Color;
  water: THREE.Color;
  disc: THREE.Color;
  keyEl: number;
  discEl: number;
  moon: number;
  sunPower: number;
  hemiPower: number;
  glowPower: number;
  fogNear: number;
  fogFar: number;
  emissive: number;
  lamps: number;
  stars: number;
  night: number;
  exposure: number;
  discPower: number;
  keyAz: number;
  discAz: number;
  keyDir: THREE.Vector3;
  discDir: THREE.Vector3;
  /** Set by the host (rain and wind strength, 0..1); the sample's UI writes them. */
  wind: number;
  rain: number;
}

export function makeEnv(): Env;
export function blendEnv(env: Env, a: string, b: string, t: number): Env;
/** Returns the name of the nearer preset. */
/** Returns the cycle's nearest preset. */
export function cycleEnv(env: Env, seconds: number, period?: number, order?: ReadonlyArray<PresetName>): PresetName;
