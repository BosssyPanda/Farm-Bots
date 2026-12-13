/**
 * Geometry every island shares, built once with its transform baked in, so an island scene draws it as
 * plain meshes and the World Map instances the same buffers nine times.
 */
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute } from "three";
import { KEEL, PLATEAU } from "./layout";

/** A 4-sided cylinder of this radius, turned 45°, has a 1 m square cross-section; scaling stretches it. */
const UNIT_SQUARE_RADIUS = Math.SQRT1_2;
const EIGHTH_TURN_RAD = Math.PI / 4;
const KEEL_SIDES = 4;

/** The grass slab: its top is the ground, y = 0. */
export function buildPlateauGeometry(): BufferGeometry {
  return new BoxGeometry(PLATEAU.width, PLATEAU.thickness, PLATEAU.depth).translate(0, -PLATEAU.thickness / 2, 0);
}

/** The rock keel: plateau-sized at the slab's underside, tapered to KEEL.bottomScale at its foot. */
export function buildKeelGeometry(): BufferGeometry {
  return new CylinderGeometry(UNIT_SQUARE_RADIUS, UNIT_SQUARE_RADIUS * KEEL.bottomScale, KEEL.depth, KEEL_SIDES, 1)
    .rotateY(EIGHTH_TURN_RAD)
    .scale(PLATEAU.width, 1, PLATEAU.depth)
    .translate(0, -PLATEAU.thickness - KEEL.depth / 2, 0);
}

/**
 * A gable roof: a triangular prism with its ridge along x, eaves at y = 0 and the ridge at `height`.
 * Faces wind counter-clockwise from outside; the underside is left open (walls close it).
 */
export function buildGableRoofGeometry(length: number, span: number, height: number): BufferGeometry {
  const [w, e, n, s] = [-length / 2, length / 2, -span / 2, span / 2];
  const triangles = [
    [w, 0, s, e, 0, s, e, height, 0],
    [w, 0, s, e, height, 0, w, height, 0],
    [e, 0, n, w, 0, n, w, height, 0],
    [e, 0, n, w, height, 0, e, height, 0],
    [e, 0, s, e, 0, n, e, height, 0],
    [w, 0, n, w, 0, s, w, height, 0],
  ].flat();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(triangles, 3));
  geometry.computeVertexNormals();
  return geometry;
}
