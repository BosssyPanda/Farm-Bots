"use client";

import { lazy } from "react";

/**
 * Each view's 3D contents in a chunk of its own, loaded when the stage first shows that view: /map never
 * downloads Bossy, the field or the orbit camera, and the stage's canvas chunk evaluates in a separate
 * task from the contents (lead note 3 in brief-world-w4).
 */
export const LazyMapContents = lazy(() => import("@/components/world/map/MapContents").then((module) => ({ default: module.MapContents })));

export const LazyIslandContents = lazy(() =>
  import("@/components/world/islands/IslandContents").then((module) => ({ default: module.IslandContents })),
);

/** The approved block island (stageView.ts decides where it shows). */
export const LazyBlockyContents = lazy(() => import("@/components/world/host/BlockyIsland").then((module) => ({ default: module.BlockyIsland })));
