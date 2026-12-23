"use client";
/**
 * The island screen's two panels over the player's save (brief-ui-w3d step 3): the island bar's count
 * and each concept's status come from pure selectors (lib/ui/saveProgress.ts) over the save store's
 * snapshot, so a run the controller commits shows at once. Until the save is read (the server render
 * and hydration) and while it would not load, neither claims a count or a status.
 */
import type { ReactElement } from "react";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { useSaveProgress } from "@/lib/ui/saveHooks";
import { conceptStatus, islandCounts } from "@/lib/ui/saveProgress";
import { ConceptsPanel, type ConceptRow } from "./ConceptsPanel";
import { IslandBar } from "./IslandBar";

export interface ConceptFacts {
  readonly code: IbCode;
  readonly title: string;
}

export interface IslandPanelsFromSaveProps {
  readonly name: string;
  readonly goal: string;
  /** The island's concepts in concepts.json order, with their working titles. */
  readonly concepts: readonly ConceptFacts[];
}

export function IslandPanelsFromSave({ name, goal, concepts }: IslandPanelsFromSaveProps): ReactElement {
  const progress = useSaveProgress();
  const rows: readonly ConceptRow[] = concepts.map((concept) => ({
    ...concept,
    status: progress === null ? null : conceptStatus(progress.save, progress.registry, concept.code),
    credits: progress === null ? null : (progress.save.progress.concepts[concept.code]?.credits ?? 0),
  }));
  const codes = concepts.map((concept) => concept.code);
  const done = progress === null ? null : islandCounts(progress.save, progress.registry, codes).done;
  return (
    <>
      <IslandBar name={name} goal={goal} done={done} total={concepts.length} />
      <ConceptsPanel rows={rows} />
    </>
  );
}
