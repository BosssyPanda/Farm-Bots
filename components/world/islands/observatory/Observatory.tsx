"use client";

import type { ReactElement } from "react";
import { CylinderMesh } from "@/components/world/islands/base/CylinderMesh";
import { WORLD_COLORS } from "@/components/world/palette";
import { DOME, OBSERVATORY_BASE, TELESCOPE } from "./layout";

const TELESCOPE_SEGMENTS = 10;

/** Observatory: the round base, its dome and the brass telescope. */
export function ObservatoryLandmark(): ReactElement {
  return (
    <group>
      <CylinderMesh spec={OBSERVATORY_BASE} color={WORLD_COLORS.wall} roughness={0.9} />
      <mesh position={[DOME.x, DOME.y, DOME.z]} castShadow receiveShadow>
        <sphereGeometry args={[DOME.radius, DOME.widthSegments, DOME.heightSegments, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={WORLD_COLORS.dome} roughness={0.6} />
      </mesh>
      <mesh position={[TELESCOPE.x, TELESCOPE.y, TELESCOPE.z]} rotation-x={TELESCOPE.tiltX ?? 0} castShadow>
        <cylinderGeometry args={[TELESCOPE.width / 2, TELESCOPE.width / 2, TELESCOPE.height, TELESCOPE_SEGMENTS]} />
        <meshStandardMaterial color={WORLD_COLORS.brass} metalness={0.4} roughness={0.45} />
      </mesh>
    </group>
  );
}
