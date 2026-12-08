"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, type ReactElement } from "react";
import { Matrix4, Quaternion, Vector3, type Group, type InstancedMesh } from "three";
import { WORLD_COLORS } from "@/components/world/palette";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import { WINDMILL } from "./layout";

type Triple = [number, number, number];

const BLADE_COUNT = 4;
const BLADE_THICKNESS_M = 0.05;
/** Slow ambient turn; 30 fps is enough for it (render governor ambient tier). */
const BLADE_TURN_RAD_PER_S = 0.6;
/** The first frame after an idle stretch can carry a delta of seconds; turn at most this long per frame. */
const MAX_STEP_S = 0.1;
const HUB = { radius: 0.16, depth: 0.2, inset: 0.3, segments: 12 } as const;
const RISE_TOP_SCALE = 0.7;
const RISE_SEGMENTS = 16;

const RISE_CENTRE: Triple = [0, WINDMILL.riseHeight / 2, 0];
const TOWER_CENTRE: Triple = [0, WINDMILL.riseHeight + WINDMILL.towerHeight / 2, 0];
/** The rotor faces south, towards the default camera. */
const ROTOR_AT: Triple = [0, WINDMILL.riseHeight + WINDMILL.towerHeight - HUB.inset, WINDMILL.towerWidth / 2 + HUB.depth / 2];

const scratchMatrix = new Matrix4();
const bladeTurn = new Quaternion();
const bladeOffset = new Vector3();
const UNIT_SCALE = new Vector3(1, 1, 1);
const ROTOR_AXIS = new Vector3(0, 0, 1);

interface WindmillProps {
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
}

/** The windmill on the north-east rise. Its blades turn slowly; under reduced motion they stand still. */
export function Windmill({ activity, reducedMotion }: WindmillProps): ReactElement {
  const rotor = useRef<Group>(null);
  const blades = useRef<InstancedMesh>(null);

  useEffect(() => {
    activity.setAmbient(!reducedMotion);
    return () => activity.setAmbient(false);
  }, [activity, reducedMotion]);

  useLayoutEffect(() => {
    const mesh = blades.current;
    if (mesh === null) return;
    for (let blade = 0; blade < BLADE_COUNT; blade += 1) {
      bladeTurn.setFromAxisAngle(ROTOR_AXIS, (blade / BLADE_COUNT) * Math.PI * 2);
      bladeOffset.set(0, WINDMILL.bladeLength / 2, 0).applyQuaternion(bladeTurn);
      mesh.setMatrixAt(blade, scratchMatrix.compose(bladeOffset, bladeTurn, UNIT_SCALE));
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);

  useFrame((_, delta) => {
    const turning = rotor.current;
    if (turning === null || reducedMotion) return;
    turning.rotation.z += BLADE_TURN_RAD_PER_S * Math.min(delta, MAX_STEP_S);
  });

  return (
    <group position={[WINDMILL.x, 0, WINDMILL.z]}>
      <mesh position={RISE_CENTRE} castShadow receiveShadow>
        <cylinderGeometry args={[WINDMILL.riseRadius * RISE_TOP_SCALE, WINDMILL.riseRadius, WINDMILL.riseHeight, RISE_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.grass} roughness={0.95} />
      </mesh>
      <mesh position={TOWER_CENTRE} castShadow receiveShadow>
        <boxGeometry args={[WINDMILL.towerWidth, WINDMILL.towerHeight, WINDMILL.towerWidth]} />
        <meshStandardMaterial color={WORLD_COLORS.windmillTower} roughness={0.9} />
      </mesh>
      <group ref={rotor} position={ROTOR_AT}>
        <mesh rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[HUB.radius, HUB.radius, HUB.depth, HUB.segments]} />
          <meshStandardMaterial color={WORLD_COLORS.windmillTower} roughness={0.8} />
        </mesh>
        <instancedMesh ref={blades} args={[undefined, undefined, BLADE_COUNT]} castShadow>
          <boxGeometry args={[WINDMILL.bladeWidth, WINDMILL.bladeLength, BLADE_THICKNESS_M]} />
          <meshStandardMaterial color={WORLD_COLORS.windmillBlade} roughness={0.8} />
        </instancedMesh>
      </group>
    </group>
  );
}
