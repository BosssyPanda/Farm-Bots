"use client";

import type { ReactElement } from "react";
import { BoxMesh } from "@/components/world/islands/base/BoxMesh";
import { GableRoof } from "@/components/world/islands/base/GableRoof";
import { Windmill } from "@/components/world/islands/home-farm/Windmill";
import type { LandmarkProps } from "@/components/world/islands/landmarkProps";
import { WORLD_COLORS } from "@/components/world/palette";
import { MILL_HOUSE, MILL_HOUSE_ROOF, WORKS_WINDMILLS } from "./layout";

/** Windmill Works: two turning windmills (Home Farm's, reused) and the mill house between them. */
export function WindmillWorksLandmark({ turning }: LandmarkProps): ReactElement {
  return (
    <group>
      {WORKS_WINDMILLS.map((spec) => (
        <Windmill key={`${spec.x},${spec.z}`} spec={spec} turning={turning} />
      ))}
      <BoxMesh box={MILL_HOUSE} color={WORLD_COLORS.wall} roughness={0.9} />
      <GableRoof roof={MILL_HOUSE_ROOF} color={WORLD_COLORS.roof} />
    </group>
  );
}
