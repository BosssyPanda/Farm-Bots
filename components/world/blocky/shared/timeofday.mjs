// Ported as written from the founder-approved look sample (look-samples commit 6362a5d, shared/timeofday.js). Changes: D0, D9, DH2, D20, CW7, D23. To re-sync: copy the file again and re-apply the named changes.
// Time-of-day presets (BRIEF.md section 5) and blending between them.
// Angles in degrees. Azimuth 0 = the light sits due south (+z); positive swings east (+x), negative west.
// "key" is the light that casts shadows. "disc" is where the painted sun or moon sits in the sky:
// kept low and in frame while the key light stays high enough to leave the crop field readable.

import * as THREE from 'three';
import { lerp, smoothstep } from './util.mjs';

export const PRESETS = {
  golden: {
    keyAz: -67, keyEl: 30, discAz: -148, discEl: 4.2, moon: 0,
    sun: 0xffb56e, sunPower: 4.6,
    hemiSky: 0xaab4ff, hemiGround: 0xd88e6c, hemiPower: 1.7,
    skyTop: 0x2e3f8f, skyMid: 0xc4628f, skyHorizon: 0xff9d58, skyDeep: 0x5d4388, skyGlow: 0xffa64d, glowPower: 0.8,
    fog: 0xd97e86, fogNear: 220, fogFar: 900,
    cloud: 0xfff0e0, cloudGlow: 0x6a4468,
    emissive: 1.15, lamps: 0.3, stars: 0, night: 0,
    water: 0xfff0e0, exposure: 1.0, disc: 0xffe2a8, discPower: 9.0,
  },
  // D9: Market Town's opening light (look-samples commit 3541bc7, shared/timeofday.js).
  // Market Town's opening light: the sun low in the east-south-east (azimuth +67 = east of south), 24 degrees up, so the
  // shadows run long to the west-north-west. Cool blue hemisphere, warm sun, a peach haze at the horizon, a little mist
  // (fog starts nearer than "day"). The painted disc stays where the camera can see it, like the other presets.
  morning: {
    keyAz: 67, keyEl: 24, discAz: -148, discEl: 6.2, moon: 0,
    sun: 0xffe2bd, sunPower: 4.0,
    hemiSky: 0xb4d4ff, hemiGround: 0xd9b9a0, hemiPower: 1.75,
    skyTop: 0x3d8fe8, skyMid: 0x86c2f5, skyHorizon: 0xffe3c2, skyDeep: 0x3b7fcf, skyGlow: 0xffd9a0, glowPower: 0.55,
    // fog was 0xe8d9cf (peach white). The dome fills everything below the horizon with this colour (sky.js uBelow) and the hero
    // camera looks down 24 degrees, so the top 40 percent of the picture was near white and white clouds had nothing to stand against.
    fog: 0x8bbdee, fogNear: 190, fogFar: 800,
    cloud: 0xffffff, cloudGlow: 0x9a6f5a,
    emissive: 0.15, lamps: 0.0, stars: 0, night: 0,
    water: 0xffffff, exposure: 1.0, disc: 0xfff0c8, discPower: 6.0,
  },
  day: {
    keyAz: -42, keyEl: 56, discAz: -148, discEl: 5.2, moon: 0,
    sun: 0xfff1d8, sunPower: 4.2,
    hemiSky: 0xc9deff, hemiGround: 0xa9b78e, hemiPower: 1.8,
    skyTop: 0x1f6fe0, skyMid: 0x4f9ff0, skyHorizon: 0x9fd2fb, skyDeep: 0x2f7ad8, skyGlow: 0xffffff, glowPower: 0.32,
    fog: 0x6fb4f4, fogNear: 240, fogFar: 950,
    cloud: 0xffffff, cloudGlow: 0x86a8e0,
    emissive: 0.15, lamps: 0.0, stars: 0, night: 0,
    water: 0xffffff, exposure: 1.0, disc: 0xfff6dc, discPower: 6.0,
  },
  dusk: {
    keyAz: -112, keyEl: 14, discAz: -148, discEl: 1.2, moon: 0,
    sun: 0xff9a78, sunPower: 2.0,
    hemiSky: 0x9a86e0, hemiGround: 0x7a5270, hemiPower: 1.45,
    skyTop: 0x2f2670, skyMid: 0xb45e98, skyHorizon: 0xff8f68, skyDeep: 0x4a3474, skyGlow: 0xff9a6a, glowPower: 1.3,
    fog: 0x9c6791, fogNear: 170, fogFar: 720,
    cloud: 0xf2aebe, cloudGlow: 0x5c3d72,
    emissive: 2.6, lamps: 1.05, stars: 0.35, night: 0.55,
    water: 0xe0b0c8, exposure: 1.05, disc: 0xff9e70, discPower: 5.0,
  },
  // D9: Windmill Works' two lights (look-samples commit 9f34654, shared/timeofday.js): its opening Dusk and its afternoon.
  // Windmill Works (island 7), "Dusk": the sun 2 degrees below the horizon in the west-north-west. Violet overhead, rose
  // then apricot toward the horizon, a rose-lilac key light low from the west, lanterns, windows and the forge on. Not Home Farm's
  // orange-on-blue golden hour and not Market's pink dusk (orange horizon, magenta middle): this one is lavender to rose to a
  // pale peach line, with violet-slate clouds. discPower 0 = no sun disc (the Windmill world hides it, as Harbor does).
  mill_dusk: {
    keyAz: -64, keyEl: 16, discAz: -112, discEl: -2, moon: 0,
    sun: 0xff9a78, sunPower: 4.0,
    hemiSky: 0xa898e8, hemiGround: 0x8a5f86, hemiPower: 1.85,
    skyTop: 0x2b2a5e, skyMid: 0x8a4f9a, skyHorizon: 0xf2a25c, skyDeep: 0x241a5c, skyGlow: 0xf2a25c, glowPower: 1.5,
    fog: 0x6e5498, fogNear: 200, fogFar: 1000,
    cloud: 0xf2b27a, cloudGlow: 0x5b4b8a,
    emissive: 3.0, lamps: 1.25, stars: 0.25, night: 0.62,
    water: 0xd0b4d6, exposure: 1.08, disc: 0xf6a8b8, discPower: 0,
  },

  // Windmill Works, the picked look's Day, "Windy afternoon": a bright, slightly warm-white light from the south-west, 24 degrees up (long
  // shadows run north-east, away from the camera and to the right), a turquoise sky that warms to cream at the horizon, grass-green
  // bounce from below, big white clouds. Home Farm's golden hour is orange and Market's morning is a cold blue.
  mill_wind: {
    keyAz: -52, keyEl: 12, discAz: -148, discEl: 5.6, moon: 0,
    sun: 0xffd9a0, sunPower: 4.8,
    hemiSky: 0xbfe0f4, hemiGround: 0xc4b878, hemiPower: 1.9,
    skyTop: 0x3fb6d0, skyMid: 0x7fcfe0, skyHorizon: 0xbfe8ee, skyDeep: 0x2a9fc4, skyGlow: 0xfff4cc, glowPower: 0.4,
    fog: 0x9ed4e6, fogNear: 300, fogFar: 1900,
    cloud: 0xffffff, cloudGlow: 0x9fb8d8,
    emissive: 0.15, lamps: 0.0, stars: 0, night: 0,
    water: 0xffffff, exposure: 1.02, disc: 0xfff4cc, discPower: 6.0,
  },
  night: {
    keyAz: 38, keyEl: 42, discAz: -148, discEl: 4.6, moon: 1,
    sun: 0x9db7ff, sunPower: 1.5,
    hemiSky: 0x3d4a78, hemiGround: 0x20253c, hemiPower: 1.2,
    skyTop: 0x090e20, skyMid: 0x121a36, skyHorizon: 0x1b2647, skyDeep: 0x080b18, skyGlow: 0x7f9be0, glowPower: 0.5,
    fog: 0x11172a, fogNear: 160, fogFar: 700,
    cloud: 0x343946, cloudGlow: 0x0d101b,
    emissive: 3.4, lamps: 1.7, stars: 1, night: 1,
    water: 0x7088cc, exposure: 1.1, disc: 0xdfe8ff, discPower: 3.2,
  },
  // DH2: Harbor Warehouse's opening light (look-samples commit 587a904, shared/timeofday.js).
  // Harbor Warehouse's opening light, "Blue hour" (islands/harbor-warehouse-brief.md section 5): the sun 6 degrees below the
  // horizon in the west (the painted disc sits there but discPower 0 means "no sun disc": the Harbor world hides it, see
  // blocky/islands/harbor/index.js), a cool key light from the west, lanterns and windows on at full (night 0.75 drives the glow
  // sprites, lamps/emissive drive the baked lantern light and the lit windows), first stars at 30 percent. skyGlow is the thin
  // warm band #E9A77C: the dome shader paints it on the side of the disc, hugging the horizon.
  // water is a TINT of the water shader's own blues (applyEnv multiplies it by 0.55 + 0.45 * (1 - night)), chosen so the
  // surface lands near the brief's #2C5E86. The Day preset keeps white (the shader's own #3E8FB0-ish blues).
  blue: {
    keyAz: -90, keyEl: 20, discAz: -100, discEl: -6, moon: 0,
    sun: 0x8fa9e0, sunPower: 1.1,
    hemiSky: 0x7f98d6, hemiGround: 0x2f3a60, hemiPower: 1.55,
    skyTop: 0x16244f, skyMid: 0x2f4c8c, skyHorizon: 0x6e8fc4, skyDeep: 0x0f1a3d, skyGlow: 0xe9a77c, glowPower: 0.42,
    fog: 0x5a6f99, fogNear: 180, fogFar: 760,
    // cloud was 0x6f7fae: under the cool lights it came out a saturated royal blue (#1b488e on screen), darker than the haze, and read as
    // slabs. 0xa9b0cc lands as a soft slate-periwinkle bank, so the lantern-lit island is the brightest thing in the picture.
    cloud: 0xa9b0cc, cloudGlow: 0x2a3358,
    emissive: 3.0, lamps: 1.4, stars: 0.3, night: 0.75,
    // water measured on screen in the browser (basin, 2026-12-13): 0xd9cbe9 gave #3f7196 / #5287ad; 0xb4b4c8 with Harbor's lower foam
    // glow gives #13577e / #2c7096, which averages to the brief's #2C5E86.
    water: 0xb4b4c8, exposure: 1.05, disc: 0xe9a77c, discPower: 0,
  },
  // D20: Hedge Maze's two lights (look-samples commit 59f111a, shared/timeofday.js). verdant is its "Dusk": a violet sky that warms to
  // gold at the horizon, the sun a gold coin low in the west, every lamp lit. silver is its opening light, "Moonlit": a near-black indigo
  // sky, a bright square moon, silver-blue light, every lamp warm, stars out.
  verdant: {
    keyAz: -100, keyEl: 20, discAz: -148, discEl: 2.2, moon: 0,
    sun: 0xffb85c, sunPower: 2.6,
    hemiSky: 0x9cc8c0, hemiGround: 0x4a3c22, hemiPower: 0.95,
    skyTop: 0x5b4b8a, skyMid: 0xb06fa0, skyHorizon: 0xf2b872, skyDeep: 0x2a2056, skyGlow: 0xffc86a, glowPower: 1.0,
    fog: 0xa87db2, fogNear: 170, fogFar: 720,
    cloud: 0xe8b4d0, cloudGlow: 0x6c4f98,
    emissive: 2.6, lamps: 1.1, stars: 0.25, night: 0.5,
    water: 0xd8ecc8, exposure: 1.05, disc: 0xffd470, discPower: 5.0,
  },
  silver: {
    keyAz: 42, keyEl: 46, discAz: -158, discEl: 7, moon: 1,
    sun: 0xaec6f5, sunPower: 1.7,
    hemiSky: 0x5a78c0, hemiGround: 0x1c2640, hemiPower: 1.0,
    skyTop: 0x050a1c, skyMid: 0x0e1f48, skyHorizon: 0x2f5f86, skyDeep: 0x050914, skyGlow: 0xa9c8ff, glowPower: 0.55,
    fog: 0x1a3358, fogNear: 160, fogFar: 700,
    cloud: 0x5d72a4, cloudGlow: 0x1c2850,
    emissive: 3.4, lamps: 1.8, stars: 1, night: 1,
    water: 0x93a9e0, exposure: 1.1, disc: 0xe8f0ff, discPower: 3.6,
  },
  // D20: the Observatory's opening light and its dawn (look-samples commit 17ecbbc, shared/timeofday.js).
  // Observatory (island 9), option A "Night with the aurora": a deep indigo sky, a pale blue moon, green and violet light over the north.
  // Not the shared night: the haze under the island is violet-indigo (not Harbor's grey navy), the key light is a cold moon from the
  // north-west so the shadows fall toward the camera, the glow of the sky is violet and the aurora ribbons carry the green.
  obsNight: {
    keyAz: -150, keyEl: 40, discAz: 183, discEl: 3.5, moon: 1,
    sun: 0x9db7ff, sunPower: 2.5,
    hemiSky: 0x7a86c0, hemiGround: 0x32336a, hemiPower: 1.8,
    skyTop: 0x0e1630, skyMid: 0x1a2656, skyHorizon: 0x2c3e78, skyDeep: 0x0c1230, skyGlow: 0x6f66e8, glowPower: 0.6,
    fog: 0x3a4688, fogNear: 170, fogFar: 640,
    cloud: 0x9db7ff, cloudGlow: 0x2a2250,
    emissive: 3.2, lamps: 1.5, stars: 1, night: 1,
    water: 0x6f86d8, exposure: 1.12, disc: 0xdfe8ff, discPower: 3.4,
  },
  // Option B "Dawn": the sun just under a pale blue and rose sky in the north-east behind the island, a rose-lilac haze, the last
  // stars fading. The key light is low and comes from behind, so the dome and the tower are rimmed with rose and cast long shadows
  // toward the camera. Different from Home Farm's orange golden hour and Market Town's blue morning.
  obsDawn: {
    keyAz: 168, keyEl: 11, discAz: 193, discEl: 1.5, moon: 0,
    sun: 0xffc4b4, sunPower: 3.3,
    hemiSky: 0x9aa8e8, hemiGround: 0x6a6aa8, hemiPower: 1.7,
    skyTop: 0x3a3a8a, skyMid: 0xb06aa8, skyHorizon: 0xf2a08a, skyDeep: 0x2e2e70, skyGlow: 0xff9fae, glowPower: 0.6,
    fog: 0x9a7fb4, fogNear: 190, fogFar: 800,
    cloud: 0xf2c4d0, cloudGlow: 0x52387a,
    emissive: 2.0, lamps: 0.9, stars: 0.5, night: 0.45,
    water: 0xf0d8f0, exposure: 1.02, disc: 0xffd8c8, discPower: 7.0,
  },
  // CW7: Clockwork Workshop's lights (look-samples commit b452884, shared/timeofday.js).
  // Clockwork Workshop's own dusk, "copper dusk": soot-violet sky, a burnt-orange band on the horizon, a low smouldering sun in the west,
  // smoky plum fog, clouds lit from below by the forge vents (cloudGlow orange). Warm lamps and forge glow are the second light.
  copper: {
    keyAz: -105, keyEl: 16, discAz: -150, discEl: 2.2, moon: 0,
    sun: 0xffa05a, sunPower: 3.6,
    hemiSky: 0x9a84b8, hemiGround: 0x8a5a44, hemiPower: 1.9,
    skyTop: 0xf08a4b, skyMid: 0xd06a4a, skyHorizon: 0x93405a, skyDeep: 0x3a1c3c, skyGlow: 0xff6a18, glowPower: 0.45,
    fog: 0x93405a, fogNear: 130, fogFar: 430,
    cloud: 0xffc08a, cloudGlow: 0x8a3a4a,
    emissive: 2.4, lamps: 1.2, stars: 0.35, night: 0.55,
    water: 0xe6b894, exposure: 1.1, disc: 0xff7a2c, discPower: 4.2,
  },
  // Clockwork Workshop's opening light, "cold night" (the founder's pick, option B): clear, steel-teal, a bright moon and a full sky of
  // stars; the only warmth is the furnace, the windows and the sparks. Cooler and clearer than 'night' (teal horizon, no warm cloud glow).
  coldnight: {
    keyAz: 52, keyEl: 38, discAz: -145, discEl: 6.5, moon: 1,
    sun: 0xb4d2ff, sunPower: 2.1,
    hemiSky: 0x4a6e9c, hemiGround: 0x1a2a3a, hemiPower: 1.3,
    skyTop: 0x03060e, skyMid: 0x0a1a34, skyHorizon: 0x1f6a7c, skyDeep: 0x0a2f42, skyGlow: 0x4fb4cc, glowPower: 0.3,
    fog: 0x1f6a7c, fogNear: 130, fogFar: 450,
    cloud: 0x9ab8d4, cloudGlow: 0x2a5a78,
    emissive: 3.8, lamps: 1.9, stars: 1, night: 1,
    water: 0x6f9ac0, exposure: 1.12, disc: 0xe8f0ff, discPower: 3.6,
  },
  // D23: Signal Lighthouse's opening light (look-samples commit 012bd1c, shared/timeofday.js lh_teal, option A).
  // Signal Lighthouse (island 06): teal-green dusk. The sun has just set in the west (painted disc hidden, discPower 0, as at Harbor Warehouse);
  // a thin coral line hugs the horizon (skyHorizon + skyGlow), above it the sky goes from sea-green to deep teal. Warm key light from the west at
  // 15 degrees, teal hemisphere, so the stone is cool and the lamp row, windows and the beam are the warm things.
  lh_teal: {
    keyAz: -100, keyEl: 15, discAz: -105, discEl: -4, moon: 0,
    sun: 0xffc27a, sunPower: 2.9,
    hemiSky: 0x86d6c8, hemiGround: 0x6a4a58, hemiPower: 1.85,
    skyTop: 0x1f6a7a, skyMid: 0xe0a094, skyHorizon: 0xf2a7b5, skyDeep: 0x0f4a5c, skyGlow: 0xff9a78, glowPower: 1.05,
    fog: 0x5c9fa0, fogNear: 170, fogFar: 740,
    cloud: 0xffd9b8, cloudGlow: 0x5a3a56,
    emissive: 1.9, lamps: 1.1, stars: 0.35, night: 0.7,
    water: 0xb4c8c8, exposure: 1.12, disc: 0xff8a6a, discPower: 0,
  },
};

const COLOR_KEYS = ['sun', 'hemiSky', 'hemiGround', 'skyTop', 'skyMid', 'skyHorizon', 'skyDeep', 'skyGlow', 'fog', 'cloud', 'cloudGlow', 'water', 'disc'];
const NUMBER_KEYS = ['keyEl', 'discEl', 'moon', 'sunPower', 'hemiPower', 'glowPower', 'fogNear', 'fogFar', 'emissive', 'lamps', 'stars', 'night', 'exposure', 'discPower'];
const ANGLE_KEYS = ['keyAz', 'discAz'];

const _a = new THREE.Color();
const _b = new THREE.Color();

export function makeEnv() {
  const env = {};
  for (const k of COLOR_KEYS) env[k] = new THREE.Color();
  for (const k of NUMBER_KEYS) env[k] = 0;
  for (const k of ANGLE_KEYS) env[k] = 0;
  env.keyDir = new THREE.Vector3();
  env.discDir = new THREE.Vector3();
  return env;
}

function dir(out, azDeg, elDeg) {
  const az = THREE.MathUtils.degToRad(azDeg);
  const el = THREE.MathUtils.degToRad(elDeg);
  return out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
}

function lerpAngle(a, b, t) {
  let d = ((b - a + 540) % 360) - 180;
  return a + d * t;
}

// Writes the blend of presets a and b (0 = a, 1 = b) into env.
export function blendEnv(env, a, b, t) {
  const A = PRESETS[a];
  const B = PRESETS[b];
  for (const k of COLOR_KEYS) env[k].copy(_a.setHex(A[k])).lerp(_b.setHex(B[k]), t);
  for (const k of NUMBER_KEYS) env[k] = lerp(A[k], B[k], t);
  for (const k of ANGLE_KEYS) env[k] = lerpAngle(A[k], B[k], t);
  dir(env.keyDir, env.keyAz, env.keyEl);
  dir(env.discDir, env.discAz, env.discEl);
  return env;
}

// The optional day cycle: golden -> dusk -> night -> day -> golden over `period` seconds.
const CYCLE = ['golden', 'dusk', 'night', 'day'];
export function cycleEnv(env, seconds, period = 120, order = CYCLE) {
  const u = ((seconds % period) + period) % period / period * order.length;
  const i = Math.floor(u);
  const a = order[i % order.length];
  const b = order[(i + 1) % order.length];
  const t = smoothstep(0.3, 0.9, u - i);
  blendEnv(env, a, b, t);
  return t < 0.5 ? a : b;
}
