/*
 * Which objective ids the run API runs (AGENTS.md §2 "Locked islands", §5.2, M1 step 8).
 *
 * - `free-plot` always runs (the editor's free-plot mode).
 * - A registered objective (an id in the generated catalog) runs, unless this is the production deployment
 *   (VERCEL_ENV is exactly "production") and its island's `live` flag in content/islands/<id>/island.json is
 *   false: then it is locked. Previews and development run every registered objective, so the lanes can test
 *   islands that have not gone live. This is a release lock, not a security boundary: it does not look at the
 *   player's save, which is local.
 * - A drill is a lesson step's run (U2): its id must be a registered server-run step (an id in the catalog's `steps`),
 *   locked in production by its island's `live` flag exactly as an objective is. `free-plot` and objective ids have no
 *   drill, and a step id has no run or debug.
 * - Any other id is unknown.
 */
import { FARM_ID, FREE_PLOT_ID, type RunMode } from "./contract";

/** The part of the generated catalog the lock reads (lib/content/catalog.generated.json). */
export interface AvailabilityCatalog {
  readonly islands: ReadonlyArray<{ readonly id: string; readonly name: string; readonly live: boolean }>;
  readonly objectives: ReadonlyArray<{ readonly id: string; readonly island: string }>;
  /** The server-run lesson steps (Tweak, Fix, Write): the ids a drill may name. */
  readonly steps: ReadonlyArray<{ readonly id: string; readonly island: string }>;
}

/** The environment the lock reads. */
export type AvailabilityEnv = Readonly<Record<string, string | undefined>>;

export type Availability =
  | { readonly kind: "open" }
  | { readonly kind: "unknown"; readonly message: string }
  | { readonly kind: "locked"; readonly islandName: string; readonly message: string };

/** Whether `objectiveId` may run in `mode` here: open, unknown (HTTP 400 infra-request) or locked (HTTP 409). */
export function objectiveAvailability(
  objectiveId: string,
  mode: RunMode,
  catalog: AvailabilityCatalog,
  env: AvailabilityEnv = process.env,
): Availability {
  if (mode === "drill") {
    return stepAvailability(objectiveId, catalog, env);
  }
  if (mode === "farm" || (mode === "debug" && objectiveId === FARM_ID)) {
    // The player's own farm: always "farm" (parseRunSubmission); what it may use is the engine's unlock check.
    return objectiveId === FARM_ID ? { kind: "open" } : { kind: "unknown", message: `a farm run's objectiveId is "${FARM_ID}".` };
  }
  if (objectiveId === FREE_PLOT_ID) {
    return { kind: "open" };
  }
  const objective = catalog.objectives.find((entry) => entry.id === objectiveId);
  if (objective === undefined) {
    return { kind: "unknown", message: `objectiveId "${objectiveId}" is neither a registered objective nor ${FREE_PLOT_ID}.` };
  }
  if (env.VERCEL_ENV === "production") {
    const island = catalog.islands.find((entry) => entry.id === objective.island);
    if (island === undefined || !island.live) {
      const islandName = island?.name ?? objective.island;
      return { kind: "locked", islandName, message: `${islandName} is coming soon: its objectives cannot run yet.` };
    }
  }
  return { kind: "open" };
}

/** A drill's id must be a registered step; on the production deployment its island must be live. */
function stepAvailability(stepId: string, catalog: AvailabilityCatalog, env: AvailabilityEnv): Availability {
  const step = catalog.steps.find((entry) => entry.id === stepId);
  if (step === undefined) {
    return { kind: "unknown", message: `objectiveId "${stepId}" is not a registered step: a drill runs only a lesson step.` };
  }
  if (env.VERCEL_ENV === "production") {
    const island = catalog.islands.find((entry) => entry.id === step.island);
    if (island === undefined || !island.live) {
      const islandName = island?.name ?? step.island;
      return { kind: "locked", islandName, message: `${islandName} is coming soon: its steps cannot run yet.` };
    }
  }
  return { kind: "open" };
}
