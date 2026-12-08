"use client";

import { Html } from "@react-three/drei";
import { useLayoutEffect, useRef, type ReactElement } from "react";
import { Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";
import { WORLD_COLORS } from "@/components/world/palette";
import styles from "@/components/world/scene/scene.module.css";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { WORLD_STRINGS as S } from "@/components/world/worldStrings";
import { BARN, BOSSY_PAD, BRASS_POST, KEEL, PLATEAU, POND, TREES, TREE_SHAPE } from "./layout";
import { Windmill } from "./Windmill";

type Triple = [number, number, number];

/** A 4-sided cylinder of this radius, turned 45°, has a 1 m square section; a parent group's scale stretches it. */
const UNIT_SQUARE_RADIUS = Math.SQRT1_2;
const EIGHTH_TURN_RAD = Math.PI / 4;
const ROOF_OVERHANG = 1.12;
const TREE_SEGMENTS = 8;
const TRUNK_SEGMENTS = 6;
const ORIGIN_LABEL_LIFT_M = 0.18;
/** Keeps the "0,0" label under the page's own overlays (drei's default z-index is in the millions). */
const LABEL_Z_RANGE = [1, 0];

const PLATEAU_CENTRE: Triple = [0, -PLATEAU.thickness / 2, 0];
const KEEL_CENTRE: Triple = [0, -PLATEAU.thickness - KEEL.depth / 2, 0];
const KEEL_SPAN: Triple = [PLATEAU.width, 1, PLATEAU.depth];
const BARN_WALLS_CENTRE: Triple = [0, BARN.wallHeight / 2, 0];
const BARN_ROOF_CENTRE: Triple = [0, BARN.wallHeight + BARN.roofHeight / 2, 0];
const BARN_ROOF_SPAN: Triple = [BARN.width * ROOF_OVERHANG, 1, BARN.depth * ROOF_OVERHANG];
const POST_CENTRE: Triple = [0, BRASS_POST.height / 2, 0];
const ORIGIN_LABEL_AT: Triple = [0, BRASS_POST.height + ORIGIN_LABEL_LIFT_M, 0];

const scratchMatrix = new Matrix4();
const scratchPosition = new Vector3();
const scratchScale = new Vector3();
const UPRIGHT = new Quaternion();

function Plateau(): ReactElement {
  return (
    <group>
      <mesh position={PLATEAU_CENTRE} receiveShadow>
        <boxGeometry args={[PLATEAU.width, PLATEAU.thickness, PLATEAU.depth]} />
        <meshStandardMaterial color={WORLD_COLORS.grass} roughness={0.95} />
      </mesh>
      <group position={KEEL_CENTRE} scale={KEEL_SPAN}>
        <mesh rotation-y={EIGHTH_TURN_RAD}>
          <cylinderGeometry args={[UNIT_SQUARE_RADIUS, UNIT_SQUARE_RADIUS * KEEL.bottomScale, KEEL.depth, 4, 1]} />
          <meshStandardMaterial color={WORLD_COLORS.rock} roughness={1} flatShading />
        </mesh>
      </group>
    </group>
  );
}

function Barn(): ReactElement {
  return (
    <group position={[BARN.x, 0, BARN.z]}>
      <mesh position={BARN_WALLS_CENTRE} castShadow receiveShadow>
        <boxGeometry args={[BARN.width, BARN.wallHeight, BARN.depth]} />
        <meshStandardMaterial color={WORLD_COLORS.barnWall} roughness={0.9} />
      </mesh>
      <group position={BARN_ROOF_CENTRE} scale={BARN_ROOF_SPAN}>
        <mesh rotation-y={EIGHTH_TURN_RAD} castShadow>
          <coneGeometry args={[UNIT_SQUARE_RADIUS, BARN.roofHeight, 4]} />
          <meshStandardMaterial color={WORLD_COLORS.barnRoof} roughness={0.85} flatShading />
        </mesh>
      </group>
    </group>
  );
}

/** The brass stake on tile (0, 0)'s north-west corner, labelled in the DOM (no 3D text, no font download). */
function OriginPost(): ReactElement {
  return (
    <group position={[BRASS_POST.x, 0, BRASS_POST.z]}>
      <mesh position={POST_CENTRE} castShadow>
        <cylinderGeometry args={[BRASS_POST.radius, BRASS_POST.radius, BRASS_POST.height, TREE_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.brass} metalness={0.4} roughness={0.4} />
      </mesh>
      <Html position={ORIGIN_LABEL_AT} center zIndexRange={LABEL_Z_RANGE} pointerEvents="none">
        <span className={styles.originMarker} aria-hidden>
          {S.originMarker}
        </span>
      </Html>
    </group>
  );
}

interface DiscProps {
  readonly spot: { readonly x: number; readonly z: number; readonly radius: number; readonly height: number };
  readonly color: string;
  readonly roughness: number;
  readonly segments: number;
}

/** A flat disc on the plateau: Bossy's pad, the pond. */
function Disc({ spot, color, roughness, segments }: DiscProps): ReactElement {
  return (
    <mesh position={[spot.x, spot.height / 2, spot.z]} receiveShadow>
      <cylinderGeometry args={[spot.radius, spot.radius, spot.height, segments]} />
      <meshStandardMaterial color={color} roughness={roughness} />
    </mesh>
  );
}

/** Three cone trees south of the field: one instanced mesh for the crowns, one for the trunks. */
function Trees(): ReactElement {
  const crowns = useRef<InstancedMesh>(null);
  const trunks = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const crownMesh = crowns.current;
    const trunkMesh = trunks.current;
    if (crownMesh === null || trunkMesh === null) return;
    TREES.forEach((tree, index) => {
      scratchPosition.set(tree.x, TREE_SHAPE.trunkHeight + TREE_SHAPE.foliageHeight / 2, tree.z);
      crownMesh.setMatrixAt(index, scratchMatrix.compose(scratchPosition, UPRIGHT, scratchScale.set(tree.radius, 1, tree.radius)));
      trunkMesh.setMatrixAt(index, scratchMatrix.makeTranslation(tree.x, TREE_SHAPE.trunkHeight / 2, tree.z));
    });
    for (const mesh of [crownMesh, trunkMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, []);
  return (
    <>
      <instancedMesh ref={crowns} args={[undefined, undefined, TREES.length]} castShadow receiveShadow>
        <coneGeometry args={[1, TREE_SHAPE.foliageHeight, TREE_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.foliage} roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, TREES.length]} castShadow>
        <cylinderGeometry args={[TREE_SHAPE.trunkRadius, TREE_SHAPE.trunkRadius, TREE_SHAPE.trunkHeight, TRUNK_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.trunk} roughness={1} />
      </instancedMesh>
    </>
  );
}

interface HomeFarmProps {
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
}

/** Home Farm placeholder (simple shapes, 1 unit = 1 m): plateau on a rock keel, barn, origin post, pad, pond, windmill, trees. */
export function HomeFarm({ activity, reducedMotion }: HomeFarmProps): ReactElement {
  return (
    <group>
      <Plateau />
      <Barn />
      <OriginPost />
      <Disc spot={BOSSY_PAD} color={WORLD_COLORS.pad} roughness={0.9} segments={24} />
      <Disc spot={POND} color={WORLD_COLORS.water} roughness={0.15} segments={32} />
      <Trees />
      <Windmill activity={activity} reducedMotion={reducedMotion} />
    </group>
  );
}
