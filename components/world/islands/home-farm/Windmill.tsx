"use client";

import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ReactElement } from "react";
import { Matrix4, Quaternion, Vector3, type Group, type InstancedMesh } from "three";
import { WORLD_COLORS } from "@/components/world/palette";
import { WINDMILL_BLADE_COUNT, WINDMILL_HUB, windmillRotorHeight, type WindmillSpec } from "./layout";

type Triple = [number, number, number];

const BLADE_THICKNESS_M = 0.05;
/** Slow ambient turn, drawn at the display's rate (render governor ambient tier, founder answer line 183). */
const BLADE_TURN_RAD_PER_S = 0.6;
/** The first frame after an idle stretch can carry a delta of seconds; turn at most this long per frame. */
const MAX_STEP_S = 0.1;
const RISE_TOP_SCALE = 0.7;
const RISE_SEGMENTS = 16;

const scratchMatrix = new Matrix4();
const bladeTurn = new Quaternion();
const bladeOffset = new Vector3();
const UNIT_SCALE = new Vector3(1, 1, 1);
const ROTOR_AXIS = new Vector3(0, 0, 1);

interface WindmillProps {
  readonly spec: WindmillSpec;
  /** The blades turn slowly; false (reduced motion, the World Map) keeps them still. */
  readonly turning: boolean;
}

/** A windmill on its grass rise: square tower, hub and four instanced blades facing south, towards the camera. */
export function Windmill({ spec, turning }: WindmillProps): ReactElement {
  const rotor = useRef<Group>(null);
  const blades = useRef<InstancedMesh>(null);
  const riseCentre: Triple = [0, spec.riseHeight / 2, 0];
  const towerCentre: Triple = [0, spec.riseHeight + spec.towerHeight / 2, 0];
  const rotorAt: Triple = [0, windmillRotorHeight(spec), spec.towerWidth / 2 + WINDMILL_HUB.depth / 2];

  useLayoutEffect(() => {
    const mesh = blades.current;
    if (mesh === null) return;
    for (let blade = 0; blade < WINDMILL_BLADE_COUNT; blade += 1) {
      bladeTurn.setFromAxisAngle(ROTOR_AXIS, (blade / WINDMILL_BLADE_COUNT) * Math.PI * 2);
      bladeOffset.set(0, spec.bladeLength / 2, 0).applyQuaternion(bladeTurn);
      mesh.setMatrixAt(blade, scratchMatrix.compose(bladeOffset, bladeTurn, UNIT_SCALE));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [spec.bladeLength]);

  useFrame((_, delta) => {
    const turningRotor = rotor.current;
    if (turningRotor === null || !turning) return;
    turningRotor.rotation.z += BLADE_TURN_RAD_PER_S * Math.min(delta, MAX_STEP_S);
  });

  return (
    <group position={[spec.x, 0, spec.z]}>
      <mesh position={riseCentre} castShadow receiveShadow>
        <cylinderGeometry args={[spec.riseRadius * RISE_TOP_SCALE, spec.riseRadius, spec.riseHeight, RISE_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.grass} roughness={0.95} />
      </mesh>
      <mesh position={towerCentre} castShadow receiveShadow>
        <boxGeometry args={[spec.towerWidth, spec.towerHeight, spec.towerWidth]} />
        <meshStandardMaterial color={WORLD_COLORS.windmillTower} roughness={0.9} />
      </mesh>
      <group ref={rotor} position={rotorAt}>
        <mesh rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[WINDMILL_HUB.radius, WINDMILL_HUB.radius, WINDMILL_HUB.depth, WINDMILL_HUB.segments]} />
          <meshStandardMaterial color={WORLD_COLORS.windmillTower} roughness={0.8} />
        </mesh>
        <instancedMesh ref={blades} args={[undefined, undefined, WINDMILL_BLADE_COUNT]} castShadow>
          <boxGeometry args={[spec.bladeWidth, spec.bladeLength, BLADE_THICKNESS_M]} />
          <meshStandardMaterial color={WORLD_COLORS.windmillBlade} roughness={0.8} />
        </instancedMesh>
      </group>
    </group>
  );
}
