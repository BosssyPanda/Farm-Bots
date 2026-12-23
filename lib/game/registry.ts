/*
 * The concept registry (AGENTS.md §5.6: "Concepts come from the registry"): which IB concept codes each
 * objective covers, which objective is a concept's gate challenge, and which island each belongs to, built from
 * the slim generated registry (`lib/content/registry.generated.json`, written by `npm run content:gen`), never
 * from a hand-kept list. Pure: the data is passed in.
 *
 * Catalog order (universe brief v2 section 4): islands sorted by `order`, then each island's `objectives` list.
 * A concept's gate challenge is the first objective in catalog order whose `ib.primary` is that concept; the
 * concept belongs to that objective's island.
 */

/** The part of a catalog objective the registry reads. */
export interface RegistryObjectiveInput {
  readonly id: string;
  readonly island: string;
  readonly ib: { readonly primary: string; readonly secondary: ReadonlyArray<string> };
  /** Feature ids the objective unlocks on its gate challenge's first pass; empty today. */
  readonly unlocks?: ReadonlyArray<string>;
  /** Farm unlock ids the objective opens on its first pass, gate or not: crop:corn, machine:row-cart, field:8x6. */
  readonly farmUnlocks?: ReadonlyArray<string>;
}

export interface RegistryIslandInput {
  readonly id: string;
  readonly order: number;
  readonly live?: boolean;
  readonly objectives: ReadonlyArray<string>;
}

export interface RegistryInput {
  readonly islands: ReadonlyArray<RegistryIslandInput>;
  readonly objectives: ReadonlyArray<RegistryObjectiveInput>;
}

export interface RegistryIsland {
  readonly id: string;
  readonly order: number;
  readonly live: boolean;
}

export interface ConceptRegistry {
  /** Objective id -> its concept codes (primary first, no duplicates). */
  readonly conceptsOf: ReadonlyMap<string, ReadonlyArray<string>>;
  /** Concept code -> the objective ids that cover it, in catalog order. */
  readonly objectivesOf: ReadonlyMap<string, ReadonlyArray<string>>;
  /** Islands in game order. */
  readonly islands: ReadonlyArray<RegistryIsland>;
  /** Objective id -> its island id. */
  readonly islandOf: ReadonlyMap<string, string>;
  /** Concept code -> its gate challenge's objective id. */
  readonly gateOf: ReadonlyMap<string, string>;
  /** Island id -> the concepts whose gate challenge it holds, in catalog order. */
  readonly gateConceptsOf: ReadonlyMap<string, ReadonlyArray<string>>;
  /** Objective id -> the feature ids it unlocks. */
  readonly unlocksOf: ReadonlyMap<string, ReadonlyArray<string>>;
  /** Objective id -> the farm unlock ids (crops, machines, field sizes) its first pass opens. */
  readonly farmUnlocksOf: ReadonlyMap<string, ReadonlyArray<string>>;
  /** The step ids of a concept, in walk order; empty until step content exists (items U2 and U3). */
  stepsOf(concept: string): ReadonlyArray<string>;
}

/** Whether an objective is its concept's gate challenge. */
export function isGateChallenge(registry: ConceptRegistry, objectiveId: string): boolean {
  const primary = registry.conceptsOf.get(objectiveId)?.[0];
  return primary !== undefined && registry.gateOf.get(primary) === objectiveId;
}

export function buildRegistry(input: RegistryInput, steps: Readonly<Record<string, ReadonlyArray<string>>> = {}): ConceptRegistry {
  const islands = [...input.islands].sort((a, b) => a.order - b.order);
  const byId = new Map(input.objectives.map((objective) => [objective.id, objective]));
  const catalogOrder: RegistryObjectiveInput[] = [];
  const placed = new Set<string>();
  for (const island of islands) {
    for (const id of island.objectives) {
      const objective = byId.get(id);
      if (objective !== undefined && !placed.has(id)) {
        placed.add(id);
        catalogOrder.push(objective);
      }
    }
  }
  for (const objective of input.objectives) {
    if (!placed.has(objective.id)) {
      catalogOrder.push(objective);
    }
  }
  const conceptsOf = new Map<string, ReadonlyArray<string>>();
  const objectivesOf = new Map<string, string[]>();
  const islandOf = new Map<string, string>();
  const unlocksOf = new Map<string, ReadonlyArray<string>>();
  const farmUnlocksOf = new Map<string, ReadonlyArray<string>>();
  const gateOf = new Map<string, string>();
  const gateConcepts = new Map<string, string[]>(islands.map((island) => [island.id, []]));
  for (const objective of catalogOrder) {
    const codes = [...new Set([objective.ib.primary, ...objective.ib.secondary])];
    conceptsOf.set(objective.id, codes);
    islandOf.set(objective.id, objective.island);
    unlocksOf.set(objective.id, [...(objective.unlocks ?? [])]);
    farmUnlocksOf.set(objective.id, [...(objective.farmUnlocks ?? [])]);
    for (const code of codes) {
      const covering = objectivesOf.get(code);
      if (covering === undefined) {
        objectivesOf.set(code, [objective.id]);
      } else {
        covering.push(objective.id);
      }
    }
    if (!gateOf.has(objective.ib.primary)) {
      gateOf.set(objective.ib.primary, objective.id);
      const list = gateConcepts.get(objective.island);
      if (list === undefined) {
        gateConcepts.set(objective.island, [objective.ib.primary]);
      } else {
        list.push(objective.ib.primary);
      }
    }
  }
  return {
    conceptsOf,
    objectivesOf,
    islands: islands.map((island) => ({ id: island.id, order: island.order, live: island.live === true })),
    islandOf,
    gateOf,
    gateConceptsOf: gateConcepts,
    unlocksOf,
    farmUnlocksOf,
    stepsOf: (concept) => steps[concept] ?? [],
  };
}
