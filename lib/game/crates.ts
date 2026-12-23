/*
 * The surprise crate (founder pick "Every 10 lessons", 23 Dec 2026): 11 crates in the whole game, 1 for every 10 lessons,
 * each with 1 free small decoration for the farm. Never bought with coins. A lesson counts when all its steps are done
 * (not when a test skipped them). The crate's decoration is the next of the 10 small decorations of plan 5.3 that the
 * player does not own yet, in a fixed order; once all 10 are owned, a second copy of the one owned the fewest times.
 * An opened crate is remembered by the save's notice `crate.<n>` (no new save field).
 */
import { MAX_DECORATION_ITEMS } from "@/lib/save/types";
import { type Result, type Save, fail, ok } from "@/lib/save/types";
import { lessonFinished } from "./practice";
import type { ConceptRegistry } from "./registry";

export const LESSONS_PER_CRATE = 10;
export const CRATE_COUNT = 11;
/** The first 10 decorations of plan 5.3 (ids fixed in orders/shop-ids.md), cheapest and plainest first. */
export const CRATE_ORDER: ReadonlyArray<string> = [
  "fence-section",
  "flower-pot-row",
  "bunting-flags",
  "hay-bale-stack",
  "picnic-blanket",
  "bird-bath",
  "scarecrow",
  "lantern-post",
  "wind-chime",
  "rope-swing",
];

export const crateNotice = (n: number): string => `crate.${n}`;

/** Lessons whose steps are all done (a lesson with no steps yet is not a lesson; a lesson finished before the 2nd example existed, or passed by test, counts as practice counts it). */
export function lessonsDone(save: Save, registry: ConceptRegistry): number {
  // The same rule as practice: a lesson finished before its 2nd example existed counts, and so does one passed by test ("a pass finishes the lesson").
  let count = 0;
  for (const concept of registry.gateOf.keys()) {
    if (lessonFinished(save, registry, concept)) count += 1;
  }
  return count;
}

export interface CratesState {
  /** Crates the lessons have earned so far, 0 to 11. */
  readonly earned: number;
  /** The first earned crate not opened yet (1 to 11), or null. */
  readonly pending: number | null;
}

export function cratesState(save: Save, registry: ConceptRegistry): CratesState {
  const earned = Math.min(CRATE_COUNT, Math.floor(lessonsDone(save, registry) / LESSONS_PER_CRATE));
  let pending: number | null = null;
  for (let n = 1; n <= earned; n++) {
    if (!save.notices.shown.includes(crateNotice(n))) {
      pending = n;
      break;
    }
  }
  return { earned, pending };
}

function nextItem(save: Save): string {
  const held = (id: string): number => (Object.prototype.hasOwnProperty.call(save.cosmetics.decorations, id) ? save.cosmetics.decorations[id] : 0);
  const missing = CRATE_ORDER.find((id) => held(id) === 0);
  if (missing !== undefined) return missing;
  return CRATE_ORDER.reduce((fewest, id) => (held(id) < held(fewest) ? id : fewest), CRATE_ORDER[0]);
}

/** Opens the first waiting crate: the decoration joins the save and the crate is marked opened, in one change. */
export function openCrate(save: Save, registry: ConceptRegistry, now: number): Result<{ readonly save: Save; readonly item: string; readonly crate: number }> {
  const { pending } = cratesState(save, registry);
  if (pending === null) return fail("rejected", "No crate is waiting.");
  const item = nextItem(save);
  const held = Object.prototype.hasOwnProperty.call(save.cosmetics.decorations, item) ? save.cosmetics.decorations[item] : 0;
  if (held === 0 && Object.keys(save.cosmetics.decorations).length >= MAX_DECORATION_ITEMS) return fail("rejected", "The farm holds too many kinds of decoration.");
  const next: Save = {
    ...save,
    updatedAt: now,
    cosmetics: { ...save.cosmetics, decorations: { ...save.cosmetics.decorations, [item]: held + 1 } },
    notices: { ...save.notices, shown: [...save.notices.shown, crateNotice(pending)] },
  };
  return ok({ save: next, item, crate: pending });
}
