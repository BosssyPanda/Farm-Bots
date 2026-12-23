/**
 * The live run kit (brief-ui-w5-kitprep Update 5 item 2): the kit the player routes read. Backend's real
 * RunController posts each run to /api/run, and backend's save store keeps the save in browser storage, with
 * the concept registry built from the catalog. Every onError of the controller and the store lands in the kit's
 * snapshot, as on the FIXTURE kit. There is no outcome to pick: the server decides.
 *
 * Storage: browserStore(), or, where the browser gives none, a store that refuses every write with a named
 * error. Backend's store then keeps the progress in memory and sets writeFailed, which SaveNotices shows. It is
 * never a silent memory store.
 *
 * getLiveKit() is the app's lazy singleton, browser only, handed to the player routes by LiveRunKitProvider
 * (app/map/layout.tsx, app/island/layout.tsx); createLiveKit() builds one from its parts, for tests.
 */
import { createRunController, type RunTransport } from "@/lib/client/runController";
import { createSaveStore } from "@/lib/client/saveStore";
import { getOpenHere } from "./openHere";
import { createStepSession } from "@/lib/client/stepSession";
import { catalogRegistry } from "@/lib/game/catalogRegistry";
import { dismissRecap, viewSolution } from "@/lib/game/progress";
import { browserStore, type KeyValueStore } from "@/lib/save/storage";
import { connectSkinToSaveStore } from "@/lib/ui/skinSync";
import { act, kitState, subscribeTo, type RunKit, type RunKitSnapshot } from "./runKit";

export interface LiveKitOptions {
  readonly kv: KeyValueStore;
  readonly fetch: RunTransport;
  /** Epoch milliseconds, for the save. Default: Date.now. */
  readonly now?: () => number;
  /** Monotonic milliseconds, for the run timer. Default: performance.now. */
  readonly clock?: () => number;
  /** The device's UTC offset in minutes, east positive. Default: from the browser's clock. */
  readonly offsetMinutes?: () => number;
  /** Islands this copy keeps open whatever the progress (not the public site). Default none. */
  readonly alwaysOpen?: ReadonlyArray<string>;
}

/** The browser gave the game no storage, so the save cannot be written: the progress lives in memory only. */
export class BrowserStorageUnavailableError extends Error {
  constructor() {
    super("This browser gives the game no storage, so the save cannot be written: progress lasts until the page closes.");
    this.name = "BrowserStorageUnavailableError";
  }
}

/** getLiveKit() was called where there is no browser, such as a server render. */
export class LiveKitServerError extends Error {
  constructor() {
    super("The live run kit exists only in the browser: call getLiveKit() from client code, never during a server render.");
    this.name = "LiveKitServerError";
  }
}

/** A store for a browser with no storage: nothing to read, and every write refused with a named error. */
export function refusingStore(): KeyValueStore {
  return {
    getItem: (): null => null,
    setItem: (): void => {
      throw new BrowserStorageUnavailableError();
    },
    removeItem: (): void => undefined,
    keys: (): ReadonlyArray<string> => [],
  };
}

export function createLiveKit(options: LiveKitOptions): RunKit {
  const now = options.now ?? ((): number => Date.now());
  const clock = options.clock ?? ((): number => performance.now());
  const offsetMinutes = options.offsetMinutes ?? ((): number => -new Date().getTimezoneOffset());
  const state = kitState<RunKitSnapshot>({ errors: [] }, now);
  const registry = catalogRegistry;
  const saveStore = createSaveStore({ kv: options.kv, now, registry, alwaysOpen: options.alwaysOpen, onError: state.report("save-store") });
  const controller = createRunController({
    fetch: options.fetch,
    clock,
    now,
    offsetMinutes,
    saveStore,
    registry,
    onError: state.report("run-controller"),
  });
  const stepSession = createStepSession({ controller, saveStore, now, offsetMinutes });
  return {
    kind: "live",
    controller,
    saveStore,
    registry,
    stepSession,
    subscribe: subscribeTo(state),
    getSnapshot: state.get,
    viewSolution: (objectiveId) => act(saveStore, (save) => viewSolution(save, registry, objectiveId, now())),
    dismissRecap: (concept) => act(saveStore, (save) => ({ ok: true, value: dismissRecap(save, concept, now()) })),
    clearErrors() {
      if (state.get().errors.length > 0) state.publish({ ...state.get(), errors: [] });
    },
  };
}

/** The global fetch, called as a plain function: the controller calls its transport unbound, and a bare browser fetch rejects any other receiver. */
const globalFetch: RunTransport = (input, init) => globalThis.fetch(input, init);

let appKit: RunKit | null = null;

/** The app's one live kit, made on first use. Browser only: throws LiveKitServerError without a window. */
export function getLiveKit(): RunKit {
  if (typeof window === "undefined") throw new LiveKitServerError();
  if (appKit === null) {
    appKit = createLiveKit({ kv: browserStore() ?? refusingStore(), fetch: globalFetch, alwaysOpen: getOpenHere() });
    connectSkinToSaveStore(appKit.saveStore); // Bossy wears save.cosmetics.equipped, and follows it
  }
  return appKit;
}
