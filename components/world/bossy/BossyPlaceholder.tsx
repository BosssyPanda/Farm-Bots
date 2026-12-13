"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactElement, type RefObject } from "react";
import { BoxGeometry, MathUtils, Matrix4, type Group, type InstancedMesh } from "three";
import { placementRect, tileCenter, type FieldPlacement } from "@/components/world/cursor/pick";
import { SOIL_HEIGHT_M } from "@/components/world/islands/base/layout";
import { WORLD_COLORS } from "@/components/world/palette";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import type { FarmModel } from "@/lib/sim/farmModel";
import { usePlaybackStore } from "@/lib/stores/playback";
import { PANDA_PARTS, buildPandaGeometry, type PandaPart } from "./pandaGeometry";
import { RESTING, faceToward, prepGoal, prepHeight, prepMoving, stepPrep, type PrepState, type RunPhase } from "./prep";
import { ROTOR_BLADE, ROTOR_COUNT, rotorMatrix } from "./rotors";

/** Frame-rate-independent damping toward the drone tile (MathUtils.damp), per second. */
const DAMPING_PER_S = 8;
/** The first frame after an idle stretch can carry a delta of seconds; damp at most this long per frame. */
const MAX_STEP_S = 0.1;
/** Closer than this, Bossy has arrived and the governor may stop drawing. */
const ARRIVED_M = 0.005;

const PART_COLORS: Readonly<Record<PandaPart, string>> = {
  white: WORLD_COLORS.pandaWhite,
  black: WORLD_COLORS.pandaBlack,
  dark: WORLD_COLORS.pandaDark,
  hat: WORLD_COLORS.pandaHat,
};
const PART_ROUGHNESS: Readonly<Record<PandaPart, number>> = { white: 0.85, black: 0.85, dark: 0.3, hat: 0.8 };
const scratchMatrix = new Matrix4();

interface BossyPlaceholderProps {
  readonly model: FarmModel;
  readonly placement: FieldPlacement;
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
  /** The run's phase: waiting is Bossy's prep (lift, bob, rotors), replay keeps the rotors turning. */
  readonly runPhase: RunPhase;
}

/** Glides the body toward the drone's tile; returns whether it is still on its way. */
function glide(bossy: Group, placement: FieldPlacement, model: FarmModel, delta: number, reducedMotion: boolean): boolean {
  const spot = tileCenter(placement, { x: model.droneX, y: model.droneY });
  const step = reducedMotion ? Number.POSITIVE_INFINITY : Math.min(delta, MAX_STEP_S);
  bossy.position.x = MathUtils.damp(bossy.position.x, spot.x, DAMPING_PER_S, step);
  bossy.position.z = MathUtils.damp(bossy.position.z, spot.z, DAMPING_PER_S, step);
  const moving = Math.hypot(spot.x - bossy.position.x, spot.z - bossy.position.z) > ARRIVED_M;
  if (!moving) bossy.position.set(spot.x, SOIL_HEIGHT_M, spot.z);
  return moving;
}

/** Puts the prep on screen: the pose group's lift, bob and turn, and each rotor blade's angle. */
function showPrep(pose: Group, rotors: InstancedMesh, state: PrepState): void {
  pose.position.y = prepHeight(state);
  pose.rotation.y = state.yaw;
  for (let index = 0; index < ROTOR_COUNT; index += 1) rotors.setMatrixAt(index, rotorMatrix(scratchMatrix, index, state.rotorAngle));
  rotors.instanceMatrix.needsUpdate = true;
}

function useBossyGeometry(): { readonly panda: ReturnType<typeof buildPandaGeometry>; readonly blade: BoxGeometry } {
  const panda = useMemo(() => buildPandaGeometry(), []);
  const blade = useMemo(() => new BoxGeometry(ROTOR_BLADE.length, ROTOR_BLADE.thickness, ROTOR_BLADE.width), []);
  useEffect(
    () => () => {
      PANDA_PARTS.forEach((part) => panda[part].dispose());
      blade.dispose();
    },
    [panda, blade],
  );
  return { panda, blade };
}

interface PrepRefs {
  readonly pose: RefObject<Group | null>;
  readonly rotors: RefObject<InstancedMesh | null>;
  readonly state: RefObject<PrepState>;
}

/** Steps the prep once per drawn frame; returns whether it still moves. */
function stepShownPrep(refs: PrepRefs, bossy: Group, placement: FieldPlacement, props: { readonly runPhase: RunPhase; readonly reducedMotion: boolean }, delta: number): boolean {
  const pose = refs.pose.current;
  const rotors = refs.rotors.current;
  if (pose === null || rotors === null) return false;
  const field = placementRect(placement);
  const yaw = faceToward(bossy.position.x, bossy.position.z, field.centerX, field.centerZ);
  const goal = prepGoal(props.runPhase, usePlaybackStore.getState().playing, props.reducedMotion, yaw);
  refs.state.current = stepPrep(refs.state.current, goal, delta, props.reducedMotion);
  showPrep(pose, rotors, refs.state.current);
  return prepMoving(refs.state.current, goal);
}

/**
 * Placeholder Bossy (v1's code-built panda, about 1.1 m, plus four placeholder rotors): stands on the drone's
 * tile and glides between tiles. While a run waits he preps (prep.ts): rotors spin up, he lifts 0.3 m and bobs
 * facing the field; under reduced motion that is a still, lifted pose.
 */
export function BossyPlaceholder({ model, placement, activity, reducedMotion, runPhase }: BossyPlaceholderProps): ReactElement {
  const body = useRef<Group>(null);
  const pose = useRef<Group>(null);
  const rotors = useRef<InstancedMesh>(null);
  const state = useRef<PrepState>(RESTING);
  const { panda, blade } = useBossyGeometry();
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => () => activity.setBossyMoving(false), [activity]);
  // A new phase starts on the next drawn frame; under reduced motion that one frame is the whole change.
  useEffect(() => invalidate(), [invalidate, runPhase]);

  useLayoutEffect(() => {
    const bossy = body.current;
    if (bossy === null) return;
    const spot = tileCenter(placement, { x: model.droneX, y: model.droneY });
    bossy.position.set(spot.x, SOIL_HEIGHT_M, spot.z);
  }, [model, placement]);

  useFrame((_, delta) => {
    const bossy = body.current;
    if (bossy === null) return;
    const gliding = glide(bossy, placement, model, delta, reducedMotion);
    const prepping = stepShownPrep({ pose, rotors, state }, bossy, placement, { runPhase, reducedMotion }, delta);
    activity.setBossyMoving(gliding || prepping);
  });

  return (
    <group ref={body}>
      <group ref={pose}>
        {PANDA_PARTS.map((part) => (
          <mesh key={part} geometry={panda[part]} castShadow>
            <meshStandardMaterial color={PART_COLORS[part]} roughness={PART_ROUGHNESS[part]} />
          </mesh>
        ))}
        <instancedMesh ref={rotors} args={[blade, undefined, ROTOR_COUNT]} frustumCulled={false}>
          <meshStandardMaterial color={WORLD_COLORS.pandaDark} roughness={0.4} />
        </instancedMesh>
      </group>
    </group>
  );
}
