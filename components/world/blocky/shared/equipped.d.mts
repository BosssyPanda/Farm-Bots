/** Types for shared/equipped.mjs. Keep in step with the implementation. */
/** The worn skin id, or null for Foreman Classic. */
export function getEquippedSkin(): string | null;
/** Sets the worn skin; null, undefined and "foreman-classic" all mean Foreman Classic. Every watcher runs when the value changes. */
export function setEquippedSkin(id: string | null | undefined): void;
/** Runs `fn(target, id)` on each change while `target` is alive. Returns the stop function. */
export function watchEquippedSkin<T extends object>(target: T, fn: (target: T, id: string | null) => void): () => void;

export interface PlacedDecor {
  readonly item: string;
  readonly slot: number;
  readonly x?: number;
  readonly y?: number;
  readonly rotation?: number;
}
/** The decorations placed on Home Farm (save.cosmetics.placed). */
export function getPlacedDecor(): ReadonlyArray<PlacedDecor>;
export function setPlacedDecor(list: ReadonlyArray<PlacedDecor> | null | undefined): void;
export function watchPlacedDecor<T extends object>(target: T, fn: (target: T, list: ReadonlyArray<PlacedDecor>) => void): () => void;
