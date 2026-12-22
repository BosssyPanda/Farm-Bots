/**
 * The title's camera, as numbers only (no three.js, so the screen can read it before the live scene loads). The still
 * pictures are made with this camera; the live scene must show the same view in any window, so the window is a "cover"
 * crop of the picture: a window wider than the picture keeps its width and loses height, a narrower one keeps its
 * height and loses width (object-fit: cover does the same to the picture).
 */
const DEG = Math.PI / 180;

export const TITLE_VIEW = Object.freeze({
  /** Where the camera looks, in metres. */
  target: Object.freeze([0, 16, 0] as const),
  /** The distance at the design aspect (16:10), in metres; a narrower picture steps back so the name still fits. */
  dist: 84,
  designAspect: 1.6,
  azimuth: -4 * DEG,
  elevation: 9 * DEG,
  fov: 30,
});

export interface TitleLens {
  /** Vertical field of view in degrees. */
  readonly fov: number;
  /** Distance from the target in metres. */
  readonly dist: number;
}

/** The lens for a window of `windowAspect` showing the still picture made at `stillAspect`. */
export function titleLens(stillAspect: number, windowAspect: number): TitleLens {
  const dist = TITLE_VIEW.dist * Math.max(1, TITLE_VIEW.designAspect / stillAspect);
  if (windowAspect < stillAspect) return { fov: TITLE_VIEW.fov, dist };
  const half = Math.atan(Math.tan((TITLE_VIEW.fov / 2) * DEG) * (stillAspect / windowAspect));
  return { fov: (half * 2) / DEG, dist };
}

/** The camera's place for a lens and the target, in metres. */
export function titlePosition(dist: number): readonly [number, number, number] {
  const { target, azimuth, elevation } = TITLE_VIEW;
  return [
    target[0] + Math.sin(azimuth) * Math.cos(elevation) * dist,
    target[1] + Math.sin(elevation) * dist,
    target[2] + Math.cos(azimuth) * Math.cos(elevation) * dist,
  ];
}

/** Seconds the camera takes to fly into the farm when Play is pressed (the brief: at most 1.2). */
export const FLIGHT_SECONDS = 1.1;

/** Where the flight ends, in metres: low over the field in front of the barn, looking at it. */
export const FLIGHT_END = Object.freeze({ position: [-4, 7.5, 24] as const, target: [2, 6, -4] as const, fov: 46 });
