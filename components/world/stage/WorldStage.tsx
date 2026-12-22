"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactElement } from "react";
import { probeWebGL2 } from "@/components/world/fallback/webgl";
import { LazyStageCanvas } from "./LazyStageCanvas";
import type { OpenIslands } from "@/lib/ui/availability";
import { playableIn, stageViewFor } from "./stageView";

/**
 * The persistent world stage (brief-world-w4 step 0; founder ruling: the world fills the screen). AppShell
 * mounts it once; it draws the World Map on /map and an island on /island/<id> on one full-window canvas
 * that stays mounted between them. Any other route draws nothing and never loads three.js. The WebGL probe
 * starts while the canvas code downloads.
 */
export interface WorldStageProps {
  /** The islands with a game screen that this deployment lets players enter, decided on the server (lib/ui/openIslands.ts). */
  readonly openIslands: OpenIslands;
}

export function WorldStage({ openIslands }: WorldStageProps): ReactElement | null {
  const view = stageViewFor(usePathname(), playableIn(openIslands));
  const shown = view.kind !== "none";
  useEffect(() => {
    if (shown) void probeWebGL2();
  }, [shown]);
  return view.kind === "none" ? null : <LazyStageCanvas view={view} />;
}
