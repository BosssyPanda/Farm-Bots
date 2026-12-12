"use client";

import type { ReactElement } from "react";
import { InstancedBoxes } from "@/components/world/islands/base/InstancedBoxes";
import { WORLD_COLORS } from "@/components/world/palette";
import { HEDGES } from "./layout";

/** Hedge Maze: the hedge walls, one instanced mesh. */
export function HedgeMazeLandmark(): ReactElement {
  return <InstancedBoxes boxes={HEDGES} color={WORLD_COLORS.hedge} roughness={1} />;
}
