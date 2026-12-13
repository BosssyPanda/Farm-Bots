/*
 * Which objective ids the run API runs (AGENTS.md §2 "Locked islands", §5.2, M1 step 8).
 *
 * - `free-plot` always runs (the editor's free-plot mode).
 * - A registered objective (an id in the generated catalog) runs, unless this is the production deployment
 *   (VERCEL_ENV is exactly "production") and its island's `live` flag in content/islands/<id>/island.json is
 *   false: then it is locked. Previews and development run every registered objective, so the lanes can test
 *   islands that have not gone live. This is a release lock, not a security boundary: it does not look at the
 *   player's save, which is local.
 * - Any other id is unknown.
 */
import { FREE_PLOT_ID, type RunMode } from "./contract";

/** The part of the generated catalog the lock reads (lib/content/catalog.generated.json). */
export interface AvailabilityCatalog {
  readonly islands: ReadonlyArray<{ readonly id: string; readonly name: string; readonly live: boolean }>;
  readonly objectives: ReadonlyArray<{ readonly id: string; readonly island: string }>;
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
  if (objectiveId === FREE_PLOT_ID) {
    if (mode === "drill") {
      return { kind: "unknown", message: `objectiveId "${FREE_PLOT_ID}" has no drill: a drill needs a registered objective.` };
    }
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
