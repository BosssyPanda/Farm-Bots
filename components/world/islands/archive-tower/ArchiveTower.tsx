"use client";

import type { ReactElement } from "react";
import { CylinderMesh } from "@/components/world/islands/base/CylinderMesh";
import { WORLD_COLORS } from "@/components/world/palette";
import { TOWER, TOWER_ROOF } from "./layout";

/** Archive Tower: the stone tower and its cone roof. */
export function ArchiveTowerLandmark(): ReactElement {
  return (
    <group>
      <CylinderMesh spec={TOWER} color={WORLD_COLORS.stone} roughness={0.95} />
      <CylinderMesh spec={TOWER_ROOF} color={WORLD_COLORS.roof} roughness={0.85} flatShading />
    </group>
  );
}
