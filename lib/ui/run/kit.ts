/**
 * The FIXTURE run kit: the one runtime boundary play code uses until the cutover. It wires backend's real
 * RunController, save store and progress reducer (handoff 4 copies) to the FIXTURE transport, over a save
 * held in memory that never touches browser storage (coordinator ruling: never persist fixture progress),
 * with the concept registry built from the catalog. The kit owns the FIXTURE outcome pick, the last
 * reply's label and a typed error list (every onError of the controller, the store and the transport),
 * behind one snapshot for useSyncExternalStore. getFixtureKit() is the app's lazy singleton, browser
 * only; createFixtureKit() builds a fresh kit for tests. At the cutover the transport becomes the global
 * fetch and the memory store browserStore(). Removed at chore/m2-reconcile.
 */
import { createRunController } from "@/fixtures/engine/backend/lib/client/runController";
import { createSaveStore } from "@/fixtures/engine/backend/lib/client/saveStore";
import { dismissRecap, viewSolution } from "@/fixtures/engine/backend/lib/game/progress";
import { buildRegistry, type ConceptRegistry } from "@/fixtures/engine/backend/lib/game/registry";
import { createMemoryStore } from "@/fixtures/engine/backend/lib/save/storage";
import { catalogData } from "@/lib/ui/catalog";
import type { RunController, SaveError, SaveStore, SaveV2 } from "@/lib/ui/runTypes";
import {
  FIXTURE_RUN_OUTCOMES,
  createFixtureTransport,
  type FixtureReplyRecord,
  type FixtureRunOutcome,
  type TimerHandle,
} from "./fixtureTransport";

export { FIXTURE_REPLY_DELAY_MS, FIXTURE_RUN_OUTCOMES } from "./fixtureTransport";
export type { FixtureReplyRecord, FixtureReplySource, FixtureRunOutcome, TimerHandle } from "./fixtureTransport";

/** The newest errors the kit keeps. */
export const MAX_KIT_ERRORS = 20;
const DEFAULT_OUTCOME: FixtureRunOutcome = "pass";

export type KitErrorSource = "save-store" | "run-controller" | "transport" | "kit-listener";

export interface KitError {
  readonly source: KitErrorSource;
  readonly message: string;
  readonly error: unknown;
  /** Epoch milliseconds. */
  readonly at: number;
}

/** Replaced, never mutated, on every change. */
export interface FixtureKitSnapshot {
  /** The outcome the next run's reply follows. */
  readonly outcome: FixtureRunOutcome;
  /** The last answer's FIXTURE label, or null before the first. */
  readonly lastReply: FixtureReplyRecord | null;
  /** Oldest first, at most MAX_KIT_ERRORS. */
  readonly errors: ReadonlyArray<KitError>;
}

export type KitActionResult =
  | { readonly ok: true; readonly changed: boolean }
  | { readonly ok: false; readonly reason: "no-save" | "storage-conflict" | "action-failed" }
  | { readonly ok: false; readonly reason: "rejected"; readonly error: SaveError };

export interface FixtureKit {
  /** Read with useSyncExternalStore(controller.subscribe, controller.getState). */
  readonly controller: RunController;
  /** Read with useSyncExternalStore(saveStore.subscribe, saveStore.getSnapshot). */
  readonly saveStore: SaveStore;
  readonly registry: ConceptRegistry;
  subscribe(listener: () => void): () => void;
  getSnapshot(): FixtureKitSnapshot;
  /** Picks the next reply's outcome. Throws RangeError on an outcome outside FIXTURE_RUN_OUTCOMES. */
  setOutcome(outcome: FixtureRunOutcome): void;
  /** The player opens the worked solution: allowed once unlocked; the objective's next pass is assisted. */
  viewSolution(objectiveId: string): KitActionResult;
  /** The player closes a concept's recap offer. */
  dismissRecap(concept: string): KitActionResult;
  clearErrors(): void;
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

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The kit's snapshot and its subscribers. */
function kitState(now: () => number) {
  const listeners = new Set<() => void>();
  let snapshot: FixtureKitSnapshot = { outcome: DEFAULT_OUTCOME, lastReply: null, errors: [] };
  const withError = (source: KitErrorSource, error: unknown): FixtureKitSnapshot => ({
    ...snapshot,
    errors: [...snapshot.errors, { source, message: messageOf(error), error, at: now() }].slice(-MAX_KIT_ERRORS),
  });
  function publish(next: FixtureKitSnapshot): void {
    snapshot = next;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        // Kept in the list without a new round of notices, which a throwing listener would repeat forever.
        snapshot = withError("kit-listener", error);
      }
    }
  }
  return {
    listeners,
    get: (): FixtureKitSnapshot => snapshot,
    publish,
    report: (source: KitErrorSource) => (error: unknown): void => publish(withError(source, error)),
  };
}

type Reduced = { readonly ok: true; readonly value: SaveV2 } | { readonly ok: false; readonly error: SaveError };

/** Applies one player action through the store; a refusal by the reducer writes nothing. */
function act(saveStore: SaveStore, reduce: (save: SaveV2) => Reduced): KitActionResult {
  const refusal: { error: SaveError | null } = { error: null };
  const result = saveStore.update((save) => {
    const reduced = reduce(save);
    if (reduced.ok) return reduced.value;
    refusal.error = reduced.error;
    return save;
  });
  if (refusal.error !== null) return { ok: false, reason: "rejected", error: refusal.error };
  return result.ok ? { ok: true, changed: result.changed } : { ok: false, reason: result.reason };
}

export function createFixtureKit(options: FixtureKitOptions = {}): FixtureKit {
  const now = options.now ?? ((): number => Date.now());
  const clock = options.clock ?? ((): number => performance.now());
  const state = kitState(now);
  const registry = buildRegistry([...catalogData().objectives.values()]);
  const saveStore = createSaveStore({ kv: createMemoryStore(), now, onError: state.report("save-store") });
  const transport = createFixtureTransport({
    outcome: () => state.get().outcome,
    delayMs: options.delayMs,
    setTimer: options.setTimer,
    clearTimer: options.clearTimer,
    mintRunId: options.mintRunId,
    onReply: (record) => state.publish({ ...state.get(), lastReply: record }),
    onError: state.report("transport"),
  });
  const controller = createRunController({ fetch: transport, clock, now, saveStore, registry, onError: state.report("run-controller") });
  return {
    controller,
    saveStore,
    registry,
    subscribe(listener) {
      state.listeners.add(listener);
      return () => {
        state.listeners.delete(listener);
      };
    },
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
