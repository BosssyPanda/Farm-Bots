/**
 * Tells the world which skin the save says Bossy wears (save.cosmetics.equipped) and which decorations stand on Home Farm (save.cosmetics.placed), so every Bossy on the page, on the title, the map and
 * its flights, the lessons and the challenges, changes at once when the player equips another one. Two sources: the live save
 * store (the same tab; the shop changes the save through it) and browser storage (pages without a kit, such as the title, and
 * another tab's write). The value lives in components/world/blocky/shared/equipped.mjs, which the Bossy code reads.
 */
import { setEquippedSkin, setPlacedDecor } from "@/components/world/blocky/shared/equipped.mjs";
import { SAVE_KEY } from "@/lib/save/types";

interface CosmeticsView {
  readonly equipped: string | null;
  readonly placed: ReadonlyArray<{ readonly item: string; readonly slot: number; readonly x: number; readonly y: number; readonly rotation: number }>;
}

interface SaveSource {
  getSnapshot(): { readonly save: { readonly cosmetics: CosmeticsView } | null };
  subscribe(listener: () => void): () => void;
}

/** The worn skin id and the placed decorations in browser storage (Foreman Classic and none when there is no save or it is not one). */
export function readCosmeticsFromStorage(storage: Pick<Storage, "getItem">): { readonly equipped: string | null; readonly placed: CosmeticsView["placed"] } {
  try {
    const text = storage.getItem(SAVE_KEY);
    if (text === null) return { equipped: null, placed: [] };
    const cosmetics = (JSON.parse(text) as { cosmetics?: { equipped?: unknown; placed?: unknown } }).cosmetics;
    return { equipped: typeof cosmetics?.equipped === "string" ? cosmetics.equipped : null, placed: Array.isArray(cosmetics?.placed) ? (cosmetics.placed as CosmeticsView["placed"]) : [] };
  } catch {
    return { equipped: null, placed: [] };
  }
}

/** Follows the save store until the returned function runs. A store with no save loaded leaves the skin as it is. */
export function connectSkinToSaveStore(store: SaveSource): () => void {
  const push = (): void => {
    const { save } = store.getSnapshot();
    if (save === null) return;
    setEquippedSkin(save.cosmetics.equipped);
    setPlacedDecor(save.cosmetics.placed);
  };
  push();
  return store.subscribe(push);
}

/** Reads browser storage now and again on another tab's write, until the returned function runs. */
export function connectSkinToStorage(): () => void {
  const read = (): void => {
    const { equipped, placed } = readCosmeticsFromStorage(window.localStorage);
    setEquippedSkin(equipped);
    setPlacedDecor(placed);
  };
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
