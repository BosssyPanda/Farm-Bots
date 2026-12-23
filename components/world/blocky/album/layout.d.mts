/** Types for album/layout.mjs. Keep in step with the implementation. */
export const PAGES: readonly ['crops', 'machines', 'skins', 'decorations', 'badges'];
export const ROW_W: number;
export const ROW_X0: number;
export const GIFT_X: number;
export const FOV: number;
export const SPAN: Readonly<Record<string, number>>;
export interface ItemPlace {
  id: string;
  /** Centre of its slot and the top of its board, metres. */
  x: number;
  y: number;
  width: number;
  /** The most height it may stand up on its board. */
  clear: number;
}
export interface RowLayout {
  y: number;
  items: ItemPlace[];
}
export interface PageLayout {
  page: string;
  rows: RowLayout[];
  slot: number;
  base: number;
  top: number;
  gift: { x: number; y: number };
  centreY: number;
}
export function albumLayout(pages: ReadonlyArray<{ page: string; ids: readonly string[] }>): PageLayout[];
export function boardYs(layouts: readonly PageLayout[]): number[];
export interface PageView {
  position: [number, number, number];
  target: [number, number, number];
  dist: number;
  fov: number;
}
export function pageView(layout: PageLayout, aspect: number): PageView;
export function screenOf(view: PageView, aspect: number, p: readonly number[]): { x: number; y: number; depth: number };
