/**
 * The island's loading page (order loading-v2, owner pick "The island builds itself"): when it shows, which pieces of the island
 * have landed, and how it hands over to the live 3D. Pure and clocked by the caller, so each rule is unit-tested without a browser.
 * - no flash: an island drawn inside GRACE_MS never shows the page;
 * - no made-up bar: a piece is released only for what has really arrived (the steps of the load, SHARE); with nothing arriving the
 *   page keeps its clouds and Bossy moving but no piece falls;
 * - the island is drawn: the pieces still in the air land within TAIL_MS, the picture fades in FADE_MS, the camera flies down in
 *   FLIGHT_MS (the live 3D stood at the picture's pose all along), and the card and greeting come with the flight;
 * - motion turned down: the finished picture stands still and the live view replaces it STILL_MS after the island is drawn.
 * Pieces are numbered by rank, the rock first and the tree tops last (the order of the ids picture).
 */
export const GRACE_MS = 400;
export const FADE_MS = 250;
export const FLIGHT_MS = 1000;
export const TAIL_MS = 600;
export const STILL_MS = 250;
/** How long one piece takes to fall, while the load is still going and once the island is drawn. */
export const FALL_MS = 450;
export const FALL_FAST_MS = 350;
/** The gap between two pieces released by one step of the load. */
const GAP_MS = 14;

export type Milestone = "code" | "canvas" | "world" | "built" | "drawn";
/** The share of the island that has landed once each step of the load is done (the steps are really reached, in this order). */
export const SHARE: Readonly<Record<Milestone, number>> = Object.freeze({ code: 0.2, canvas: 0.4, world: 0.7, built: 0.9, drawn: 1 });

export type LoadingStatus = "loading" | null;

export interface LoadingView {
  /** The picture is on screen. */
  readonly visible: boolean;
  /** Pieces that have landed (0 to the number of pieces). */
  readonly landed: number;
  /** Clouds and Bossy move (never under reduced motion). */
  readonly moves: boolean;
  /** 0 to 1: the picture's fade into the live 3D. */
  readonly fade: number;
  /** The live camera stands at the picture's pose (from the start of the load until the flight ends). */
  readonly holdPose: boolean;
  /** 0 to 1: how far the camera has flown from the picture's pose to the lesson view. */
  readonly flight: number;
  /** When the flight starts (ms on the caller's clock), or null before it is known. */
  readonly flightAt: number | null;
  /** The card and the greeting may come. */
  readonly islandThere: boolean;
  readonly status: LoadingStatus;
}

export interface LoadingPlan {
  setPieces(count: number): void;
  /** The pictures cannot be had (missing or too late): the page never shows and the camera is never held. */
  unavailable(): void;
  start(now: number): void;
  reach(step: Milestone, now: number): void;
  /** How far piece `index` has fallen: 0 (not yet released) to 1 (landed). */
  fall(index: number, now: number): number;
  view(now: number): LoadingView;
  /** Milliseconds from `now` until the view changes by itself (a timer for the page), or null. */
  nextChange(now: number): number | null;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function createLoadingPlan({ reduced }: { readonly reduced: boolean }): LoadingPlan {
  let count = 0;
  let startedAt: number | null = null;
  let drawnAt: number | null = null;
  let share = 0;
  let released = 0;
  let releaseAt: number[] = [];
  let fallMs: number[] = [];
  let failed = false;

  const flashed = (): boolean => failed || (startedAt !== null && drawnAt !== null && drawnAt < startedAt + GRACE_MS);

  /** Gives the pieces that the steps reached so far their release times, after the ones released before. */
  function sync(now: number): void {
    const want = Math.floor(count * share + 1e-9);
    if (drawnAt !== null) return;
    let last = released > 0 ? (releaseAt[released - 1] ?? now) : now - GAP_MS;
    for (let i = released; i < want; i += 1) {
      last = Math.max(now, last + GAP_MS);
      releaseAt[i] = last;
      fallMs[i] = FALL_MS;
    }
    released = Math.max(released, want);
  }

  /** The island is drawn: whatever has not started falling yet is released inside TAIL_MS, together. */
  function finish(now: number): void {
    const pending: number[] = [];
    for (let i = 0; i < count; i += 1) if (releaseAt[i] === undefined || (releaseAt[i] ?? 0) > now) pending.push(i);
    const gap = pending.length > 1 ? (TAIL_MS - FALL_FAST_MS) / pending.length : 0;
    pending.forEach((index, k) => {
      releaseAt[index] = now + k * gap;
      fallMs[index] = FALL_FAST_MS;
    });
    released = count;
  }

  const lastLanding = (): number => {
    let end = 0;
    for (let i = 0; i < count; i += 1) end = Math.max(end, (releaseAt[i] ?? 0) + (fallMs[i] ?? FALL_MS));
    return end;
  };
  /** When the picture starts to fade (all landed and drawn), or null. */
  const settledAt = (): number | null => {
    if (drawnAt === null) return null;
    if (reduced) return drawnAt + STILL_MS;
    return Math.max(drawnAt, lastLanding());
  };
  const fadeEnd = (): number | null => {
    const at = settledAt();
    if (at === null) return null;
    return reduced ? at : at + FADE_MS;
  };

  const fall = (index: number, now: number): number => {
    if (reduced) return startedAt !== null && now >= startedAt ? 1 : 0;
    const at = releaseAt[index];
    return at === undefined ? 0 : clamp01((now - at) / (fallMs[index] ?? FALL_MS));
  };

  return {
    unavailable() {
      failed = true;
    },
    setPieces(n) {
      // Pieces that arrive after the island is drawn are too late to build anything.
      if (drawnAt !== null && n > 0) {
        failed = true;
        return;
      }
      count = n;
      releaseAt = [];
      fallMs = [];
      released = 0;
    },
    start(now) {
      startedAt = now;
      failed = false;
      drawnAt = null;
      share = 0;
      released = 0;
      releaseAt = [];
      fallMs = [];
    },
    reach(step, now) {
      if (startedAt === null) return;
      share = Math.max(share, SHARE[step]);
      if (step === "drawn") {
        if (drawnAt === null) {
          drawnAt = now;
          if (!reduced && !flashed()) finish(now);
        }
        return;
      }
      sync(now);
    },
    fall,
    view(now) {
      if (startedAt === null || flashed()) {
        return { visible: false, landed: 0, moves: false, fade: 0, holdPose: false, flight: 0, flightAt: null, islandThere: drawnAt !== null && now >= drawnAt, status: null };
      }
      sync(now);
      const shownFrom = startedAt + GRACE_MS;
      const end = fadeEnd();
      const visible = now >= shownFrom && (end === null || now < end);
      let landed = 0;
      for (let i = 0; i < count; i += 1) if (fall(i, now) >= 1) landed += 1;
      const settled = settledAt();
      const fade = reduced || settled === null ? 0 : clamp01((now - settled) / FADE_MS);
      const flightAt = reduced ? null : end;
      const flight = flightAt === null ? 0 : clamp01((now - flightAt) / FLIGHT_MS);
      const holdPose = !reduced && (flightAt === null || now < flightAt + FLIGHT_MS);
      const islandThere = end !== null && now >= end;
      return { visible, landed, moves: visible && !reduced, fade, holdPose, flight, flightAt, islandThere, status: visible ? "loading" : null };
    },
    nextChange(now) {
      if (startedAt === null || flashed()) return null;
      const shownFrom = startedAt + GRACE_MS;
      if (now < shownFrom) return shownFrom - now;
      const end = fadeEnd();
      return end !== null && now < end ? end - now : null;
    },
  };
}
