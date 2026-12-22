/**
 * The lesson strip's small decisions, as plain functions (tests/world/lessonStrip.test.ts): which stage a run goes to, what
 * the strip's tiles are for a place and a step's size, and which look the address asks for (development only).
 */
import type { StripFrame, StripLook } from "@/components/world/blocky/shared/lessonStrip.mjs";
import type { PlotSize } from "@/lib/sim/types";

/** Where the strip's tile (0, 0) stands on an island: its north-west corner in metres and the ground height there. */
export interface StripPlace {
  readonly x0: number;
  readonly z0: number;
  readonly y: number;
}

/** The largest field a step uses (observatory A4.3.1 is 6 x 10; most are 4 to 10 tiles in 1 row). */
export const STRIP_MAX = Object.freeze({ cols: 16, rows: 12 });

/** A run with a call (a method challenge's reply) plays on the island's own stage; any other run, while a step is open, on the strip. */
export function routeOf(open: boolean, call: boolean): "strip" | "island" {
  return open && !call ? "strip" : "island";
}

export function stripFrameOf(place: StripPlace, plot: PlotSize): StripFrame {
  const { width: cols, height: rows } = plot;
  if (!Number.isSafeInteger(cols) || !Number.isSafeInteger(rows) || cols < 1 || rows < 1 || cols > STRIP_MAX.cols || rows > STRIP_MAX.rows) {
    throw new RangeError(`the lesson strip cannot be ${cols} x ${rows} tiles (1 to ${STRIP_MAX.cols} across, 1 to ${STRIP_MAX.rows} deep)`);
  }
  return { x0: place.x0, z0: place.z0, cols, rows, y: place.y };
}

export function samePlot(a: PlotSize | null, b: PlotSize | null): boolean {
  return a === b || (a !== null && b !== null && a.width === b.width && a.height === b.height);
}

/** `?opt=strip-1|2|3` in development; every other case (production, no option) is look 1. `strip-off` (development): no strip, for the "today" picture. An unknown strip option throws. */
export function stripLookOf(search: string, development: boolean): StripLook | "off" {
  if (!development) return 1;
  const opt = new URLSearchParams(search).get("opt");
  if (opt === null || !opt.startsWith("strip-")) return 1;
  if (opt === "strip-off") return "off";
  const look = Number(opt.slice("strip-".length));
  if (look !== 1 && look !== 2 && look !== 3) throw new Error(`unknown lesson strip look "${opt}"`);
  return look;
}
