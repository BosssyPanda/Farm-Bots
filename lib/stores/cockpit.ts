/**
 * Cockpit layout store (AGENTS.md 6.4): splitter widths of the left and right
 * columns, focus mode, the drawer, the code card's fold, the island the World Map
 * highlights, the world insets (how many px of the world each window edge's
 * docked chrome and panels cover, measured by the AppShell or published by a
 * screen that draws its own HUD, for [world]'s stage) and the camera requests of
 * the kit's view controls (Tour, Reset view), for [world]'s camera to act on.
 * Widths stay inside tokens.json layout.cockpitColumnsPx. In memory until lib/save
 * (M1.9) persists it.
 */
import { create } from "zustand";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import type { WrongTile } from "@/lib/runner/contract";
import tokens from "@/lib/design/tokens.json";
import { fieldKey, type StartField } from "@/lib/sim/startField";

/** A tile (column x, row y) of the field in use. */
export interface AskedTile {
  readonly x: number;
  readonly y: number;
}

export const COCKPIT_COLUMNS = ["left", "right"] as const;
export type CockpitColumn = (typeof COCKPIT_COLUMNS)[number];

export interface ColumnLimits {
  readonly min: number;
  readonly max: number;
}

function limitsFrom(range: readonly number[], column: CockpitColumn): ColumnLimits {
  const [min, max] = range;
  if (!(min > 0 && max >= min)) throw new Error(`tokens.json cockpitColumnsPx.${column} must be [min, max]`);
  return { min, max };
}

export const COLUMN_LIMITS: Readonly<Record<CockpitColumn, ColumnLimits>> = {
  left: limitsFrom(tokens.layout.cockpitColumnsPx.left, "left"),
  right: limitsFrom(tokens.layout.cockpitColumnsPx.right, "right"),
};

/** CSS px of the world covered at each window edge: docked chrome and panels; all zero when the panels float. */
export interface WorldInsets {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export const WORLD_INSET_SIDES = ["top", "right", "bottom", "left"] as const;
export const NO_WORLD_INSETS: WorldInsets = Object.freeze({ top: 0, right: 0, bottom: 0, left: 0 });

/**
 * What the kit's view controls ask the island camera to do: fly the island once round, or go back to its framing.
 * "field" is the lesson screens': a step or challenge opened, so the camera takes the field close-up.
 */
export type CameraRequestKind = "tour" | "reset" | "field" | "place";

/** One press of Tour or Reset view; id grows with every request, so the same kind twice is two requests. */
export interface CameraRequest {
  readonly kind: CameraRequestKind;
  readonly id: number;
}

export interface CockpitState {
  readonly columns: Readonly<Record<CockpitColumn, number>>;
  readonly focusMode: boolean;
  readonly drawerOpen: boolean;
  /** The page-direction code card (brief-ui-w3b addendum 3): folded away or open. */
  readonly codeCardFolded: boolean;
  /** The World Map island under the pointer, else under keyboard focus; null for none. */
  readonly mapHighlight: IslandId | null;
  readonly worldInsets: WorldInsets;
  /** The latest camera request; null until the first. */
  readonly cameraRequest: CameraRequest | null;
  /** A lesson step or a challenge is open on the island (design.md change 1): the camera holds the field close-up and never drifts. */
  readonly fieldView: boolean;
  /**
   * The tiles of the visible field the last run got wrong, as plain data (engine run.wrongTiles), published at the
   * end of a failed run (once its replay has ended) and cleared when the code changes, the next run starts or the screen
   * is left; null for none. The world draws a pale frame and a see-through crop on each (host/fieldLooks.ts).
   */
  readonly wrongTiles: ReadonlyArray<WrongTile> | null;
  /** The tiles the open lesson question names (from its own answer choices), or null: they get the orange frame with their number pair. */
  readonly askedTiles: ReadonlyArray<AskedTile> | null;
  /** The field of the open lesson step or challenge before its run, with the crops that stand there; null for the island's whole field. Only meaningful while fieldView is true. */
  readonly fieldPlot: StartField | null;
}

/** DRAFT defaults: both columns at their narrowest, leaving the most room for the world. */
const INITIAL_COCKPIT: CockpitState = {
  columns: { left: COLUMN_LIMITS.left.min, right: COLUMN_LIMITS.right.min },
  focusMode: false,
  drawerOpen: false,
  codeCardFolded: false,
  mapHighlight: null,
  worldInsets: NO_WORLD_INSETS,
  cameraRequest: null,
  fieldView: false,
  wrongTiles: null,
  askedTiles: null,
  fieldPlot: null,
};

export const useCockpitStore = create<CockpitState>()(() => INITIAL_COCKPIT);

function clampWidth(column: CockpitColumn, px: number): number {
  if (!Number.isFinite(px)) throw new RangeError(`${column} column width must be a finite number, got ${px}`);
  const { min, max } = COLUMN_LIMITS[column];
  return Math.round(Math.min(max, Math.max(min, px)));
}

export function setColumnWidth(column: CockpitColumn, px: number): void {
  const width = clampWidth(column, px);
  useCockpitStore.setState((state) => ({ columns: { ...state.columns, [column]: width } }));
}

/** Keyboard resizing of a splitter: Arrow keys move it by deltaPx. */
export function nudgeColumn(column: CockpitColumn, deltaPx: number): void {
  setColumnWidth(column, useCockpitStore.getState().columns[column] + deltaPx);
}

export function setFocusMode(focusMode: boolean): void {
  useCockpitStore.setState({ focusMode });
}

export function toggleFocusMode(): void {
  useCockpitStore.setState((state) => ({ focusMode: !state.focusMode }));
}

export function setDrawerOpen(drawerOpen: boolean): void {
  useCockpitStore.setState({ drawerOpen });
}

export function toggleDrawer(): void {
  useCockpitStore.setState((state) => ({ drawerOpen: !state.drawerOpen }));
}

export function setCodeCardFolded(codeCardFolded: boolean): void {
  useCockpitStore.setState({ codeCardFolded });
}

export function toggleCodeCard(): void {
  useCockpitStore.setState((state) => ({ codeCardFolded: !state.codeCardFolded }));
}

export function setMapHighlight(mapHighlight: IslandId | null): void {
  useCockpitStore.setState({ mapHighlight });
}

function sameInsets(a: WorldInsets, b: WorldInsets): boolean {
  return WORLD_INSET_SIDES.every((side) => a[side] === b[side]);
}

/** Keeps the stored object when nothing changed, so the stage does not re-render on every measure. */
export function setWorldInsets(insets: WorldInsets): void {
  for (const side of WORLD_INSET_SIDES) {
    const px = insets[side];
    if (!Number.isFinite(px) || px < 0) throw new RangeError(`world inset ${side} must be a finite px value from 0, got ${px}`);
  }
  const next: WorldInsets = { top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left };
  useCockpitStore.setState((state) => (sameInsets(state.worldInsets, next) ? state : { worldInsets: next }));
}

/** The kit's Tour and Reset view (and the R key): [world]'s camera reads selectCameraRequest and acts on each new id. */
export function requestCamera(kind: CameraRequestKind): void {
  useCockpitStore.setState((state) => ({ cameraRequest: { kind, id: (state.cameraRequest?.id ?? 0) + 1 } }));
}

/** A lesson step or challenge is open (true) or the screen left (false): the island camera holds the field close-up and never drifts while it is. */
export function setFieldView(fieldView: boolean): void {
  useCockpitStore.setState((state) => (state.fieldView === fieldView ? state : { fieldView }));
}

/** The kit screens' end of a failed run (tiles) and its start or the screen's end (null): the world reads selectWrongTiles. */
export function setWrongTiles(wrongTiles: ReadonlyArray<WrongTile> | null): void {
  useCockpitStore.setState((state) => (state.wrongTiles === wrongTiles ? state : { wrongTiles }));
}

/** The open question's named tiles (null: none, or the step is solved). A list with the same tiles keeps the stored one. */
export function setAskedTiles(askedTiles: ReadonlyArray<AskedTile> | null): void {
  useCockpitStore.setState((state) => {
    const was = state.askedTiles;
    if (was === askedTiles || (was !== null && askedTiles !== null && was.length === askedTiles.length && was.every((tile, i) => tile.x === askedTiles[i]?.x && tile.y === askedTiles[i]?.y))) return state;
    return { askedTiles };
  });
}

/** The open step's or challenge's own field (null: the island's whole field); the stage tills it from the first frame. The same field keeps the stored object. */
export function setFieldPlot(fieldPlot: StartField | null): void {
  useCockpitStore.setState((state) => {
    const was = state.fieldPlot;
    if (was === fieldPlot || (was !== null && fieldPlot !== null && fieldKey(was) === fieldKey(fieldPlot))) return state;
    return { fieldPlot };
  });
}

export function resetCockpit(): void {
  useCockpitStore.setState(INITIAL_COCKPIT, true);
}

export function selectColumnWidth(column: CockpitColumn): (state: CockpitState) => number {
  return (state) => state.columns[column];
}

export const selectFocusMode = (state: CockpitState): boolean => state.focusMode;
export const selectDrawerOpen = (state: CockpitState): boolean => state.drawerOpen;
export const selectCodeCardFolded = (state: CockpitState): boolean => state.codeCardFolded;

/** For [world]'s stage: the island to lift and ring on the World Map. */
export function selectMapHighlight(state: CockpitState): IslandId | null {
  return state.mapHighlight;
}

/** For [world]'s stage: frame the world inside the window minus these px (all zero when the panels float). */
export function selectWorldInsets(state: CockpitState): WorldInsets {
  return state.worldInsets;
}

/** For [world]'s camera: the latest Tour or Reset view request; act once per id. */
export function selectCameraRequest(state: CockpitState): CameraRequest | null {
  return state.cameraRequest;
}

/** For [world]'s camera: whether a lesson step or challenge is open (the field close-up, no drift). */
export function selectFieldView(state: CockpitState): boolean {
  return state.fieldView;
}

/** For [world]'s stage: the tiles the last failed run got wrong (x, y and the goal's crop, NONE for empty), or null. */
export function selectWrongTiles(state: CockpitState): ReadonlyArray<WrongTile> | null {
  return state.wrongTiles;
}

/** For [world]'s stage: the tiles the open question names, or null. */
export function selectAskedTiles(state: CockpitState): ReadonlyArray<AskedTile> | null {
  return state.askedTiles;
}

/** For [world]'s stage: the tiles the open lesson step uses, or null for the whole field. */
export function selectFieldPlot(state: CockpitState): StartField | null {
  return state.fieldPlot;
}
