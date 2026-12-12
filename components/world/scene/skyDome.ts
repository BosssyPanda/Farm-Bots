/**
 * The gradient sky: an inside-out sphere whose vertex colours run from the horizon colour (at and
 * below the horizon) to the top colour straight up. Colours are mixed in three's linear working space.
 */
import { BufferAttribute, Color, SphereGeometry } from "three";

export const SKY_RADIUS_M = 180;
const SKY_SEGMENTS = { width: 32, height: 16 } as const;

export function buildSkyDomeGeometry(radius: number, topHex: string, horizonHex: string): SphereGeometry {
  const geometry = new SphereGeometry(radius, SKY_SEGMENTS.width, SKY_SEGMENTS.height);
  const positions = geometry.getAttribute("position");
  const top = new Color(topHex);
  const horizon = new Color(horizonHex);
  const mixed = new Color();
  const colours = new Float32Array(positions.count * 3);
  for (let index = 0; index < positions.count; index += 1) {
    const height = Math.min(1, Math.max(0, positions.getY(index) / radius));
    mixed.copy(horizon).lerp(top, height);
    colours.set([mixed.r, mixed.g, mixed.b], index * 3);
  }
  geometry.setAttribute("color", new BufferAttribute(colours, 3));
  return geometry;
}
