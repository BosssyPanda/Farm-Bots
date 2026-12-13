/**
 * Docked panels and the world behind them (brief-world-w4 step 0): the canvas fills the window, and the
 * camera's view offset centres the scene in the visible area the panels leave. The scene is framed for the
 * visible area as if it were the whole canvas, and keeps going under the panels. Pure, so it is unit-tested.
 */
import type { Viewport } from "@/components/world/map/mapCamera";

/** Pixels the docked panels cover on each side of the canvas. */
export interface WorldInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const NO_INSETS: WorldInsets = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

/** PerspectiveCamera.setViewOffset's arguments, in order. */
export interface ViewOffset {
  readonly fullWidth: number;
  readonly fullHeight: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly width: number;
  readonly height: number;
}

function checkInsets(insets: WorldInsets): void {
  for (const side of ["top", "right", "bottom", "left"] as const) {
    const value = insets[side];
    if (!Number.isFinite(value) || value < 0) throw new RangeError(`the ${side} inset ${value} must be a finite number of at least 0 px`);
  }
}

/**
 * The visible area's size: the canvas minus the insets. Null while the canvas is unmeasured (0 x 0) or the
 * panels cover all of it (a moment while they reflow): there is nothing to frame then.
 */
export function visibleViewport(size: Viewport, insets: WorldInsets): Viewport | null {
  checkInsets(insets);
  const width = size.width - insets.left - insets.right;
  const height = size.height - insets.top - insets.bottom;
  return width > 0 && height > 0 ? { width, height } : null;
}

/**
 * The view offset that draws, inside the whole canvas, exactly what a camera framed for the visible area
 * would draw on a canvas that size, moved to where that area sits. The camera keeps the canvas's aspect
 * (R3F sets it on every resize) and its field of view spans the visible height. Null when there are no
 * insets (clear the offset) or nothing is visible.
 */
export function insetViewOffset(size: Viewport, insets: WorldInsets): ViewOffset | null {
  const visible = visibleViewport(size, insets);
  if (visible === null) return null;
  if (insets.top === 0 && insets.right === 0 && insets.bottom === 0 && insets.left === 0) return null;
  // Square pixels at the canvas's aspect: the full image is aspect x visible height wide.
  const fullWidth = (size.width / size.height) * visible.height;
  return {
    fullWidth,
    fullHeight: visible.height,
    offsetX: fullWidth / 2 - insets.left - visible.width / 2,
    offsetY: -insets.top,
    width: size.width,
    height: size.height,
  };
}
