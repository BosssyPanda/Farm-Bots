/**
 * Placeholder Bossy: v1's code-built panda (components/IslandFarm.tsx, buildPanda, near line 661),
 * copied as a quick port. v1's wings are left out (Bossy wears a drone-pack, not wings) and each
 * material's pieces are merged into one geometry, so Bossy costs 4 draw calls. Scaled to about 1.1 m
 * with the feet at y = 0, facing +z (towards the default camera). The approved V2 model replaces it.
 */
import {
  Box3,
  BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Matrix4,
  Quaternion,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const BOSSY_HEIGHT_M = 1.1;

export const PANDA_PARTS = ["white", "black", "dark", "hat"] as const;
export type PandaPart = (typeof PANDA_PARTS)[number];
export type PandaGeometry = Readonly<Record<PandaPart, BufferGeometry>>;

type Triple = readonly [number, number, number];

interface Piece {
  readonly part: PandaPart;
  readonly geometry: () => BufferGeometry;
  readonly at: Triple;
  readonly scale?: Triple;
  readonly rollZ?: number;
}

const SIDES = [-1, 1] as const;
const UNIT_SCALE: Triple = [1, 1, 1];

const sphere = (radius: number, width: number, height: number) => (): BufferGeometry =>
  new SphereGeometry(radius, width, height);
const capsule = (radius: number, length: number) => (): BufferGeometry => new CapsuleGeometry(radius, length, 6, 12);

/** v1's numbers, unchanged: positions, radii, segment counts and squash scales. */
function pieces(): Piece[] {
  const centre: Piece[] = [
    { part: "white", geometry: sphere(0.42, 28, 22), at: [0, 0, 0], scale: [1, 0.96, 0.88] },
    { part: "black", geometry: sphere(0.425, 28, 22), at: [0, 0.12, 0], scale: [1.01, 0.42, 0.9] },
    { part: "white", geometry: sphere(0.3, 28, 22), at: [0, 0.5, 0.12] },
    { part: "white", geometry: sphere(0.15, 22, 18), at: [0, 0.42, 0.36], scale: [1, 0.78, 0.9] },
    { part: "dark", geometry: sphere(0.05, 14, 12), at: [0, 0.44, 0.49], scale: [1.3, 0.85, 1] },
    { part: "white", geometry: sphere(0.11, 18, 14), at: [0, -0.05, -0.42] },
    { part: "hat", geometry: () => new CylinderGeometry(0.37, 0.37, 0.04, 22), at: [0, 0.74, 0.08] },
    { part: "hat", geometry: () => new ConeGeometry(0.23, 0.26, 22), at: [0, 0.88, 0.08] },
  ];
  const paired = SIDES.flatMap((sx): Piece[] => [
    { part: "black", geometry: capsule(0.11, 0.18), at: [0.34 * sx, 0, 0.05], rollZ: sx * 0.55 },
    { part: "black", geometry: capsule(0.12, 0.15), at: [0.19 * sx, -0.34, 0.08] },
    { part: "black", geometry: sphere(0.115, 20, 16), at: [0.2 * sx, 0.73, 0.06], scale: [1, 1, 0.7] },
    { part: "black", geometry: sphere(0.095, 18, 14), at: [0.12 * sx, 0.52, 0.35], scale: [0.8, 1.35, 0.5], rollZ: sx * 0.55 },
    { part: "dark", geometry: sphere(0.032, 14, 12), at: [0.12 * sx, 0.5, 0.42] },
    { part: "white", geometry: sphere(0.011, 8, 6), at: [0.135 * sx, 0.525, 0.44] },
  ]);
  return [...centre, ...paired];
}

function placed(piece: Piece): BufferGeometry {
  const matrix = new Matrix4().compose(
    new Vector3(...piece.at),
    new Quaternion().setFromEuler(new Euler(0, 0, piece.rollZ ?? 0)),
    new Vector3(...(piece.scale ?? UNIT_SCALE)),
  );
  return piece.geometry().applyMatrix4(matrix);
}

function merged(geometries: BufferGeometry[], part: PandaPart): BufferGeometry {
  const result = mergeGeometries(geometries, false);
  geometries.forEach((geometry) => geometry.dispose());
  if (result === null) throw new Error(`could not merge the panda's ${part} pieces`);
  return result;
}

function unionBounds(geometries: PandaGeometry): Box3 {
  const bounds = new Box3();
  for (const part of PANDA_PARTS) {
    const geometry = geometries[part];
    geometry.computeBoundingBox();
    if (geometry.boundingBox === null) throw new Error(`the panda's ${part} geometry has no bounding box`);
    bounds.union(geometry.boundingBox);
  }
  return bounds;
}

/** Builds the four merged geometries, scaled to BOSSY_HEIGHT_M with the feet at y = 0 and centred on x. */
export function buildPandaGeometry(): PandaGeometry {
  const all = pieces();
  const byPart = Object.fromEntries(
    PANDA_PARTS.map((part) => [part, merged(all.filter((piece) => piece.part === part).map(placed), part)]),
  ) as Record<PandaPart, BufferGeometry>;
  const bounds = unionBounds(byPart);
  const scale = BOSSY_HEIGHT_M / (bounds.max.y - bounds.min.y);
  const centreX = (bounds.min.x + bounds.max.x) / 2;
  const fit = new Matrix4()
    .makeScale(scale, scale, scale)
    .premultiply(new Matrix4().makeTranslation(-centreX * scale, -bounds.min.y * scale, 0));
  for (const part of PANDA_PARTS) byPart[part].applyMatrix4(fit);
  return byPart;
}
