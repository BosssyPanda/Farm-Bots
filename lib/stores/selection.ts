/**
 * Selection store: the tile under the cursor, the pinned tiles (at most MAX_PINNED_TILES, shown in the
 * inspector) and the camera's focus target (AGENTS.md §6.6, "Cursor and camera").
 */
import { create } from "zustand";

/** How many tiles the inspector can pin at once. */
export const MAX_PINNED_TILES = 3;

export interface TileRef {
  readonly x: number;
  readonly y: number;
}

/** The hovered tile and where the cursor is on screen, for the hover card. */
export interface HoveredTile extends TileRef {
  readonly screenX: number;
  readonly screenY: number;
}

export type FocusTarget = { readonly kind: "bossy" } | ({ readonly kind: "tile" } & TileRef);

/** What pin() did: a full list refuses a fourth tile rather than dropping one the player chose. */
export type PinResult = "pinned" | "already-pinned" | "limit-reached";

export interface SelectionState {
  readonly hoveredTile: HoveredTile | null;
  readonly pinned: ReadonlyArray<TileRef>;
  readonly focusTarget: FocusTarget | null;
  readonly hover: (tile: HoveredTile | null) => void;
  readonly pin: (tile: TileRef) => PinResult;
  readonly unpin: (tile: TileRef) => void;
  readonly focus: (target: FocusTarget | null) => void;
}

function checkTile(tile: TileRef): TileRef {
  const valid = (n: number): boolean => Number.isSafeInteger(n) && n >= 0;
  if (!valid(tile.x) || !valid(tile.y)) {
    throw new RangeError(`tile (${tile.x}, ${tile.y}) needs whole-number coordinates of at least 0`);
  }
  return { x: tile.x, y: tile.y };
}

const sameTile = (a: TileRef, b: TileRef): boolean => a.x === b.x && a.y === b.y;

export function hoverTile(tile: HoveredTile | null): void {
  if (tile !== null) checkTile(tile);
  useSelectionStore.setState({ hoveredTile: tile === null ? null : { ...tile } });
}

export function pinTile(tile: TileRef): PinResult {
  const checked = checkTile(tile);
  const { pinned } = useSelectionStore.getState();
  if (pinned.some((pin) => sameTile(pin, checked))) return "already-pinned";
  if (pinned.length >= MAX_PINNED_TILES) return "limit-reached";
  useSelectionStore.setState({ pinned: [...pinned, checked] });
  return "pinned";
}

export function unpinTile(tile: TileRef): void {
  const checked = checkTile(tile);
  const { pinned } = useSelectionStore.getState();
  useSelectionStore.setState({ pinned: pinned.filter((pin) => !sameTile(pin, checked)) });
}

export function focusOn(target: FocusTarget | null): void {
  if (target === null || target.kind === "bossy") {
    useSelectionStore.setState({ focusTarget: target === null ? null : { kind: "bossy" } });
    return;
  }
  useSelectionStore.setState({ focusTarget: { kind: "tile", ...checkTile(target) } });
}

/** Clears hover, pins and focus, for example when the player leaves the island. */
export function clearSelection(): void {
  useSelectionStore.setState({ hoveredTile: null, pinned: [], focusTarget: null });
}

export const useSelectionStore = create<SelectionState>()(() => ({
  hoveredTile: null,
  pinned: [],
  focusTarget: null,
  hover: hoverTile,
  pin: pinTile,
  unpin: unpinTile,
  focus: focusOn,
}));

export const selectHoveredTile = (state: SelectionState): HoveredTile | null => state.hoveredTile;
export const selectPinned = (state: SelectionState): ReadonlyArray<TileRef> => state.pinned;
export const selectFocusTarget = (state: SelectionState): FocusTarget | null => state.focusTarget;
