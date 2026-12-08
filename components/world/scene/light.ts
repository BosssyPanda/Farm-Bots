/**
 * Home Farm light (AGENTS.md §6.6 first pass): a warm low sun from the north-west, a sky/grass
 * hemisphere fill and exponential fog in the horizon colour. Shadow tuning is deferred.
 */
import type { Vec3 } from "@/components/world/camera/frame";
import { WORLD_COLORS } from "@/components/world/palette";

export const SUN = Object.freeze({ color: WORLD_COLORS.sun, intensity: 3, elevationDeg: 20, distanceM: 40 });
export const HEMISPHERE = Object.freeze({
  sky: WORLD_COLORS.hemisphereSky,
  ground: WORLD_COLORS.hemisphereGround,
  intensity: 1,
});
export const FOG = Object.freeze({ color: WORLD_COLORS.fog, density: 0.008 });
/** Default-quality shadows: one 1024 px map whose box covers the 18 x 16 m plateau. */
export const SHADOW = Object.freeze({ mapSize: 1024, extentM: 13, nearM: 1, farM: 80, normalBias: 0.02 });

const DEG_TO_RAD = Math.PI / 180;

/** Where the sun sits: north-west of the origin (x west, z north), `elevationDeg` above the ground. */
export function sunPosition(elevationDeg: number, distanceM: number): Vec3 {
  const elevation = elevationDeg * DEG_TO_RAD;
  const alongDiagonal = (distanceM * Math.cos(elevation)) / Math.SQRT2;
  return { x: -alongDiagonal, y: distanceM * Math.sin(elevation), z: -alongDiagonal };
}
