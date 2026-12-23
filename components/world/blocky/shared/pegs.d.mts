/** Types for shared/pegs.mjs. Keep in step with the implementation. */
export interface PegSite {
  slot: number;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  kind: 'free' | 'standing';
}
export interface PegScreen {
  slot: number;
  kind: 'free' | 'standing';
  x: number;
  y: number;
}
export function getPegs(): ReadonlyArray<PegSite>;
export function setPegs(list: ReadonlyArray<PegSite> | null | undefined): void;
export function watchPegs<T extends object>(target: T, fn: (target: T, list: ReadonlyArray<PegSite>) => void): () => void;
export function setPegSink(fn: ((list: ReadonlyArray<PegScreen>) => void) | null): void;
export function sendPegScreens(list: ReadonlyArray<PegScreen>): void;
export function announcePut(slot: number): void;
export function onPut(fn: (slot: number) => void): () => void;
export interface PegGhost {
  slot: number;
  item: string;
}
export function getGhost(): PegGhost | null;
export function setGhost(next: PegGhost | null): void;
export function watchGhost<T extends object>(target: T, fn: (target: T, ghost: PegGhost | null) => void): () => void;
