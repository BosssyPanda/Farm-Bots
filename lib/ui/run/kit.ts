/**
 * The FIXTURE run kit: the one runtime boundary play code uses until the cutover. It wires backend's real
 * RunController, save store and progress reducer (lib/client, lib/game) to the FIXTURE transport, over a save
 * held in memory that never touches browser storage (coordinator ruling: never persist fixture progress),
 * with the concept registry built from the catalog. The kit owns the FIXTURE outcome pick, the last
 * reply's label and a typed error list (every onError of the controller, the store and the transport),
 * behind one snapshot for useSyncExternalStore. getFixtureKit() is the dev pages' lazy singleton, browser
 * only, handed to them by FixtureRunKitProvider (app/dev/layout.tsx); createFixtureKit() builds a fresh kit
 * for tests. The player routes run on the live kit (liveKit.ts), over /api/run and browser storage.
 */
import { createRunController } from "@/lib/client/runController";
import { createSaveStore } from "@/lib/client/saveStore";
import { createStepSession } from "@/lib/client/stepSession";
import { dismissRecap, viewSolution } from "@/lib/game/progress";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { createMemoryStore } from "@/lib/save/storage";
import {
  FIXTURE_RUN_OUTCOMES,
  createFixtureTransport,
  type FixtureReplyRecord,
  type FixtureRunOutcome,
  type TimerHandle,
} from "./fixtureTransport";
import { act, kitState, subscribeTo, type RunKit, type RunKitSnapshot } from "./runKit";

export { FIXTURE_REPLY_DELAY_MS, FIXTURE_RUN_OUTCOMES } from "./fixtureTransport";
export type { FixtureReplyRecord, FixtureReplySource, FixtureRunOutcome, TimerHandle } from "./fixtureTransport";
export { MAX_KIT_ERRORS, act, kitState } from "./runKit";
export type { KitActionResult, KitError, KitErrorSource, RunKit, RunKitKind, RunKitSnapshot } from "./runKit";

const DEFAULT_OUTCOME: FixtureRunOutcome = "pass";

/** Replaced, never mutated, on every change. */
export interface FixtureKitSnapshot extends RunKitSnapshot {
  /** The outcome the next run's reply follows. */
  readonly outcome: FixtureRunOutcome;
  /** The last answer's FIXTURE label, or null before the first. */
  readonly lastReply: FixtureReplyRecord | null;
}

export interface FixtureKit extends RunKit {
  readonly kind: "fixture";
  getSnapshot(): FixtureKitSnapshot;
  /** Picks the next reply's outcome. Throws RangeError on an outcome outside FIXTURE_RUN_OUTCOMES. */
  setOutcome(outcome: FixtureRunOutcome): void;
}

export interface FixtureKitOptions {
  /** Default: FIXTURE_REPLY_DELAY_MS. */
  readonly delayMs?: number;
  /** Epoch milliseconds, for the save. Default: Date.now. */
  readonly now?: () => number;
  /** Monotonic milliseconds, for the run timer. Default: performance.now. */
  readonly clock?: () => number;
  readonly mintRunId?: () => string;
  readonly setTimer?: (callback: () => void, ms: number) => TimerHandle;
  readonly clearTimer?: (handle: TimerHandle) => void;
}

/** getFixtureKit() was called where there is no browser, such as a server render. */
export class FixtureKitServerError extends Error {
  constructor() {
    super("The FIXTURE run kit exists only in the browser: call getFixtureKit() from client code, never during a server render.");
    this.name = "FixtureKitServerError";
  }
}

export function createFixtureKit(options: FixtureKitOptions = {}): FixtureKit {
  const now = options.now ?? ((): number => Date.now());
  const clock = options.clock ?? ((): number => performance.now());
  const state = kitState<FixtureKitSnapshot>({ outcome: DEFAULT_OUTCOME, lastReply: null, errors: [] }, now);
  const registry = catalogRegistry;
  const saveStore = createSaveStore({ kv: createMemoryStore(), now, registry, onError: state.report("save-store") });
  const transport = createFixtureTransport({
    outcome: () => state.get().outcome,
    delayMs: options.delayMs,
    setTimer: options.setTimer,
    clearTimer: options.clearTimer,
    mintRunId: options.mintRunId,
    onReply: (record) => state.publish({ ...state.get(), lastReply: record }),
    onError: state.report("transport"),
  });
  const controller = createRunController({
    fetch: transport,
    clock,
    now,
    offsetMinutes: (): number => -new Date().getTimezoneOffset(),
    saveStore,
    registry,
    onError: state.report("run-controller"),
  });
  const stepSession = createStepSession({ controller, saveStore, now, offsetMinutes: (): number => -new Date().getTimezoneOffset() });
  return {
    kind: "fixture",
    controller,
    saveStore,
    registry,
    stepSession,
    subscribe: subscribeTo(state),
    getSnapshot: state.get,
    setOutcome(outcome) {
      if (!FIXTURE_RUN_OUTCOMES.includes(outcome)) throw new RangeError(`unknown FIXTURE outcome "${String(outcome)}"`);
      if (outcome !== state.get().outcome) state.publish({ ...state.get(), outcome });
    },
    viewSolution: (objectiveId) => act(saveStore, (save) => viewSolution(save, registry, objectiveId, now())),
    dismissRecap: (concept) => act(saveStore, (save) => ({ ok: true, value: dismissRecap(save, concept, now()) })),
    clearErrors() {
      if (state.get().errors.length > 0) state.publish({ ...state.get(), errors: [] });
    },
  };
}

let appKit: FixtureKit | null = null;

/** The app's one kit, made on first use. Browser only: throws FixtureKitServerError without a window. */
export function getFixtureKit(): FixtureKit {
  if (typeof window === "undefined") throw new FixtureKitServerError();
  appKit ??= createFixtureKit();
  return appKit;
}
