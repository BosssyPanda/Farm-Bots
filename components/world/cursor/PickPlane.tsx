"use client";

import type { ThreeEvent } from "@react-three/fiber";
import type { ReactElement } from "react";
import { SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";
import { hoverTile, useSelectionStore, type TileRef } from "@/lib/stores/selection";
import { placementRect, worldPointToTile, type FieldPlacement } from "./pick";

/** A press that travels further than this (px) is a camera drag, not a click. */
const CLICK_SLOP_PX = 4;
/** Within one tile, the tooltip follows the pointer once it has moved this far (px). */
const TOOLTIP_FOLLOW_PX = 6;
const FLAT_ON_GROUND_RAD = -Math.PI / 2;

interface PickPlaneProps {
  readonly placement: FieldPlacement;
  readonly onPin: (tile: TileRef) => void;
}

function hoverAt(placement: FieldPlacement, event: ThreeEvent<PointerEvent>): void {
  const tile = worldPointToTile(placement, event.point.x, event.point.z);
  if (tile === null) {
    hoverTile(null);
    return;
  }
  const { clientX, clientY } = event.nativeEvent;
  const current = useSelectionStore.getState().hoveredTile;
  const sameTile = current !== null && current.x === tile.x && current.y === tile.y;
  if (sameTile && Math.hypot(current.screenX - clientX, current.screenY - clientY) < TOOLTIP_FOLLOW_PX) return;
  hoverTile({ x: tile.x, y: tile.y, screenX: clientX, screenY: clientY });
}

/**
 * The one invisible plane the pointer hits over the field (crops are never raycast): the hit point
 * gives the tile. Hover feeds selection.hoveredTile; a click (not a drag) pins.
 */
export function PickPlane({ placement, onPin }: PickPlaneProps): ReactElement {
  const rect = placementRect(placement);
  const pinAt = (event: ThreeEvent<MouseEvent>): void => {
    if (event.delta > CLICK_SLOP_PX) return;
    const tile = worldPointToTile(placement, event.point.x, event.point.z);
    if (tile !== null) onPin(tile);
  };
  return (
    <mesh
      position={[rect.centerX, SOIL_HEIGHT_M, rect.centerZ]}
      rotation-x={FLAT_ON_GROUND_RAD}
      visible={false}
      onPointerMove={(event) => hoverAt(placement, event)}
      onPointerOut={() => hoverTile(null)}
      onClick={pinAt}
    >
      <planeGeometry args={[rect.width, rect.depth]} />
    </mesh>
  );
}
