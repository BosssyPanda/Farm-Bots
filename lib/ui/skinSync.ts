/**
 * Tells Bossy which skin the save says he wears (save.cosmetics.equipped), so every Bossy on the page, on the title, the map and
 * its flights, the lessons and the challenges, changes at once when the player equips another one. Two sources: the live save
 * store (the same tab; the shop changes the save through it) and browser storage (pages without a kit, such as the title, and
 * another tab's write). The value lives in components/world/blocky/shared/equipped.mjs, which the Bossy code reads.
 */
import { setEquippedSkin } from "@/components/world/blocky/shared/equipped.mjs";
import { SAVE_KEY } from "@/lib/save/types";

interface SaveSource {
  getSnapshot(): { readonly save: { readonly cosmetics: { readonly equipped: string | null } } | null };
  subscribe(listener: () => void): () => void;
}

/** The worn skin id in browser storage, or null (Foreman Classic, no save, or text that is not a save). */
export function readEquippedFromStorage(storage: Pick<Storage, "getItem">): string | null {
  try {
    const text = storage.getItem(SAVE_KEY);
    if (text === null) return null;
    const equipped = (JSON.parse(text) as { cosmetics?: { equipped?: unknown } }).cosmetics?.equipped;
    return typeof equipped === "string" ? equipped : null;
  } catch {
    return null;
  }
}

/** Follows the save store until the returned function runs. A store with no save loaded leaves the skin as it is. */
export function connectSkinToSaveStore(store: SaveSource): () => void {
  const push = (): void => {
    const { save } = store.getSnapshot();
    if (save !== null) setEquippedSkin(save.cosmetics.equipped);
  };
  push();
  return store.subscribe(push);
}

/** Reads browser storage now and again on another tab's write, until the returned function runs. */
export function connectSkinToStorage(): () => void {
  const read = (): void => setEquippedSkin(readEquippedFromStorage(window.localStorage));
  try {
    read();
  } catch {
    // storage refused (private mode): Bossy stays in Foreman Classic until the save store speaks
  }
  const onStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === SAVE_KEY) read();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
