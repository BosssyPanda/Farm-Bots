/** Value maths for the Slider: validation, clamping and snapping to the step. */
export interface SliderRange {
  readonly min: number;
  readonly max: number;
  readonly step: number;
}

/** PageUp/PageDown move this many steps (WAI-ARIA APG slider). */
export const PAGE_STEPS = 10;

export function checkRange({ min, max, step }: SliderRange, value: number): void {
  if (![min, max, step, value].every(Number.isFinite)) throw new RangeError("slider min, max, step and value must be finite");
  if (min >= max) throw new RangeError(`slider min ${min} must be below max ${max}`);
  if (step <= 0) throw new RangeError(`slider step must be positive, got ${step}`);
  if (value < min || value > max) throw new RangeError(`slider value ${value} is outside ${min}-${max}`);
}

function decimalsOf(step: number): number {
  const text = String(step);
  const dot = text.indexOf(".");
  return dot < 0 ? 0 : text.length - dot - 1;
}

/** Clamps to the range and snaps to the nearest step, without float drift. */
export function snapValue(raw: number, { min, max, step }: SliderRange): number {
  const clamped = Math.min(max, Math.max(min, raw));
  const snapped = min + Math.round((clamped - min) / step) * step;
  return Number(Math.min(max, snapped).toFixed(decimalsOf(step)));
}

/** The value a key moves to, or null when the key does nothing. */
export function keyValue(key: string, value: number, range: SliderRange): number | null {
  const { min, max, step } = range;
  const moves: Readonly<Record<string, number>> = {
    ArrowRight: value + step,
    ArrowUp: value + step,
    ArrowLeft: value - step,
    ArrowDown: value - step,
    PageUp: value + step * PAGE_STEPS,
    PageDown: value - step * PAGE_STEPS,
    Home: min,
    End: max,
  };
  return key in moves ? snapValue(moves[key], range) : null;
}

/** 0 at min, 1 at max. */
export function fractionOf(value: number, { min, max }: SliderRange): number {
  return (value - min) / (max - min);
}
