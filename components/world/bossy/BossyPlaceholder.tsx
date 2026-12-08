"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactElement } from "react";
import { MathUtils, type Group } from "three";
import { tileCenter, type FieldPlacement } from "@/components/world/cursor/pick";
import { SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";
import { WORLD_COLORS } from "@/components/world/palette";
import type { SceneActivity } from "@/components/world/scene/sceneBridge";
import type { FarmModel } from "@/lib/sim/farmModel";
import { PANDA_PARTS, buildPandaGeometry, type PandaPart } from "./pandaGeometry";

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

interface BossyPlaceholderProps {
  readonly model: FarmModel;
  readonly placement: FieldPlacement;
  readonly activity: SceneActivity;
  readonly reducedMotion: boolean;
}

/** Placeholder Bossy (v1's code-built panda, about 1.1 m): stands on the drone's tile and glides between tiles. */
export function BossyPlaceholder({ model, placement, activity, reducedMotion }: BossyPlaceholderProps): ReactElement {
  const body = useRef<Group>(null);
  const geometry = useMemo(() => buildPandaGeometry(), []);
  useEffect(() => () => PANDA_PARTS.forEach((part) => geometry[part].dispose()), [geometry]);
  useEffect(() => () => activity.setBossyMoving(false), [activity]);

  useLayoutEffect(() => {
    const bossy = body.current;
    if (bossy === null) return;
    const spot = tileCenter(placement, { x: model.droneX, y: model.droneY });
    bossy.position.set(spot.x, SOIL_HEIGHT_M, spot.z);
  }, [model, placement]);

  useFrame((_, delta) => {
    const bossy = body.current;
    if (bossy === null) return;
    const spot = tileCenter(placement, { x: model.droneX, y: model.droneY });
    const step = reducedMotion ? Number.POSITIVE_INFINITY : Math.min(delta, MAX_STEP_S);
    bossy.position.x = MathUtils.damp(bossy.position.x, spot.x, DAMPING_PER_S, step);
    bossy.position.z = MathUtils.damp(bossy.position.z, spot.z, DAMPING_PER_S, step);
    const moving = Math.hypot(spot.x - bossy.position.x, spot.z - bossy.position.z) > ARRIVED_M;
    if (!moving) bossy.position.set(spot.x, SOIL_HEIGHT_M, spot.z);
    activity.setBossyMoving(moving);
  });

  return (
    <group ref={body}>
      {PANDA_PARTS.map((part) => (
        <mesh key={part} geometry={geometry[part]} castShadow>
          <meshStandardMaterial color={PART_COLORS[part]} roughness={PART_ROUGHNESS[part]} />
        </mesh>
      ))}
    </group>
  );
}
