"use client";

import type { ReactElement } from "react";
import { SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";
import { WORLD_COLORS } from "@/components/world/palette";
import { useSelectionStore, type SelectionState } from "@/lib/stores/selection";
import { tileCenter, type FieldPlacement } from "./pick";

/** A square ring: 4 segments starting at 45° put the corners on the diagonals. */
const RING_SEGMENTS = 4;
const RING_START_RAD = Math.PI / 4;
/** Corner radii of the outline's outer and inner squares: the tile's edge (half-side 0.5 m) and 8 cm in. */
const OUTER_RADIUS_M = 0.5 * Math.SQRT2;
const INNER_RADIUS_M = 0.42 * Math.SQRT2;
/** Just above the soil, so the outline never flickers into it. */
const LIFT_M = 0.01;
const FLAT_ON_GROUND_RAD = -Math.PI / 2;
const ABOVE_FIELD_ORDER = 1;

const selectHoverX = (state: SelectionState): number | null => state.hoveredTile?.x ?? null;
const selectHoverY = (state: SelectionState): number | null => state.hoveredTile?.y ?? null;

/** The accent outline on the hovered tile (pointer or keyboard cursor). */
export function TileOutline({ placement }: { readonly placement: FieldPlacement }): ReactElement {
  const x = useSelectionStore(selectHoverX);
  const y = useSelectionStore(selectHoverY);
  const centre = x === null || y === null ? null : tileCenter(placement, { x, y });
  return (
    <mesh
      visible={centre !== null}
      position={[centre?.x ?? 0, SOIL_HEIGHT_M + LIFT_M, centre?.z ?? 0]}
      rotation-x={FLAT_ON_GROUND_RAD}
      renderOrder={ABOVE_FIELD_ORDER}
    >
      <ringGeometry args={[INNER_RADIUS_M, OUTER_RADIUS_M, RING_SEGMENTS, 1, RING_START_RAD]} />
      <meshBasicMaterial color={WORLD_COLORS.cursor} toneMapped={false} />
    </mesh>
  );
}
