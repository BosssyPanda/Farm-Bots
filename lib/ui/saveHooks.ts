/**
 * How the screens read the page's save (brief-ui-w3d steps 3-5): useSyncExternalStore over the kit's
 * save store (lib/ui/run/kit.ts), as backend's README wires it. The kit exists only in the browser, so
 * the server render, and hydration after it, read null: the save is not read yet, and no screen claims
 * progress until it is. connectSave does the README's other duty, a `storage` event makes the store
 * adopt another tab's write, and copies the suggested island to the session store for [world]'s stage.
 */
import { useSyncExternalStore } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { setSuggestedNext } from "@/lib/stores/session";
import { getFixtureKit, type FixtureKitSnapshot, type KitError } from "@/lib/ui/run/kit";
import type { ConceptRegistry, SaveSnapshot, SaveV2 } from "@/lib/ui/runTypes";
import { catalogIslands, suggestedIsland } from "./saveProgress";
import { saveGate } from "./saveStatus";

/** A loaded save with the registry that reads it. */
export interface SaveProgress {
  readonly save: SaveV2;
  readonly registry: ConceptRegistry;
}

const subscribeSave = (listener: () => void): (() => void) => getFixtureKit().saveStore.subscribe(listener);
const readSave = (): SaveSnapshot => getFixtureKit().saveStore.getSnapshot();
const subscribeKit = (listener: () => void): (() => void) => getFixtureKit().subscribe(listener);
const readKit = (): FixtureKitSnapshot => getFixtureKit().getSnapshot();
const notReadYet = (): null => null;

/** The save store's snapshot; null until the save is read (the server render and hydration). */
export function useSaveSnapshot(): SaveSnapshot | null {
  return useSyncExternalStore<SaveSnapshot | null>(subscribeSave, readSave, notReadYet);
}

/** The loaded save and the registry, or null while it is not read yet or would not load. */
export function useSaveProgress(): SaveProgress | null {
  const gate = saveGate(useSaveSnapshot());
  return gate.kind === "ready" ? { save: gate.save, registry: getFixtureKit().registry } : null;
}

/** The kit's own snapshot: the FIXTURE outcome, the last reply's label and the errors it caught; null on the server. */
export function useKitSnapshot(): FixtureKitSnapshot | null {
  return useSyncExternalStore<FixtureKitSnapshot | null>(subscribeKit, readKit, notReadYet);
}

const NO_KIT_ERRORS: readonly KitError[] = Object.freeze([]);

/** The errors the kit caught (save store, controller, transport, listeners), oldest first: for the results card slot. */
export function kitErrors(snapshot: FixtureKitSnapshot | null): readonly KitError[] {
  return snapshot === null ? NO_KIT_ERRORS : snapshot.errors;
}

/** The suggested island for the save, over the catalog's unlock order; null while the save would not load. */
export function suggestedIslandOf(snapshot: SaveSnapshot, registry: ConceptRegistry): IslandId | null {
  return snapshot.save === null ? null : suggestedIsland(snapshot.save, registry, catalogIslands());
}

/**
 * Wires the page to its save until the returned function runs: another tab's write (a `storage` event)
 * makes the store adopt it, and the session store holds the suggested island for [world]'s stage.
 */
export function connectSave(target: Pick<Window, "addEventListener" | "removeEventListener">): () => void {
  const { saveStore, registry } = getFixtureKit();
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
