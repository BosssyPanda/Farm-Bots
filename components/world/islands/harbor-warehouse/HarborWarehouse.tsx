"use client";

import type { ReactElement } from "react";
import { BoxMesh } from "@/components/world/islands/base/BoxMesh";
import { GableRoof } from "@/components/world/islands/base/GableRoof";
import { InstancedBoxes } from "@/components/world/islands/base/InstancedBoxes";
import { WORLD_COLORS } from "@/components/world/palette";
import { BASIN, HARBOR_CRATES, PIER, WAREHOUSE, WAREHOUSE_ROOF } from "./layout";

/** Harbor Warehouse: the long warehouse, the pier over its basin and a crate stack. */
export function HarborWarehouseLandmark(): ReactElement {
  return (
    <group>
      <BoxMesh box={WAREHOUSE} color={WORLD_COLORS.wall} roughness={0.9} />
      <GableRoof roof={WAREHOUSE_ROOF} color={WORLD_COLORS.roof} />
      <BoxMesh box={BASIN} color={WORLD_COLORS.water} roughness={0.15} castShadow={false} />
      <BoxMesh box={PIER} color={WORLD_COLORS.timber} roughness={0.9} />
      <InstancedBoxes boxes={HARBOR_CRATES} color={WORLD_COLORS.crate} roughness={0.85} />
    </group>
  );
}
