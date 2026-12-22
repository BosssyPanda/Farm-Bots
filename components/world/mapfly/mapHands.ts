/**
 * The picture tool's hands for the world map: hold a flight at an exact second, call the store, and time the frames.
 * They exist in development, and in a production build made on purpose for measuring (NEXT_PUBLIC_MAP_HANDS=1 when the
 * build runs); the build players get has none (the whole body is removed where both conditions are false).
 */
import type { WebGLRenderer } from "three";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { useMapView, type MapFlight, type MapWay } from "@/lib/stores/mapView";
import { closeHow, type MapDirector } from "./mapDirector";

interface FrameLog {
  readonly gaps: number[];
  seen: Set<string>;
  geometries: number;
  textures: number;
  last: number;
  request: number;
}

export interface MapHands {
  open(order: ReadonlyArray<IslandId>, start: IslandId): void;
  /** An island's own page is on show (the map opens on it next). */
  visit(id: IslandId): void;
  pick(flight: MapFlight): void;
  goTo(id: IslandId): void;
  step(way: MapWay): void;
  enter(): void;
  /** Holds the running flight at this second since take-off; null lets it go on. */
  hold(seconds: number | null): void;
  /** Holds the next island back this many seconds after the earliest swap time (null: no delay). */
  late(seconds: number | null): void;
  /** The shown island's land and whole island in pixels on the canvas, through the real camera, with how its close view was made. */
  measure(): unknown;
  state(): Record<string, unknown>;
  /** Starts timing the frames; `stop` gives the longest gap and the frames over 50 ms. */
  timeStart(): void;
  /** The frames over 50 ms of the last timed run: what was new (programs, geometries, textures) since the frame before. */
  slow(): unknown[];
  timeStop(): { frames: number; seconds: number; longestMs: number; over50: number; over34: number; medianMs: number; medianFps: number; worstSecondFps: number };
  memory(): { geometries: number; textures: number; programs: number; calls: number; triangles: number };
}

declare global {
  interface Window {
    __map?: MapHands;
  }
}

const enabled = process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_MAP_HANDS === "1";

/** The fewest frames drawn in any whole second of the run (null-safe: runs shorter than a second give their own rate). */
function worstSecond(gaps: number[]): number {
  let worst = Infinity;
  let elapsed = 0;
  let frames = 0;
  for (const gap of gaps) {
    elapsed += gap;
    frames += 1;
    if (elapsed >= 1000) {
      worst = Math.min(worst, (frames * 1000) / elapsed);
      elapsed = 0;
      frames = 0;
    }
  }
  return Number.isFinite(worst) ? Math.round(worst * 10) / 10 : 0;
}

function ensure(): MapHands {
  window.__map ??= {
    open: (order, start) => useMapView.getState().open(order, start),
    visit: (id) => useMapView.getState().visit(id),
    pick: (flight) => useMapView.getState().pickFlight(flight),
    goTo: (id) => useMapView.getState().goTo(id),
    step: (way) => useMapView.getState().step(way),
    enter: () => useMapView.getState().enter(),
    hold: () => undefined,
    late: () => undefined,
    measure: () => null,
    state: () => ({ store: { ...useMapView.getState(), order: undefined } }),
    timeStart: () => undefined,
    slow: () => [],
    timeStop: () => ({ frames: 0, seconds: 0, longestMs: 0, over50: 0, over34: 0, medianMs: 0, medianFps: 0, worstSecondFps: 0 }),
    memory: () => ({ geometries: 0, textures: 0, programs: 0, calls: 0, triangles: 0 }),
  };
  return window.__map;
}

/** The store's calls, from the stage's first mount (the map may not have an island yet). */
export function installStoreHands(): void {
  if (enabled) ensure();
}

/** The director's and the timing hands, while the island runs. */
export function installMapHands(director: MapDirector, invalidate: () => void, gl: WebGLRenderer): () => void {
  if (!enabled) return () => undefined;
  const hands = ensure();
  let log: FrameLog | null = null;
  let slowFrames: unknown[] = [];
  const tick = (now: number): void => {
    if (log === null) return;
    const gap = now - log.last;
    log.gaps.push(gap);
    log.last = now;
    const programs = gl.info.programs ?? [];
    const fresh: string[] = [];
    for (const program of programs) {
      if (!log.seen.has(program.cacheKey)) {
        log.seen.add(program.cacheKey);
        fresh.push(`${program.name} ...${program.cacheKey.slice(-70)}`);
      }
    }
    if (gap > 50) slowFrames.push({ ms: Math.round(gap), programs: fresh, newGeometries: gl.info.memory.geometries - log.geometries, newTextures: gl.info.memory.textures - log.textures });
    log.geometries = gl.info.memory.geometries;
    log.textures = gl.info.memory.textures;
    log.request = requestAnimationFrame(tick);
  };
  const before = { ...hands };
  const open = hands.open;
  const wrap = <A extends unknown[]>(fn: (...args: A) => void) => (...args: A): void => {
    fn(...args);
    invalidate();
  };
  Object.assign(hands, {
    open: wrap(open),
    visit: wrap(hands.visit),
    goTo: wrap(hands.goTo),
    step: wrap(hands.step),
    hold: (seconds: number | null) => {
      director.hold(seconds);
      invalidate();
    },
    late: (seconds: number | null) => director.late(seconds),
    measure: () => {
      const box = gl.domElement.getBoundingClientRect();
      const m = director.measure(box.width, box.height);
      return m === null ? null : { ...m, how: closeHow };
    },
    state: () => ({ ...director.state, store: { ...useMapView.getState(), order: undefined }, calls: gl.info.render.calls }),
    slow: () => slowFrames,
    timeStart: () => {
      slowFrames = [];
      log = { gaps: [], seen: new Set((gl.info.programs ?? []).map((program) => program.cacheKey)), geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, last: performance.now(), request: 0 };
      log.request = requestAnimationFrame(tick);
    },
    timeStop: () => {
      const done = log;
      log = null;
      if (done === null) return { frames: 0, seconds: 0, longestMs: 0, over50: 0, over34: 0, medianMs: 0, medianFps: 0, worstSecondFps: 0 };
      cancelAnimationFrame(done.request);
      const gaps = done.gaps.slice(1);
      const sorted = [...gaps].sort((a, b) => a - b);
      const total = gaps.reduce((sum, gap) => sum + gap, 0);
      return {
        frames: gaps.length,
        seconds: Math.round(total) / 1000,
        longestMs: Math.round(Math.max(0, ...gaps) * 10) / 10,
        over50: gaps.filter((gap) => gap > 50).length,
        over34: gaps.filter((gap) => gap > 34).length,
        medianMs: Math.round((sorted[Math.floor(sorted.length / 2)] ?? 0) * 10) / 10,
        medianFps: Math.round(10000 / Math.max(1, sorted[Math.floor(sorted.length / 2)] ?? 1000)) / 10,
        worstSecondFps: worstSecond(gaps),
      };
    },
    memory: () => ({ geometries: gl.info.memory.geometries, textures: gl.info.memory.textures, programs: gl.info.programs?.length ?? 0, calls: gl.info.render.calls, triangles: gl.info.render.triangles }),
  });
  return () => {
    Object.assign(hands, before);
  };
}
