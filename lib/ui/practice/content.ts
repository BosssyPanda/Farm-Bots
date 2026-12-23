/**
 * What the screens know of the practice content without loading any question: the index of the topics that have practice questions
 * (lib/content/practice/index.generated.json, a few lines) and the rules' view of it. The questions themselves load only when a
 * practice starts (loadLesson.ts). Database topics are in the index but wait for their screen: `playable` says no.
 */
import index from "@/lib/content/practice/index.generated.json";
import type { PracticeContent } from "@/lib/game/practice";
import type { ConceptRegistry } from "@/lib/game/registry";

interface Entry {
  readonly island: string;
  readonly practice: readonly string[];
}

const INDEX = index as Readonly<Record<string, Entry>>;

/** Database topics (Archive Tower): their questions are written, their practice screen is not built yet. */
const isDatabase = (concept: string): boolean => concept.startsWith("A3.");

export function practiceContentOf(registry: ConceptRegistry): PracticeContent {
  return {
    registry,
    practiceOf: (concept) => (isDatabase(concept) ? [] : (INDEX[concept]?.practice ?? [])),
    playable: (concept) => !isDatabase(concept),
  };
}

/** The island a topic's gate challenge is on (where its lesson lives). */
export function islandOfConcept(registry: ConceptRegistry, concept: string): string | null {
  const gate = registry.gateOf.get(concept);
  return gate === undefined ? null : (registry.islandOf.get(gate) ?? null);
}
