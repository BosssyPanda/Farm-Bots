/**
 * Where Bossy's head is on the screen, in CSS pixels, for the page's tags that point at him ("reads 8" of Step by step).
 * The block island's runtime (components/world/host/blockyRuntime.ts) projects him each frame, but only while someone wants it
 * (`wanted`), so a normal run costs nothing. `point` is null when no island is up, or while he is behind the camera.
 */
import { create } from "zustand";

export interface BossyScreen {
  readonly wanted: boolean;
  readonly point: { readonly x: number; readonly y: number } | null;
}

export const useBossyScreen = create<BossyScreen>()(() => ({ wanted: false, point: null }));

export function wantBossyScreen(wanted: boolean): void {
  useBossyScreen.setState(wanted ? { wanted } : { wanted, point: null });
}

/** The runtime's report; a move under half a pixel is not published. */
export function publishBossyScreen(point: { readonly x: number; readonly y: number } | null): void {
  const known = useBossyScreen.getState().point;
  if (point === null ? known === null : known !== null && Math.abs(known.x - point.x) < 0.5 && Math.abs(known.y - point.y) < 0.5) return;
  useBossyScreen.setState({ point });
}
