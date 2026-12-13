/**
 * An objective's short goal, the line on the kit's sign (Update 5 addition 1): content's `goal` field from
 * backend's generated catalog (lib/content/catalog.generated.json, pin 24ead1e). Every Home Farm objective has
 * one; the other islands' are null until their content lands, and the sign then falls back to the briefing's
 * first sentence (lib/ui/kit/objectiveText.ts). For server components only (KitIslandPage): the catalog stays
 * out of the browser bundle, and the page hands the screen the one string. No client module may import this
 * file (the server-only package is not a dependency, so the rule is this comment and the bundle budget). An
 * unknown objective or a goal that is neither text nor null throws.
 */
import catalog from "@/lib/content/catalog.generated.json";

interface GoalEntry {
  readonly id: string;
  readonly goal?: unknown;
}

const OBJECTIVES: readonly GoalEntry[] = catalog.objectives;

export function objectiveGoal(objectiveId: string): string | null {
  const entry = OBJECTIVES.find((objective) => objective.id === objectiveId);
  if (entry === undefined) throw new RangeError(`objective "${objectiveId}" is not in the generated catalog`);
  const goal = entry.goal ?? null;
  if (goal !== null && typeof goal !== "string") throw new TypeError(`objective "${objectiveId}" has a goal that is not text`);
  return goal;
}
