/**
 * Concept progress as a ring: the arc covers done of total. Decorative
 * (aria-hidden): the text beside it carries the numbers. Static: no motion.
 * done is null while the count is not known (the save not read yet, or not
 * loadable): the track alone, claiming nothing.
 */
import type { ReactElement } from "react";

/** The ring's one size, CSS px; the map's lock icon matches it. */
export const PROGRESS_RING_PX = 32;
const STROKE_PX = 4;
/** SVG circles start at 3 o'clock; the arc starts at 12. */
const START_DEG = -90;

export interface ProgressRingProps {
  /** null: not known yet. */
  readonly done: number | null;
  readonly total: number;
  readonly className?: string;
}

/** data-progress while the count is not known. */
export const UNKNOWN_PROGRESS = "unknown";

function checkCounts(done: number | null, total: number): void {
  if (!Number.isInteger(total) || total < 1) throw new RangeError(`progress total must be a positive integer, got ${total}`);
  if (done !== null && (!Number.isInteger(done) || done < 0 || done > total)) {
    throw new RangeError(`progress done must be an integer from 0 to ${total}, got ${done}`);
  }
}

export function ProgressRing({ done, total, className }: ProgressRingProps): ReactElement {
  checkCounts(done, total);
  const center = PROGRESS_RING_PX / 2;
  const radius = center - STROKE_PX / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg
      width={PROGRESS_RING_PX}
      height={PROGRESS_RING_PX}
      viewBox={`0 0 ${PROGRESS_RING_PX} ${PROGRESS_RING_PX}`}
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-progress={done === null ? UNKNOWN_PROGRESS : `${done}/${total}`}
      className={className}
    >
      <circle cx={center} cy={center} r={radius} stroke="currentColor" strokeWidth={STROKE_PX} className="text-ink/20" />
      {done !== null && done > 0 && (
        <circle
          cx={center}
          cy={center}
          r={radius}
          stroke="currentColor"
          strokeWidth={STROKE_PX}
          strokeLinecap="round"
          strokeDasharray={`${(done / total) * circumference} ${circumference}`}
          transform={`rotate(${START_DEG} ${center} ${center})`}
          className="text-ok"
        />
      )}
    </svg>
  );
}
