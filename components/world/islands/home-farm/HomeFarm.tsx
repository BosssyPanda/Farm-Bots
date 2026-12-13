"use client";

import { useLayoutEffect, useRef, type ReactElement } from "react";
import { Matrix4, Quaternion, Vector3, type InstancedMesh } from "three";
import { GroundDisc } from "@/components/world/islands/base/IslandBase";
import type { LandmarkProps } from "@/components/world/islands/landmarkProps";
import { WORLD_COLORS } from "@/components/world/palette";
import { BARN, POND, TREES, TREE_SHAPE, WINDMILL } from "./layout";
import { Windmill } from "./Windmill";

type Triple = [number, number, number];

/** A 4-sided cone of this radius, turned 45°, has a 1 m square base; a parent group's scale stretches it. */
const UNIT_SQUARE_RADIUS = Math.SQRT1_2;
const EIGHTH_TURN_RAD = Math.PI / 4;
const ROOF_OVERHANG = 1.12;
const TREE_SEGMENTS = 8;
const TRUNK_SEGMENTS = 6;
const POND_SEGMENTS = 32;

const BARN_WALLS_CENTRE: Triple = [0, BARN.wallHeight / 2, 0];
const BARN_ROOF_CENTRE: Triple = [0, BARN.wallHeight + BARN.roofHeight / 2, 0];
const BARN_ROOF_SPAN: Triple = [BARN.width * ROOF_OVERHANG, 1, BARN.depth * ROOF_OVERHANG];

const scratchMatrix = new Matrix4();
const scratchPosition = new Vector3();
const scratchScale = new Vector3();
const UPRIGHT = new Quaternion();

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

/** Home Farm's landmark (simple shapes, 1 unit = 1 m): barn, pond, windmill on its north-east rise, three trees. */
export function HomeFarmLandmark({ turning }: LandmarkProps): ReactElement {
  return (
    <group>
      <Barn />
      <GroundDisc spot={POND} color={WORLD_COLORS.water} roughness={0.15} segments={POND_SEGMENTS} />
      <Trees />
      <Windmill spec={WINDMILL} turning={turning} />
    </group>
  );
}
