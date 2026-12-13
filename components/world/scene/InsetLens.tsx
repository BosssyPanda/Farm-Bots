"use client";

import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { PerspectiveCamera } from "three";
import { insetViewOffset, type WorldInsets } from "@/components/world/stage/insets";

interface InsetLensProps {
  readonly insets: WorldInsets;
  /** Clip planes in metres: each view sets its own, since the stage's canvas camera outlives the view. */
  readonly near: number;
  readonly far: number;
}

/**
 * The lens a view needs on the shared canvas camera: its clip range, and the view offset that centres the
 * scene in the area the docked panels leave visible (stage/insets.ts). Re-applied on every resize, after R3F
 * has set the canvas aspect.
 */
export function InsetLens({ insets, near, far }: InsetLensProps): null {
  const get = useThree((state) => state.get);
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  const { top, right, bottom, left } = insets;
  useLayoutEffect(() => {
    const { camera, invalidate } = get();
    if (!(camera instanceof PerspectiveCamera)) throw new Error("the world canvas needs a perspective camera");
    camera.near = near;
    camera.far = far;
    const offset = insetViewOffset({ width, height }, { top, right, bottom, left });
    if (offset === null) camera.clearViewOffset();
    else camera.setViewOffset(offset.fullWidth, offset.fullHeight, offset.offsetX, offset.offsetY, offset.width, offset.height);
    camera.updateProjectionMatrix();
    invalidate();
  }, [bottom, far, get, height, left, near, right, top, width]);
  return null;
}
