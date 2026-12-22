/**
 * Keys on the focused scene region (AGENTS.md §6.6): arrows move the tile cursor (the same hover state
 * the pointer drives), Enter pins the tile under it, F focuses Bossy (not when Settings turned the single-key shortcuts off) and Home resets the camera.
 */
import { isCursorKey, moveTileCursor, tileCenter, type CursorKey, type FieldPlacement } from "@/components/world/cursor/pick";
import { getSettings } from "@/lib/stores/settings";
import { hoverTile, useSelectionStore, type TileRef } from "@/lib/stores/selection";
import type { CameraCommands, SceneBridge } from "./sceneBridge";

export interface SceneKeyContext {
  readonly placement: FieldPlacement;
  readonly bridge: SceneBridge;
  readonly pin: (tile: TileRef) => void;
}

function hoveredTileRef(): TileRef | null {
  const hovered = useSelectionStore.getState().hoveredTile;
  return hovered === null ? null : { x: hovered.x, y: hovered.y };
}

function moveCursor(key: CursorKey, { placement, bridge }: SceneKeyContext): void {
  const next = moveTileCursor(placement.plot, hoveredTileRef(), key);
  const centre = tileCenter(placement, next);
  const screen = bridge.project(centre.x, centre.z);
  if (screen === null) throw new Error(`tile (${next.x}, ${next.y}) has no screen position: the canvas is not ready`);
  hoverTile({ x: next.x, y: next.y, screenX: screen.x, screenY: screen.y });
}

function cameraOf(bridge: SceneBridge): CameraCommands {
  const camera = bridge.camera();
  if (camera === null) throw new Error("the camera rig is not mounted");
  return camera;
}

/** Handles one key press; true when the key belongs to the scene, so the page should not also act on it. */
export function handleSceneKey(key: string, context: SceneKeyContext): boolean {
  if (isCursorKey(key)) {
    moveCursor(key, context);
    return true;
  }
  if (key === "Enter") {
    const tile = hoveredTileRef();
    if (tile !== null) context.pin(tile);
    return true;
  }
  if ((key === "f" || key === "F") && getSettings().singleKeys) {
    cameraOf(context.bridge).focusBossy();
    return true;
  }
  if (key === "Home") {
    cameraOf(context.bridge).home();
    return true;
  }
  return false;
}
