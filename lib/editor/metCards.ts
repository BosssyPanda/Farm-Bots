/**
 * The cards of the lessons the player has reached, for the suggestion list: every concept before this one in game order
 * (islands by order, each island's gate concepts in catalog order), this one included. Read from the same data files the
 * "Bossy explains" cards come from, one on-demand chunk per island, so the editor learns no name from a later lesson.
 */
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { cardsFromRaw, type ExplainCard, type RawCard } from "@/lib/ui/explainCards";

const loaded = new Map<string, Promise<ReadonlyMap<string, ExplainCard>>>();

function islandFile(id: string): Promise<ReadonlyMap<string, ExplainCard>> {
  const known = loaded.get(id);
  if (known !== undefined) return known;
  const read = import(`@/lib/ui/cards/${id}.json`).then(
    (module: { default: readonly RawCard[] }) => new Map(cardsFromRaw(module.default).filter((card) => /^[A-Z]\d/.test(card.topic)).map((card) => [card.topic, card] as const)),
    () => new Map<string, ExplainCard>(),
  );
  loaded.set(id, read);
  return read;
}

/** The island ids and concept codes in game order. */
export function gameOrder(): ReadonlyArray<{ readonly island: string; readonly concept: string }> {
  return catalogRegistry.islands.flatMap((island) => (catalogRegistry.gateConceptsOf.get(island.id) ?? []).map((concept) => ({ island: island.id, concept })));
}

/** The concepts up to and including `concept`; empty when it is not in the catalog. */
export function conceptsUpTo(concept: string | null): ReadonlyArray<{ readonly island: string; readonly concept: string }> {
  const order = gameOrder();
  const at = order.findIndex((entry) => entry.concept === concept);
  return at < 0 ? [] : order.slice(0, at + 1);
}

/** The lesson cards of the concepts up to `concept`, in game order. */
export async function cardsUpTo(concept: string | null): Promise<ReadonlyArray<ExplainCard>> {
  const upTo = conceptsUpTo(concept);
  const islands = [...new Set(upTo.map((entry) => entry.island))];
  const files = new Map(await Promise.all(islands.map(async (id) => [id, await islandFile(id)] as const)));
  return upTo.flatMap((entry) => {
    const card = files.get(entry.island)?.get(entry.concept);
    return card === undefined ? [] : [card];
  });
}

/** The concept a challenge or a step belongs to: an objective id's primary concept, or the code before the "/" of a step id. */
export function conceptOfTask(id: string): string | null {
  if (id.includes("/")) return id.slice(0, id.indexOf("/"));
  return catalogRegistry.conceptsOf.get(id)?.[0] ?? null;
}
