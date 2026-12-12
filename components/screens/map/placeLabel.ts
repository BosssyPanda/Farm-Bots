/**
 * Where an island label goes: its MAP_LABEL_BOX around the projected anchor
 * (x from anchor.x - width/2, y from anchor.y + top), clamped to [world]'s 16 px
 * edge margin (MAP_EDGE_SPARE_PX) inside the map container so a label, and the focus ring on it, never leaves
 * the window. [world] guarantees no clamping at 1024 x 768, 1280 x 720,
 * 1440 x 900 and 1920 x 1080; at other sizes the clamp keeps every island
 * reachable. An anchor that is not a finite number is [world]'s bug: it throws.
 */
import { MAP_EDGE_SPARE_PX, type ScreenAnchor } from "@/components/world/map/mapCamera";

export interface LabelBox {
  readonly width: number;
  readonly height: number;
  readonly top: number;
}

export interface LabelPosition {
  readonly left: number;
  readonly top: number;
}

interface Size {
  readonly width: number;
  readonly height: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function placeLabel(anchor: ScreenAnchor, container: Size, box: LabelBox): LabelPosition {
  if (!Number.isFinite(anchor.x) || !Number.isFinite(anchor.y)) {
    throw new RangeError(`map anchor (${anchor.x}, ${anchor.y}) is not a finite point`);
  }
  return {
    left: clamp(anchor.x - box.width / 2, MAP_EDGE_SPARE_PX, container.width - box.width - MAP_EDGE_SPARE_PX),
    top: clamp(anchor.y + box.top, MAP_EDGE_SPARE_PX, container.height - box.height - MAP_EDGE_SPARE_PX),
  };
}
