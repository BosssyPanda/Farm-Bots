"use client";
/**
 * The skill map over the player's save: the topics' states come from pure selectors (lib/ui/skillTree.ts) over the save store's
 * snapshot, so a pass the controller commits shows at once. The map opens on the island the save suggests (the one the player
 * works on). Until the save is read nothing claims progress.
 */
import { useMemo, type ReactElement } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { useSaveProgress, useSaveSnapshot } from "@/lib/ui/saveHooks";
import { catalogIslands, suggestedIsland } from "@/lib/ui/saveProgress";
import { skillState, type SkillIslandFacts } from "@/lib/ui/skillTree";
import { SkillMapScreen } from "./SkillMapScreen";

export interface SkillMapFromSaveProps {
  readonly islands: readonly SkillIslandFacts[];
}

function browserStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function SkillMapFromSave({ islands }: SkillMapFromSaveProps): ReactElement {
  const progress = useSaveProgress();
  const ready = useSaveSnapshot() !== null && progress !== null;
  const save = progress?.save ?? null;
  const registry = progress?.registry ?? null;
  const state = useMemo(() => skillState(save, registry, islands), [save, registry, islands]);
  const start: IslandId | null = progress === null ? null : suggestedIsland(progress.save, progress.registry, catalogIslands());
  const initial = Math.max(0, state.branches.findIndex((branch) => branch.id === start));
  return <SkillMapScreen state={state} ready={ready} initialBranch={initial} storage={browserStorage()} />;
}
