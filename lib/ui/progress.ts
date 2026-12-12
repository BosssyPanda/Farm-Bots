/**
 * The learner's progress for the new screens, from the FIXTURE
 * fixtures/engine/first-pass/progress.json (a new player: 0 of 77 concepts, every
 * island open, Home Farm suggested) until lib/game/progress lands in the
 * integration PR. Validated once, on first use: a broken fixture throws naming
 * the field, never falls back. Islands must follow the catalog's unlock order.
 */
import progressJson from "@/fixtures/engine/first-pass/progress.json";
import type {
  ChallengeProgress,
  ConceptProgress,
  IslandId,
  IslandProgress,
  ProgressView,
  VerdictCases,
} from "@/fixtures/engine/first-pass/types";
import { catalogIslandOrder } from "./catalog";
import { fieldReader, type FieldReader } from "./fixtureFields";

/** An IB DP CS understanding code (types.ts IbCode). */
export const IB_CODE = /^[AB][1-4]\.\d\.\d+$/;
const CHALLENGE_STATUSES = ["new", "tried", "passed"] as const;
const CREDITS = [0, 1, 2, 3] as const;
const MASTERED_CREDITS = 3;
const MAX_COUNT = Number.MAX_SAFE_INTEGER;

function readCases(read: FieldReader, value: unknown, path: string): VerdictCases | null {
  if (value === null) return null;
  const cases = read.record(value, path);
  const total = read.integer(cases.total, `${path}.total`, 0, MAX_COUNT);
  return { passed: read.integer(cases.passed, `${path}.passed`, 0, total), total };
}

function readChallenge(read: FieldReader, value: unknown, path: string): ChallengeProgress {
  const challenge = read.record(value, path);
  return {
    objectiveId: read.string(challenge.objectiveId, `${path}.objectiveId`),
    status: read.oneOf(challenge.status, CHALLENGE_STATUSES, `${path}.status`),
    bestCases: readCases(read, challenge.bestCases, `${path}.bestCases`),
  };
}

function readConcept(read: FieldReader, value: unknown, path: string): ConceptProgress {
  const concept = read.record(value, path);
  const code = read.string(concept.code, `${path}.code`);
  if (!IB_CODE.test(code)) read.fail(`${path}.code`, `"${code}" is not an IB code`);
  const challenges = read.array(concept.challenges, `${path}.challenges`);
  return {
    code,
    lessonSeen: read.boolean(concept.lessonSeen, `${path}.lessonSeen`),
    challenges: challenges.map((challenge, index) => readChallenge(read, challenge, `${path}.challenges[${index}]`)),
    credits: read.oneOf(concept.credits, CREDITS, `${path}.credits`),
    recapDue: read.boolean(concept.recapDue, `${path}.recapDue`),
  };
}

function readIsland(read: FieldReader, value: unknown, path: string, expected: IslandId): IslandProgress {
  const island = read.record(value, path);
  const id = read.oneOf(island.id, [expected], `${path}.id`);
  const concepts = read.array(island.concepts, `${path}.concepts`).map((concept, index) =>
    readConcept(read, concept, `${path}.concepts[${index}]`),
  );
  const conceptsTotal = read.integer(island.conceptsTotal, `${path}.conceptsTotal`, 1, MAX_COUNT);
  if (conceptsTotal !== concepts.length) {
    read.fail(`${path}.conceptsTotal`, `is ${conceptsTotal} but the island lists ${concepts.length} concepts`);
  }
  return {
    id,
    locked: read.boolean(island.locked, `${path}.locked`),
    conceptsDone: read.integer(island.conceptsDone, `${path}.conceptsDone`, 0, conceptsTotal),
    conceptsTotal,
    concepts,
  };
}

/** Validates a ProgressView whose islands must match `order` (the catalog's unlock order) one for one. */
export function parseProgressView(raw: unknown, order: readonly IslandId[]): ProgressView {
  const read = fieldReader("progress.json");
  const view = read.record(raw, "progress");
  const islands = read.array(view.islands, "islands");
  if (islands.length !== order.length) read.fail("islands", `has ${islands.length} islands, the catalog ${order.length}`);
  return {
    currentIsland: read.oneOf(view.currentIsland, order, "currentIsland"),
    suggestedNext: view.suggestedNext === null ? null : read.oneOf(view.suggestedNext, order, "suggestedNext"),
    islands: islands.map((island, index) => readIsland(read, island, `islands[${index}]`, order[index])),
  };
}

let progress: ProgressView | null = null;

/** The validated progress fixture (validated on the first call, then cached). */
export function getProgress(): ProgressView {
  progress ??= parseProgressView(progressJson, catalogIslandOrder());
  return progress;
}

export function islandProgress(id: IslandId): IslandProgress {
  const found = getProgress().islands.find((island) => island.id === id);
  if (!found) throw new RangeError(`progress has no island "${id}"`);
  return found;
}

export const CONCEPT_STATUSES = ["not-started", "in-progress", "done", "mastered"] as const;
export type ConceptStatus = (typeof CONCEPT_STATUSES)[number];

/** Mastered at 3 credits; done once a challenge passed; in progress after the lesson or a tried run. */
export function conceptStatus(concept: ConceptProgress): ConceptStatus {
  if (concept.credits === MASTERED_CREDITS) return "mastered";
  if (concept.challenges.some((challenge) => challenge.status === "passed")) return "done";
  if (concept.lessonSeen || concept.challenges.some((challenge) => challenge.status === "tried")) return "in-progress";
  return "not-started";
}
