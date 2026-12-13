/**
 * How the screens read the page's save (brief-ui-w3d steps 3-5): useSyncExternalStore over the save
 * store of the kit the page's provider hands out (brief-ui-w5-kitprep Update 5: the live kit on the
 * player routes, the FIXTURE kit on the dev pages), as backend's README wires it. The kits exist only in
 * the browser, so the server render, and hydration after it, read null: the save is not read yet, and no
 * screen claims progress until it is. connectSave does the README's other duty, a `storage` event makes
 * the store adopt another tab's write, and copies the suggested island to the session store for [world]'s stage.
 */
import { useCallback, useSyncExternalStore } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { setSuggestedNext } from "@/lib/stores/session";
import type { KitError, RunKit, RunKitSnapshot } from "@/lib/ui/run/runKit";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import type { ConceptRegistry, SaveSnapshot, Save } from "@/lib/ui/runTypes";
import { catalogIslands, suggestedIsland } from "./saveProgress";
import { saveGate } from "./saveStatus";

/** A loaded save with the registry that reads it. */
export interface SaveProgress {
  readonly save: Save;
  readonly registry: ConceptRegistry;
}

const notReadYet = (): null => null;

/** The save store's snapshot; null until the save is read (the server render and hydration). */
export function useSaveSnapshot(): SaveSnapshot | null {
  const getKit = useRunKitGetter();
  const subscribe = useCallback((listener: () => void) => getKit().saveStore.subscribe(listener), [getKit]);
  const read = useCallback((): SaveSnapshot => getKit().saveStore.getSnapshot(), [getKit]);
  return useSyncExternalStore<SaveSnapshot | null>(subscribe, read, notReadYet);
}

/** The loaded save and the registry, or null while it is not read yet or would not load. */
export function useSaveProgress(): SaveProgress | null {
  const getKit = useRunKitGetter();
  const gate = saveGate(useSaveSnapshot());
  return gate.kind === "ready" ? { save: gate.save, registry: getKit().registry } : null;
}

/** The kit's own snapshot (the errors it caught); null on the server. */
export function useKitSnapshot(): RunKitSnapshot | null {
  const getKit = useRunKitGetter();
  const subscribe = useCallback((listener: () => void) => getKit().subscribe(listener), [getKit]);
  const read = useCallback((): RunKitSnapshot => getKit().getSnapshot(), [getKit]);
  return useSyncExternalStore<RunKitSnapshot | null>(subscribe, read, notReadYet);
}

const NO_KIT_ERRORS: readonly KitError[] = Object.freeze([]);

/** The errors the kit caught (save store, controller, transport, listeners), oldest first: for the results card slot. */
export function kitErrors(snapshot: RunKitSnapshot | null): readonly KitError[] {
  return snapshot === null ? NO_KIT_ERRORS : snapshot.errors;
}

/** The suggested island for the save, over the catalog's unlock order; null while the save would not load. */
export function suggestedIslandOf(snapshot: SaveSnapshot, registry: ConceptRegistry): IslandId | null {
  return snapshot.save === null ? null : suggestedIsland(snapshot.save, registry, catalogIslands());
}

/**
 * Wires the page to its kit's save until the returned function runs: another tab's write (a `storage`
 * event) makes the store adopt it, and the session store holds the suggested island for [world]'s stage.
 */
export function connectSave(kit: Pick<RunKit, "saveStore" | "registry">, target: Pick<Window, "addEventListener" | "removeEventListener">): () => void {
  const { saveStore, registry } = kit;
  const adopt = (): void => {
    saveStore.refresh();
  };
  const suggest = (): void => setSuggestedNext(suggestedIslandOf(saveStore.getSnapshot(), registry));
  target.addEventListener("storage", adopt);
  suggest();
  const stop = saveStore.subscribe(suggest);
  return () => {
    target.removeEventListener("storage", adopt);
    stop();
  };
}
