"use client";
/**
 * The skill map over the player's save: the topics' states come from pure selectors (lib/ui/skillTree.ts) over the save store's
 * snapshot, so a pass the controller commits shows at once. The map opens on the island the save suggests (the one the player
 * works on). Until the save is read nothing claims progress.
 */
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState, type ReactElement } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { dayKey } from "@/lib/game/clock";
import { goldMissing, goldState } from "@/lib/game/gold";
import { usePracticeStore } from "@/lib/stores/practice";
import { islandOfConcept, practiceContentOf } from "@/lib/ui/practice/content";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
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
  const getKit = useRunKitGetter();
  const router = useRouter();
  const [today] = useState(() => dayKey(Date.now(), -new Date().getTimezoneOffset()));
  const ready = useSaveSnapshot() !== null && progress !== null;
  const save = progress?.save ?? null;
  const registry = progress?.registry ?? null;
  const state = useMemo(() => skillState(save, registry, islands), [save, registry, islands]);
  const start: IslandId | null = progress === null ? null : suggestedIsland(progress.save, progress.registry, catalogIslands());
  const initial = Math.max(0, state.branches.findIndex((branch) => branch.id === start));
  // "Go for gold": the topic's 2 questions play on its island's page (the practice store holds the run, as in the results paper).
  const goForGold = useCallback(
    (code: string) => {
      if (progress === null) return null;
      const kit = getKit();
      const questions = practiceContentOf(kit.registry).practiceOf(code);
      const island = islandOfConcept(kit.registry, code);
      const now = goldState(progress.save, code, today);
      if (questions.length !== 2 || island === null || (now !== "ready" && now !== "tomorrow")) return null;
      return {
        quiet: now === "tomorrow",
        go: (): void => {
          const cards = goldMissing(progress.save, code).map((kind) => ({ concept: code, kind, step: kind === "predict-2" ? questions[0] : questions[1], filler: false, tries: 0 }));
          usePracticeStore.getState().start(cards, "map", code);
          router.push(`/island/${island}`);
        },
      };
    },
    [progress, getKit, router, today],
  );
  return <SkillMapScreen state={state} ready={ready} initialBranch={initial} goForGold={goForGold} storage={browserStorage()} />;
}
