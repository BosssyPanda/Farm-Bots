/**
 * Working titles of the 112 concepts and the island each belongs to, from the FIXTURE
 * fixtures/engine/first-pass/concepts.json (backend handoff 1b; titles are
 * working titles) until lib/content's catalog carries them. Validated once, on
 * first use: a broken fixture throws naming the field.
 */
import conceptsJson from "@/fixtures/engine/first-pass/concepts.json";
import type { IbCode, IslandId } from "@/fixtures/engine/first-pass/types";
import { catalogIslandOrder } from "./catalog";
import { fieldReader } from "./fixtureFields";

/** An IB DP CS understanding code (types.ts IbCode). */
export const IB_CODE = /^[AB][1-4]\.\d\.\d+$/;

export interface ConceptEntry {
  readonly code: IbCode;
  readonly island: IslandId;
  readonly title: string;
  readonly hl: boolean;
}

/** Validates the concept list (unique IB codes, catalog islands, non-empty titles) into a map by code. */
export function parseConcepts(raw: unknown, order: readonly IslandId[]): ReadonlyMap<IbCode, ConceptEntry> {
  const read = fieldReader("concepts.json");
  const entries = read.array(raw, "concepts").map((value, index): ConceptEntry => {
    const concept = read.record(value, `[${index}]`);
    const code = read.string(concept.code, `[${index}].code`);
    if (!IB_CODE.test(code)) read.fail(`[${index}].code`, `"${code}" is not an IB code`);
    read.array(concept.challenges, `[${index}].challenges`).forEach((id, at) => read.string(id, `[${index}].challenges[${at}]`));
    return {
      code,
      island: read.oneOf(concept.island, order, `[${index}].island`),
      title: read.string(concept.title, `[${index}].title`),
      hl: read.boolean(concept.hl, `[${index}].hl`),
    };
  });
  const byCode = new Map<IbCode, ConceptEntry>();
  entries.forEach((entry, index) => {
    if (byCode.has(entry.code)) read.fail(`[${index}].code`, `repeats "${entry.code}"`);
    byCode.set(entry.code, entry);
  });
  return byCode;
}

let concepts: ReadonlyMap<IbCode, ConceptEntry> | null = null;

function conceptMap(): ReadonlyMap<IbCode, ConceptEntry> {
  concepts ??= parseConcepts(conceptsJson, catalogIslandOrder());
  return concepts;
}

export function hasConcept(code: IbCode): boolean {
  return conceptMap().has(code);
}

/** The concept with this IB code; throws a RangeError for a code concepts.json does not hold. */
export function getConcept(code: IbCode): ConceptEntry {
  const entry = conceptMap().get(code);
  if (!entry) throw new RangeError(`concepts.json has no concept "${code}"`);
  return entry;
}

export function conceptTitle(code: IbCode): string {
  return getConcept(code).title;
}

let byIsland: ReadonlyMap<IslandId, readonly IbCode[]> | null = null;

/** The island's concept codes in concepts.json order; throws a RangeError for an island the catalog does not hold. */
export function islandConceptCodes(id: IslandId): readonly IbCode[] {
  byIsland ??= new Map(
    catalogIslandOrder().map((island) => [island, [...conceptMap().values()].filter((entry) => entry.island === island).map((entry) => entry.code)]),
  );
  const codes = byIsland.get(id);
  if (codes === undefined) throw new RangeError(`the catalog has no island "${id}"`);
  return codes;
}
