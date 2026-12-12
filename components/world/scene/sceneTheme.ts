import type { CSSProperties } from "react";
import { diorama, ui } from "@/lib/design/tokens";

/** Token colours for the scene's DOM chrome (scene.module.css reads them as --scene-* variables). */
export const SCENE_THEME = {
  "--scene-sky": diorama.skyHorizon,
  "--scene-sky-top": diorama.skyTop,
  "--scene-surface": ui.surface,
  "--scene-surface-3": ui["surface-3"],
  "--scene-ink": ui.ink,
  "--scene-ink-dim": ui["ink-dim"],
  "--scene-accent": ui.accent,
  "--scene-err": ui["err-text"],
  "--scene-focus": ui.focus,
} as CSSProperties;
