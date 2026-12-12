"use client";

import type { ReactElement } from "react";
import { CylinderMesh } from "@/components/world/islands/base/CylinderMesh";
import { WORLD_COLORS } from "@/components/world/palette";
import { LIGHTHOUSE_BODY, LIGHTHOUSE_CAP, LIGHTHOUSE_LAMP } from "./layout";

const LAMP = LIGHTHOUSE_LAMP;

/** Signal Lighthouse: the tapered tower, its cap and the lamp, drawn unlit and untone-mapped so it shows sun #FFD27A. */
export function SignalLighthouseLandmark(): ReactElement {
  return (
    <group>
      <CylinderMesh spec={LIGHTHOUSE_BODY} color={WORLD_COLORS.lighthouse} roughness={0.8} />
      <mesh position={[LAMP.x, LAMP.y + LAMP.height / 2, LAMP.z]}>
        <cylinderGeometry args={[LAMP.radiusTop, LAMP.radiusBottom, LAMP.height, LAMP.segments]} />
        <meshBasicMaterial color={WORLD_COLORS.lamp} toneMapped={false} />
      </mesh>
      <CylinderMesh spec={LIGHTHOUSE_CAP} color={WORLD_COLORS.lighthouseCap} roughness={0.8} flatShading />
    </group>
  );
}
