/**
 * Keyframe playback for the kit, driven by Motion (motion/react). The sample (look-samples commit 6362a5d,
 * shared/ui.js) used element.animate with an effect-wide easing plus optional per-keyframe easings.
 * Motion eases each segment, so this drives one linear 0-1 clock with Motion and applies the sample's
 * easings itself: the keyframes, offsets, durations and easings are the sample's, unchanged.
 * Only transform and opacity are written.
 */
import { animate } from "motion/react";

export type Bezier = readonly [number, number, number, number];

/** CSS named easings the sample used. */
export const EASE_OUT: Bezier = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT: Bezier = [0.42, 0, 0.58, 1];

export interface FrameValues {
  readonly x?: number;
  readonly y?: number;
  readonly rotate?: number;
  readonly scaleX?: number;
  readonly scaleY?: number;
  readonly opacity?: number;
}

export interface Frame extends FrameValues {
  readonly offset: number;
  /** Easing from this keyframe to the next one. */
  readonly ease?: Bezier;
}

export interface PlayOptions {
  /** Milliseconds. */
  readonly duration: number;
  /** The effect-wide easing (the sample's `easing` option); linear when omitted. */
  readonly ease?: Bezier;
  /** Keep the last frame after the end (the sample's fill: 'forwards'). */
  readonly fill?: boolean;
  readonly onFinish?: () => void;
}

const NEWTON_STEPS = 8;
const EPSILON = 1e-5;

/** The CSS cubic-bezier() timing function. */
export function bezierAt(curve: Bezier, t: number): number {
  const [x1, y1, x2, y2] = curve;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (u: number): number => ((ax * u + bx) * u + cx) * u;
  let u = t;
  for (let i = 0; i < NEWTON_STEPS; i += 1) {
    const slope = (3 * ax * u + 2 * bx) * u + cx;
    const error = sampleX(u) - t;
    if (Math.abs(error) < EPSILON || slope === 0) break;
    u -= error / slope;
  }
  const clamped = Math.min(1, Math.max(0, u));
  return ((ay * clamped + by) * clamped + cy) * clamped;
}

type Key = keyof FrameValues;
const KEYS: readonly Key[] = ["x", "y", "rotate", "scaleX", "scaleY", "opacity"];

/** The values at eased progress `p` (0-1) between the keyframes, interpolated linearly per segment. */
export function valuesAt(frames: readonly Frame[], p: number): FrameValues {
  const last = frames.length - 1;
  let i = 0;
  while (i < last - 1 && p > (frames[i + 1]?.offset ?? 1)) i += 1;
  const a = frames[i];
  const b = frames[i + 1];
  if (a === undefined || b === undefined) return a ?? {};
  const span = b.offset - a.offset;
  const raw = span <= 0 ? 1 : Math.min(1, Math.max(0, (p - a.offset) / span));
  const local = a.ease === undefined ? raw : bezierAt(a.ease, raw);
  const out: { [K in Key]?: number } = {};
  for (const key of KEYS) {
    const from = a[key];
    const to = b[key];
    if (from !== undefined && to !== undefined) out[key] = from + (to - from) * local;
  }
  return out;
}

function apply(el: HTMLElement, v: FrameValues): void {
  const parts: string[] = [];
  if (v.x !== undefined || v.y !== undefined) parts.push(`translate(${v.x ?? 0}px, ${v.y ?? 0}px)`);
  if (v.rotate !== undefined) parts.push(`rotate(${v.rotate}deg)`);
  if (v.scaleX !== undefined || v.scaleY !== undefined) parts.push(`scale(${v.scaleX ?? 1}, ${v.scaleY ?? 1})`);
  if (parts.length > 0) el.style.transform = parts.join(" ");
  if (v.opacity !== undefined) el.style.opacity = String(v.opacity);
}

function clear(el: HTMLElement): void {
  el.style.removeProperty("transform");
  el.style.removeProperty("opacity");
}

/** Plays keyframes on an element; returns a cancel function that also removes the inline styles. */
export function playFrames(el: HTMLElement, frames: readonly Frame[], options: PlayOptions): () => void {
  const eased = (t: number): number => (options.ease === undefined ? t : bezierAt(options.ease, t));
  apply(el, valuesAt(frames, eased(0)));
  let done = false;
  const controls = animate(0, 1, {
    duration: options.duration / 1000,
    ease: "linear",
    onUpdate: (t: number) => apply(el, valuesAt(frames, eased(t))),
    onComplete: () => {
      done = true;
      if (options.fill !== true) clear(el);
      options.onFinish?.();
    },
  });
  return () => {
    if (!done) controls.stop();
    clear(el);
  };
}

/** The number-counter pop of shared/ui.js (popEl). */
export function popFrames(scale: number): readonly Frame[] {
  return [
    { offset: 0, scaleX: 1, scaleY: 1, ease: [0.2, 0.8, 0.2, 1] },
    { offset: 0.4, scaleX: scale, scaleY: scale, ease: [0.4, 0, 0.6, 1] },
    { offset: 1, scaleX: 1, scaleY: 1 },
  ];
}

export const POP_MS = 260;
export const POP_SCALE = 1.12;

/** Plays the counter pop. */
export function pop(el: HTMLElement, scale = POP_SCALE): () => void {
  return playFrames(el, popFrames(scale), { duration: POP_MS });
}
