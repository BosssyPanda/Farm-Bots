"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { WorldStageProps } from "./WorldStage";

/** The world stage for AppShell: client only, nothing while its code loads (brief-world-w4 step 0). */
export const LazyWorldStage: ComponentType<WorldStageProps> = dynamic(() => import("./WorldStage").then((module) => module.WorldStage), {
  ssr: false,
  loading: () => null,
});
