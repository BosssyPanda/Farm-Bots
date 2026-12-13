/*
 * The concept registry (AGENTS.md §5.6: "Concepts come from the registry"): which IB concept codes each
 * objective covers, built from the generated content catalog (`lib/content/catalog.generated.json`, written by
 * `npm run content:gen`), never from a hand-kept list. Pure: the catalog is passed in.
 */

/** The part of a catalog objective the registry reads. */
export interface RegistryObjectiveInput {
  readonly id: string;
  readonly island: string;
  readonly ib: { readonly primary: string; readonly secondary: ReadonlyArray<string> };
}

export interface ConceptRegistry {
  /** Objective id -> its concept codes (primary first, no duplicates). */
  readonly conceptsOf: ReadonlyMap<string, ReadonlyArray<string>>;
  /** Concept code -> the objective ids that cover it, in catalog order. */
  readonly objectivesOf: ReadonlyMap<string, ReadonlyArray<string>>;
}

export function buildRegistry(objectives: ReadonlyArray<RegistryObjectiveInput>): ConceptRegistry {
  const conceptsOf = new Map<string, ReadonlyArray<string>>();
  const objectivesOf = new Map<string, string[]>();
  for (const objective of objectives) {
    const codes = [...new Set([objective.ib.primary, ...objective.ib.secondary])];
    conceptsOf.set(objective.id, codes);
    for (const code of codes) {
      const covering = objectivesOf.get(code);
      if (covering === undefined) {
        objectivesOf.set(code, [objective.id]);
      } else {
        covering.push(objective.id);
      }
    }
  }
  return { conceptsOf, objectivesOf };
}
