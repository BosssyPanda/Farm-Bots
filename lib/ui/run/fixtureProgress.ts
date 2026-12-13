/**
 * FIXTURE progress: a labelled stand-in for backend's lib/game/progress.ts (AGENTS.md §5.6, simplified)
 * that applies fixture run replies to a ProgressView. Pure and immutable: each function returns a new
 * state, or the same state when nothing changes. Removed at the integration PR, when SaveV2 and the real
 * progress reducer land (M1 steps 9-10).
 *
 * Simplifications against §5.6: credits count per objective (a pass earns one only with a codeHash new to
 * that objective), there is no "assisted" pass and no worked-solution unlock, and a challenge the view
 * does not list yet (progress.json lists none) is added on its first committed run.
 *
 * The session opens each objective (openObjective) before its first run: the starter's codeHash then
 * stands for the previous run, so running the untouched starter adds no failed run. Crash runs (founder,
 * 2026-12-12): a crash (runtime_error) or an endless loop (time_limit) counts toward the recap like a
 * failed run, though it commits nothing else (C15).
 */
import type {
  ChallengeProgress,
  ConceptProgress,
  IbCode,
  IslandId,
  ProgressView,
  VerdictCases,
} from "@/fixtures/engine/first-pass/types";
import { isPassing, type RunDone, type RunStatus, type SourceFileV2, type Wrapper } from "@/lib/ui/runTypes";

export interface FixtureObjectiveLedger {
  /** The codeHash of the objective's previous run: its last committed run, else its starter's. */
  readonly lastCodeHash: string;
  /** The codeHashes of its passes, oldest first, each once. */
  readonly passCodeHashes: readonly string[];
}

/** What ProgressView has no room for. */
export interface FixtureLedger {
  /** Per concept: failed runs in a row; any pass resets it. */
  readonly failStreak: Readonly<Partial<Record<IbCode, number>>>;
  readonly objectives: Readonly<Partial<Record<string, FixtureObjectiveLedger>>>;
}

export interface FixtureProgressState {
  readonly progress: ProgressView;
  readonly ledger: FixtureLedger;
}

export interface FixtureRunContext {
  /** The objective's concept: the catalog objective's `ib.primary`. */
  readonly conceptCode: IbCode;
  /** codeHash() of the submitted files. */
  readonly codeHash: string;
}

export const EMPTY_FIXTURE_LEDGER: FixtureLedger = { failStreak: {}, objectives: {} };

/** A run landed for an objective the session never opened, so there is no previous run to compare with. */
export class ObjectiveNotOpenError extends Error {
  readonly objectiveId: string;

  constructor(objectiveId: string) {
    super(`objective ${objectiveId} was never opened: call openObjective with its starter's codeHash first`);
    this.name = "ObjectiveNotOpenError";
    this.objectiveId = objectiveId;
  }
}

/** §5.6: 3 credits mean mastered; 3 failed runs in a row offer the lesson as a recap. */
const CREDIT_LEVELS = [0, 1, 2, 3] as const;
const MAX_CREDITS = 3;
const RECAP_AFTER_FAILED_RUNS = 3;
/** The statuses of a crash run: the program threw, or it ran out of time. */
const CRASH_STATUSES: ReadonlySet<RunStatus> = new Set<RunStatus>(["runtime_error", "time_limit"]);
const CODE_HASH_HEX_CHARS = 16;
const PIECE_END = "\u0000";
const HEX_RADIX = 16;
const BYTE_HEX_DIGITS = 2;

const isDone = (concept: ConceptProgress): boolean => concept.challenges.some((c) => c.status === "passed");

function findConcept(progress: ProgressView, code: IbCode): ConceptProgress {
  const found = progress.islands.flatMap((island) => island.concepts).find((concept) => concept.code === code);
  if (found === undefined) throw new Error(`concept ${code} is not in the progress view`);
  return found;
}

function updateConcept(
  progress: ProgressView,
  code: IbCode,
  update: (concept: ConceptProgress) => ConceptProgress,
): ProgressView {
  findConcept(progress, code);
  return {
    ...progress,
    islands: progress.islands.map((island) =>
      island.concepts.some((concept) => concept.code === code)
        ? { ...island, concepts: island.concepts.map((concept) => (concept.code === code ? update(concept) : concept)) }
        : island,
    ),
  };
}

/** conceptsDone per island and suggestedNext: the first island in unlock order with an unfinished concept. */
function summarize(progress: ProgressView): ProgressView {
  const islands = progress.islands.map((island) => {
    const conceptsDone = island.concepts.filter(isDone).length;
    return conceptsDone === island.conceptsDone ? island : { ...island, conceptsDone };
  });
  const next = islands.find((island) => !island.concepts.every(isDone));
  return { ...progress, islands, suggestedNext: next?.id ?? null };
}

function betterCases(old: VerdictCases | null, fresh: VerdictCases | null): VerdictCases | null {
  if (fresh === null) return old;
  return old === null || fresh.passed > old.passed ? { passed: fresh.passed, total: fresh.total } : old;
}

function upsertChallenge(
  challenges: readonly ChallengeProgress[],
  objectiveId: string,
  passed: boolean,
  cases: VerdictCases | null,
): readonly ChallengeProgress[] {
  const existing = challenges.find((challenge) => challenge.objectiveId === objectiveId);
  const old: ChallengeProgress = existing ?? { objectiveId, status: "new", bestCases: null };
  const next: ChallengeProgress = {
    objectiveId,
    status: passed || old.status === "passed" ? "passed" : "tried",
    bestCases: betterCases(old.bestCases, cases),
  };
  return existing === undefined ? [...challenges, next] : challenges.map((c) => (c === existing ? next : c));
}

function addCredit(credits: ConceptProgress["credits"]): ConceptProgress["credits"] {
  return CREDIT_LEVELS[Math.min(credits + 1, MAX_CREDITS)];
}

/** §5.6: a failed run changed the code since the objective's previous run (the starter, before the first). */
function nextFailStreak(streak: number, passed: boolean, codeHash: string, lastCodeHash: string): number {
  if (passed) return 0;
  return codeHash === lastCodeHash ? streak : streak + 1;
}

/**
 * Opens an objective before its first run: its starter's codeHash becomes the previous run. Reopening
 * returns the same state, so the previous run stays the last real one.
 */
export function openObjective(
  state: FixtureProgressState,
  objectiveId: string,
  starterHash: string,
): FixtureProgressState {
  if (state.ledger.objectives[objectiveId] !== undefined) return state;
  const opened: FixtureObjectiveLedger = { lastCodeHash: starterHash, passCodeHashes: [] };
  return { ...state, ledger: { ...state.ledger, objectives: { ...state.ledger.objectives, [objectiveId]: opened } } };
}

/**
 * A crash run: a runtime_error or time_limit reply to the submitted objective whose program ran (a
 * time_limit that struck before player code started has no run, and counts nothing).
 */
function isCrashRun(done: RunDone): boolean {
  const { response, submission } = done;
  return CRASH_STATUSES.has(response.status) && response.objectiveId === submission.objectiveId && response.run !== null;
}

/** A crash run moves only the fail streak, the recap and the previous run; unchanged code counts nothing. */
function applyCrash(
  state: FixtureProgressState,
  previous: FixtureObjectiveLedger,
  objectiveId: string,
  ctx: FixtureRunContext,
): FixtureProgressState {
  findConcept(state.progress, ctx.conceptCode);
  if (ctx.codeHash === previous.lastCodeHash) return state;
  const failStreak = (state.ledger.failStreak[ctx.conceptCode] ?? 0) + 1;
  const progress = updateConcept(state.progress, ctx.conceptCode, (concept) => ({
    ...concept,
    recapDue: concept.recapDue || failStreak >= RECAP_AFTER_FAILED_RUNS,
  }));
  const ledger: FixtureLedger = {
    failStreak: { ...state.ledger.failStreak, [ctx.conceptCode]: failStreak },
    objectives: { ...state.ledger.objectives, [objectiveId]: { ...previous, lastCodeHash: ctx.codeHash } },
  };
  return { progress, ledger };
}

/**
 * Applies one finished fixture run. Throws ObjectiveNotOpenError for an objective never opened, whatever
 * the reply. A crash run counts toward the recap like a failed run (applyCrash). Any other reply that did
 * not commit (saveCommitted false) changes nothing (C15). A pass marks the challenge passed, resets the
 * concept's fail streak and recap, and earns a credit (at most 3) only with a codeHash new to the
 * objective's passes. Any other committed reply marks it tried (a passed challenge stays passed) and, when
 * the code changed since the objective's previous run, adds a failed run; 3 in a row set recapDue. Throws
 * for a concept the view does not hold.
 */
export function applyRun(state: FixtureProgressState, done: RunDone, ctx: FixtureRunContext): FixtureProgressState {
  const objectiveId = done.submission.objectiveId;
  const previous = state.ledger.objectives[objectiveId];
  if (previous === undefined) throw new ObjectiveNotOpenError(objectiveId);
  if (isCrashRun(done)) return applyCrash(state, previous, objectiveId, ctx);
  if (!done.saveCommitted) return state;
  const passed = isPassing(done.response);
  const streak = state.ledger.failStreak[ctx.conceptCode] ?? 0;
  const failStreak = nextFailStreak(streak, passed, ctx.codeHash, previous.lastCodeHash);
  const passes = previous.passCodeHashes;
  const newPass = passed && !passes.includes(ctx.codeHash);
  const progress = updateConcept(state.progress, ctx.conceptCode, (concept) => ({
    ...concept,
    challenges: upsertChallenge(concept.challenges, objectiveId, passed, done.response.verdict?.cases ?? null),
    credits: newPass ? addCredit(concept.credits) : concept.credits,
    recapDue: !passed && (concept.recapDue || failStreak >= RECAP_AFTER_FAILED_RUNS),
  }));
  const ledger: FixtureLedger = {
    failStreak: { ...state.ledger.failStreak, [ctx.conceptCode]: failStreak },
    objectives: {
      ...state.ledger.objectives,
      [objectiveId]: { lastCodeHash: ctx.codeHash, passCodeHashes: newPass ? [...passes, ctx.codeHash] : passes },
    },
  };
  return { progress: summarize(progress), ledger };
}

/** Marks a concept's lesson seen; throws for a concept the view does not hold. */
export function markLessonSeen(state: FixtureProgressState, code: IbCode): FixtureProgressState {
  if (findConcept(state.progress, code).lessonSeen) return state;
  return { ...state, progress: updateConcept(state.progress, code, (concept) => ({ ...concept, lessonSeen: true })) };
}

/** Moves the learner to an island; throws for an island the view does not hold. */
export function setCurrentIsland(state: FixtureProgressState, id: IslandId): FixtureProgressState {
  if (!state.progress.islands.some((island) => island.id === id)) {
    throw new Error(`island ${id} is not in the progress view`);
  }
  if (state.progress.currentIsland === id) return state;
  return { ...state, progress: { ...state.progress, currentIsland: id } };
}

/**
 * FIXTURE code hash: the first 16 hex characters of SHA-256 over the wrapper, then each file's name and
 * content, each piece followed by a NUL byte. It stands in for verdict.codeHash until reconciliation, when
 * the engine's verdict.codeHash becomes authoritative; it does not reproduce the engine's value (checked on
 * the 3 handoff 2 drill requests). Needs crypto.subtle, which only secure contexts (https, localhost) have.
 */
export async function codeHash(wrapper: Wrapper, files: ReadonlyArray<SourceFileV2>): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (subtle === undefined) throw new Error("codeHash needs crypto.subtle, available only in secure contexts");
  const pieces = [wrapper, ...files.flatMap((file) => [file.name, file.content])];
  const bytes = new TextEncoder().encode(pieces.map((piece) => `${piece}${PIECE_END}`).join(""));
  const digest = new Uint8Array(await subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, (byte) => byte.toString(HEX_RADIX).padStart(BYTE_HEX_DIGITS, "0")).join("");
  return hex.slice(0, CODE_HASH_HEX_CHARS);
}
