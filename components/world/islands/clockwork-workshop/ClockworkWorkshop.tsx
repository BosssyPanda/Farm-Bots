"use client";

import type { ReactElement } from "react";
import { BoxMesh } from "@/components/world/islands/base/BoxMesh";
import { InstancedBoxes } from "@/components/world/islands/base/InstancedBoxes";
import { WORLD_COLORS } from "@/components/world/palette";
import { GEAR, GEAR_TEETH, WORKSHOP } from "./layout";

const QUARTER_TURN_RAD = Math.PI / 2;

/** Clockwork Workshop: the workshop block and one large brass gear. */
export function ClockworkWorkshopLandmark(): ReactElement {
  return (
    <group>
      <BoxMesh box={WORKSHOP} color={WORLD_COLORS.wall} roughness={0.9} />
      <mesh position={[GEAR.x, GEAR.y, GEAR.z]} rotation-x={QUARTER_TURN_RAD} castShadow receiveShadow>
        <cylinderGeometry args={[GEAR.radius, GEAR.radius, GEAR.thickness, GEAR.segments]} />
        <meshStandardMaterial color={WORLD_COLORS.brass} metalness={0.4} roughness={0.45} />
      </mesh>
      <InstancedBoxes boxes={GEAR_TEETH} color={WORLD_COLORS.brass} roughness={0.45} metalness={0.4} />
    </group>
  );
}
