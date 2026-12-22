/**
 * The run kit every play screen reads (brief-ui-w5-kitprep Update 5 item 1): backend's RunController and save
 * store with the concept registry, a typed error list behind one snapshot, and the two save actions a screen
 * starts. Two kits implement it: the live kit (lib/ui/run/liveKit.ts: /api/run and browser storage) on the
 * player routes, and the FIXTURE kit (lib/ui/run/kit.ts: the FIXTURE transport and a memory save) on the dev
 * pages. The page's provider picks one (runKitContext.ts), never the address.
 *
 * kitState and act are the parts both kits share: the snapshot and its subscribers, and one player action
 * applied through the store.
 */
import type { StepSession } from "@/lib/client/stepSession";
import type { ConceptRegistry } from "@/lib/game/registry";
import type { RunController, Save, SaveError, SaveStore } from "@/lib/ui/runTypes";

export type RunKitKind = "live" | "fixture";

/** The newest errors a kit keeps. */
export const MAX_KIT_ERRORS = 20;

export type KitErrorSource = "save-store" | "run-controller" | "transport" | "kit-listener";

export interface KitError {
  readonly source: KitErrorSource;
  readonly message: string;
  readonly error: unknown;
  /** Epoch milliseconds. */
  readonly at: number;
}

/** Replaced, never mutated, on every change. */
export interface RunKitSnapshot {
  /** Oldest first, at most MAX_KIT_ERRORS. */
  readonly errors: ReadonlyArray<KitError>;
}

export type KitActionResult =
  | { readonly ok: true; readonly changed: boolean }
  | { readonly ok: false; readonly reason: "no-save" | "storage-conflict" | "action-failed" }
  | { readonly ok: false; readonly reason: "rejected"; readonly error: SaveError };

export interface RunKit {
  readonly kind: RunKitKind;
  /** Read with useSyncExternalStore(controller.subscribe, controller.getState). */
  readonly controller: RunController;
  /** Read with useSyncExternalStore(saveStore.subscribe, saveStore.getSnapshot). */
  readonly saveStore: SaveStore;
  readonly registry: ConceptRegistry;
  /** The server-run lesson steps' session (Tweak, Fix, Write): one per kit, over the kit's controller and save store. */
  readonly stepSession: StepSession;
  subscribe(listener: () => void): () => void;
  getSnapshot(): RunKitSnapshot;
  /** The player opens the worked solution: allowed once unlocked; the objective's next pass is assisted. */
  viewSolution(objectiveId: string): KitActionResult;
  /** The player closes a concept's recap offer. */
  dismissRecap(concept: string): KitActionResult;
  clearErrors(): void;
}

/** A kit's snapshot and its subscribers. */
export interface KitState<S extends RunKitSnapshot> {
  readonly listeners: Set<() => void>;
  get(): S;
  publish(next: S): void;
  /** An onError for one source: the error joins the snapshot's list. */
  report(source: KitErrorSource): (error: unknown) => void;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export function kitState<S extends RunKitSnapshot>(initial: S, now: () => number): KitState<S> {
  const listeners = new Set<() => void>();
  let snapshot: S = initial;
  const withError = (source: KitErrorSource, error: unknown): S => ({
    ...snapshot,
    errors: [...snapshot.errors, { source, message: messageOf(error), error, at: now() }].slice(-MAX_KIT_ERRORS),
  });
  function publish(next: S): void {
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
    get: (): S => snapshot,
    publish,
    report: (source: KitErrorSource) => (error: unknown): void => publish(withError(source, error)),
  };
}

export type Reduced = { readonly ok: true; readonly value: Save } | { readonly ok: false; readonly error: SaveError };

/** Applies one player action through the store; a refusal by the reducer writes nothing. */
export function act(saveStore: SaveStore, reduce: (save: Save) => Reduced): KitActionResult {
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

/** The kit's subscribe for useSyncExternalStore. */
export function subscribeTo<S extends RunKitSnapshot>(state: KitState<S>): (listener: () => void) => () => void {
  return (listener) => {
    state.listeners.add(listener);
    return () => {
      state.listeners.delete(listener);
    };
  };
}
