/**
 * What the screens know of the practice content without loading any question: the index of the topics that have practice questions
 * (lib/content/practice/index.generated.json, a few lines) and the rules' view of it. The questions themselves load only when a
 * practice starts (loadLesson.ts). Every topic is playable: the database topics have their own screen (components/screens/sql/SqlPracticeScreen.tsx).
 */
import index from "@/lib/content/practice/index.generated.json";
import sqlRegistry from "@/lib/content/sql/registry.generated.json";
import type { PracticeContent } from "@/lib/game/practice";
import type { ConceptRegistry } from "@/lib/game/registry";

interface Entry {
  readonly island: string;
  readonly practice: readonly string[];
}

const INDEX = index as Readonly<Record<string, Entry>>;

/** The database topics (Archive Tower's SQL topics): their questions play on the database screen. */
const DATABASE: ReadonlySet<string> = new Set(sqlRegistry.islands.flatMap((island) => island.concepts.map((concept) => concept.code)));

export const isDatabaseTopic = (concept: string): boolean => DATABASE.has(concept);

export function practiceContentOf(registry: ConceptRegistry): PracticeContent {
  return {
    registry,
    practiceOf: (concept) => INDEX[concept]?.practice ?? [],
    playable: () => true,
  };
}

/** The island a topic's gate challenge is on (where its lesson lives). */
export function islandOfConcept(registry: ConceptRegistry, concept: string): string | null {
  const gate = registry.gateOf.get(concept);
  return gate === undefined ? null : (registry.islandOf.get(gate) ?? null);
}
