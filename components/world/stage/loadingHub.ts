/**
 * The one loading plan of the stage (loadingPlan.ts) for the parts that need it: the stage says when an island's page opens and
 * when its first frame is drawn, the load says which steps it has really done, the page (IslandLoading) reads the view, and the
 * island's camera holds the picture's pose until the flight. A plain module store, so none of them imports another's component.
 * Nothing in it imports three.js.
 */
import { createLoadingPlan, type LoadingPlan, type LoadingView, type Milestone } from "./loadingPlan";

/** For the picture tools (development and measuring builds): "off" opens the island without a loading page, "freeze" keeps the finished picture over the live island at the hold pose. */
export type LoadingMeasure = "off" | "freeze" | null;
const measuring = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_MAP_HANDS === "1";
export function measureMode(): LoadingMeasure {
  if (!measuring || typeof window === "undefined") return null;
  const mode = new URLSearchParams(window.location.search).get("loading");
  return mode === "off" || mode === "freeze" ? mode : null;
}

let plan: LoadingPlan | null = null;
let version = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | null = null;

const clock = (): number => performance.now();

function changed(): void {
  version += 1;
  for (const listener of [...listeners]) listener();
  if (timer !== null) clearTimeout(timer);
  timer = null;
  const next = plan?.nextChange(clock()) ?? null;
  if (next !== null) timer = setTimeout(changed, next + 1);
}

let bootOver = false;

/**
 * The first picture in the page's own HTML (IslandBoot) is over: the loading page has taken over, or none is coming. It belongs to the
 * first load of the site in a tab, so it never comes back: a player who walks from the map to an island has the world drawn already.
 */
export function endBoot(): void {
  if (bootOver) return;
  bootOver = true;
  changed();
}

export function bootIsOver(): boolean {
  return bootOver;
}

/** An island's page opened and no island is drawn yet. */
export function beginLoading(reduced: boolean, pieces = 0): void {
  plan = createLoadingPlan({ reduced });
  plan.setPieces(pieces);
  plan.start(clock());
  changed();
}

/** The picture's pieces are known (their number). */
export function setLoadingPieces(count: number): void {
  if (plan === null) return;
  plan.setPieces(count);
  changed();
}

/** A step of the load is really done. Ignored when no loading page is under way (the map's flights build islands too). */
export function markStep(step: Milestone): void {
  if (plan === null) return;
  plan.reach(step, clock());
  changed();
}

/** The pictures of this island cannot be had: no loading page. */
export function loadingUnavailable(): void {
  if (plan === null) return;
  plan.unavailable();
  changed();
}

/** The loading page is over (the island's page closed). */
export function endLoading(): void {
  plan = null;
  changed();
}

const IDLE: LoadingView = Object.freeze({ visible: false, landed: 0, moves: false, fade: 0, holdPose: false, flight: 0, flightAt: null, islandThere: true, status: null });

export function readLoading(): LoadingView {
  if (plan === null) return IDLE;
  const view = plan.view(clock());
  // Frozen for a picture: nothing fades and the camera stays at the pose.
  if (measureMode() === "freeze" && (view.visible || view.holdPose || view.islandThere)) return { ...view, visible: true, fade: 0, flight: 0, islandThere: false };
  return view;
}

/** A loading plan is under way (the page may still be waiting for its first moment). */
export function loadingActive(): boolean {
  return plan !== null;
}

export function fallOf(index: number): number {
  return plan === null ? 0 : plan.fall(index, clock());
}

/** For the island's camera: null when it is free, else how far its flight from the picture's pose to the lesson view has gone (0: at the pose). */
export function poseHold(): number | null {
  const view = readLoading();
  return view.holdPose ? view.flight : null;
}

export function subscribeLoading(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Changes whenever an event happened: the snapshot for `useSyncExternalStore`. */
export function loadingVersion(): number {
  return version;
}
