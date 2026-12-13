"use client";

import type { ReactElement } from "react";
import { InstancedBoxes } from "@/components/world/islands/base/InstancedBoxes";
import { WORLD_COLORS } from "@/components/world/palette";
import { MARKET_CRATES, STALL_AWNINGS, STALL_COUNTERS, STALL_POSTS } from "./layout";

const AWNING_COLORS: ReadonlyArray<string> = [WORLD_COLORS.awningRed, WORLD_COLORS.awningBlue, WORLD_COLORS.awningGold];

/** Market Town: three stalls with awnings and a crate pile; one instanced mesh per part. */
export function MarketTownLandmark(): ReactElement {
  return (
    <group>
      <InstancedBoxes boxes={STALL_COUNTERS} color={WORLD_COLORS.timber} roughness={0.9} />
      <InstancedBoxes boxes={STALL_POSTS} color={WORLD_COLORS.timber} roughness={0.9} />
      <InstancedBoxes boxes={STALL_AWNINGS} colors={AWNING_COLORS} roughness={0.8} />
      <InstancedBoxes boxes={MARKET_CRATES} color={WORLD_COLORS.crate} roughness={0.85} />
    </group>
  );
}
