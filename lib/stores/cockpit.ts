/**
 * Cockpit layout store (AGENTS.md 6.4): splitter widths of the left and right
 * columns, focus mode, and the drawer. Widths stay inside tokens.json
 * layout.cockpitColumnsPx. In memory until lib/save (M1.9) persists it.
 */
import { create } from "zustand";
import tokens from "@/lib/design/tokens.json";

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

export interface CockpitState {
  readonly columns: Readonly<Record<CockpitColumn, number>>;
  readonly focusMode: boolean;
  readonly drawerOpen: boolean;
}

/** DRAFT defaults: both columns at their narrowest, leaving the most room for the world. */
const INITIAL_COCKPIT: CockpitState = {
  columns: { left: COLUMN_LIMITS.left.min, right: COLUMN_LIMITS.right.min },
  focusMode: false,
  drawerOpen: false,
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

export function resetCockpit(): void {
  useCockpitStore.setState(INITIAL_COCKPIT, true);
}

export function selectColumnWidth(column: CockpitColumn): (state: CockpitState) => number {
  return (state) => state.columns[column];
}

export const selectFocusMode = (state: CockpitState): boolean => state.focusMode;
export const selectDrawerOpen = (state: CockpitState): boolean => state.drawerOpen;
