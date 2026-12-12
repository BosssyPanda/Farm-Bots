/**
 * The learner's progress for the new screens, read from the save (brief-ui-w3d step 3): pure
 * selectors over backend's SaveV2 and concept registry. Screens take the save from the save store
 * (useSaveSnapshot, saveHooks.ts) and keep no copy of it; backend's run controller commits every
 * change. Today the save lives in the FIXTURE kit's memory store (lib/ui/run/kit.ts), so it lasts
 * for this tab only.
 *
 * Statuses: mastered by the save's mastery rule (backend's progress.ts); done once an objective
 * covering the concept passed; in progress once one has a counted run (the save lists only the
 * objectives that have one); else not started. Lessons seen are not in the save, so they do not count.
 */
import type { IbCode, IslandId } from "@/fixtures/engine/first-pass/types";
import type { ConceptRegistry, SaveV2 } from "@/lib/ui/runTypes";
import { catalogIslandOrder } from "./catalog";
import { islandConceptCodes } from "./concepts";

export const CONCEPT_STATUSES = ["not-started", "in-progress", "done", "mastered"] as const;
export type ConceptStatus = (typeof CONCEPT_STATUSES)[number];

/** An island's concepts, in concepts.json order. */
export interface IslandConcepts {
  readonly id: IslandId;
  readonly codes: readonly IbCode[];
}

export interface IslandCounts {
  /** Done and mastered concepts. */
  readonly done: number;
  readonly total: number;
}

const isDone = (status: ConceptStatus): boolean => status === "done" || status === "mastered";

export function conceptStatus(save: SaveV2, registry: ConceptRegistry, code: IbCode): ConceptStatus {
  if (save.progress.concepts[code]?.mastered === true) return "mastered";
  const tried = (registry.objectivesOf.get(code) ?? []).flatMap((id) => {
    const objective = save.progress.objectives[id];
    return objective === undefined ? [] : [objective];
  });
  if (tried.some((objective) => objective.status === "passed")) return "done";
  return tried.length > 0 ? "in-progress" : "not-started";
}

export function islandCounts(save: SaveV2, registry: ConceptRegistry, codes: readonly IbCode[]): IslandCounts {
  return { done: codes.filter((code) => isDone(conceptStatus(save, registry, code))).length, total: codes.length };
}

/** The first island, in the given (unlock) order, with a concept not done yet; null once every concept is done. */
export function suggestedIsland(save: SaveV2, registry: ConceptRegistry, islands: readonly IslandConcepts[]): IslandId | null {
  const next = islands.find(({ codes }) => codes.some((code) => !isDone(conceptStatus(save, registry, code))));
  return next?.id ?? null;
}

/** The catalog's islands in unlock order, each with its concepts. */
export function catalogIslands(): readonly IslandConcepts[] {
  return catalogIslandOrder().map((id) => ({ id, codes: islandConceptCodes(id) }));
}

function conceptsOf(registry: ConceptRegistry, objectiveId: string): readonly string[] {
  const codes = registry.conceptsOf.get(objectiveId);
  if (codes === undefined) throw new RangeError(`the concept registry has no objective "${objectiveId}"`);
  return codes;
}

/**
 * Help flow, for the results card slot (brief-ui-w3d step 5; nothing renders it yet): the objective's
 * concepts whose recap is due after 3 counted failures in a row, primary first.
 */
export function recapsDue(save: SaveV2, registry: ConceptRegistry, objectiveId: string): readonly IbCode[] {
  return conceptsOf(registry, objectiveId).filter((code) => save.progress.concepts[code]?.recapDue === true);
}

/** Help flow: true once the objective's worked solution unlocked (5 counted failures); it never locks again. */
export function solutionUnlocked(save: SaveV2, registry: ConceptRegistry, objectiveId: string): boolean {
  conceptsOf(registry, objectiveId);
  return save.progress.objectives[objectiveId]?.solutionUnlocked === true;
}
