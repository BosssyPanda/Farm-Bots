/*
 * The island chain and its gate (universe brief v2 section 4.5), derived from the content registry, never
 * hand-kept. Islands open in one line, in game order. Island k + 1 opens when the passed gate challenges of
 * island k reach max(1, ceil(75 percent of island k's gate count)); an island with no gate challenges yet
 * cannot open the next. A gate counts when its objective's status is "passed" (assisted passes count: "first
 * pass, helped or not"; so do test-out passes). Home Farm is open from the start. Opened islands are stored and
 * never close.
 */

import { GATE_FRACTION } from "@/content/economy/params";
import { MAX_ISLANDS, type Save } from "@/lib/save/types";
import type { ConceptRegistry } from "./registry";

export function isIslandOpen(save: Save, islandId: string): boolean {
  return save.unlocks.islands.includes(islandId);
}

/** How many gate challenges an island holds (one per concept whose gate is on it). */
export function gateCount(registry: ConceptRegistry, islandId: string): number {
  return registry.gateConceptsOf.get(islandId)?.length ?? 0;
}

/** Gate challenges that must be passed to open the next island: 75 percent rounded up, at least 1. */
export function gateRequired(registry: ConceptRegistry, islandId: string): number {
  return Math.max(1, Math.ceil(GATE_FRACTION * gateCount(registry, islandId)));
}

/** Gate challenges of the island the save has passed. */
export function gatesPassed(save: Save, registry: ConceptRegistry, islandId: string): number {
  let passed = 0;
  for (const concept of registry.gateConceptsOf.get(islandId) ?? []) {
    const gate = registry.gateOf.get(concept);
    if (gate !== undefined && save.progress.objectives[gate]?.status === "passed") {
      passed += 1;
    }
  }
  return passed;
}

export function gateMet(save: Save, registry: ConceptRegistry, islandId: string): boolean {
  return gatesPassed(save, registry, islandId) >= gateRequired(registry, islandId);
}

/** Whether an island is open for the save: stored, never derived on the fly. */
export function isObjectiveIslandOpen(save: Save, registry: ConceptRegistry, objectiveId: string): boolean {
  const island = registry.islandOf.get(objectiveId);
  return island !== undefined && isIslandOpen(save, island);
}

/** What an island still needs on the chain, for the words on the map and the closed page. */
export interface ChainNeed {
  /** The island before it, whose lesson challenges count. */
  readonly previous: string;
  /** Lesson challenges of that island the save has passed. */
  readonly have: number;
  /** How many open this island (75 percent of the total, rounded up, at least 1). */
  readonly required: number;
  /** All the lesson challenges of the island before. */
  readonly total: number;
}

/** null for the first island and for an island the content does not have. */
export function chainNeed(save: Save, registry: ConceptRegistry, islandId: string): ChainNeed | null {
  const index = registry.islands.findIndex((island) => island.id === islandId);
  if (index < 1) return null;
  const previous = registry.islands[index - 1].id;
  return { previous, have: gatesPassed(save, registry, previous), required: gateRequired(registry, previous), total: gateCount(registry, previous) };
}

/** The islands that open now, in game order, cascading (opening one may complete nothing further, but the walk is in order). */
export function islandsToOpen(save: Save, registry: ConceptRegistry): ReadonlyArray<string> {
  const open = new Set(save.unlocks.islands);
  const opened: string[] = [];
  const islands = registry.islands;
  for (let index = 0; index + 1 < islands.length; index++) {
    const next = islands[index + 1].id;
    if (open.has(islands[index].id) && !open.has(next) && gateMet(save, registry, islands[index].id)) {
      open.add(next);
      opened.push(next);
    }
  }
  return opened;
}

export interface OpenResult {
  readonly save: Save;
  readonly opened: ReadonlyArray<string>;
}

/** Opens every island whose gate is met (and the first island, always). Returns the same save when nothing opens. */
export function openIslands(save: Save, registry: ConceptRegistry, now: number): OpenResult {
  const first = registry.islands[0]?.id;
  const ids = first !== undefined && !save.unlocks.islands.includes(first) ? [first, ...save.unlocks.islands] : save.unlocks.islands;
  const base = ids === save.unlocks.islands ? save : { ...save, unlocks: { ...save.unlocks, islands: ids } };
  const opened = islandsToOpen(base, registry).slice(0, Math.max(0, MAX_ISLANDS - ids.length));
  if (opened.length === 0 && base === save) {
    return { save, opened: [] };
  }
  return { save: { ...base, updatedAt: now, unlocks: { ...base.unlocks, islands: [...base.unlocks.islands, ...opened] } }, opened };
}

/** The concepts whose gate challenge the save has passed, in catalog order of the registry's gates. */
export function passedGateConcepts(save: Save, registry: ConceptRegistry): ReadonlyArray<string> {
  const passed: string[] = [];
  for (const [concept, gate] of registry.gateOf) {
    if (save.progress.objectives[gate]?.status === "passed") {
      passed.push(concept);
    }
  }
  return passed;
}
