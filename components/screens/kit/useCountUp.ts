"use client";

import { animate } from "motion/react";
import { useEffect, useState } from "react";

/** shared/ui.js COUNT_MS. */
const COUNT_MS = 400;

interface Run {
  readonly from: number;
  readonly to: number;
  readonly k: number;
}

function shown(run: Run): number {
  return Math.round(run.from + (run.to - run.from) * (1 - Math.pow(1 - run.k, 3)));
}

/**
 * The crop counter of shared/ui.js (setCount): a rise counts up over 400 ms with a cubic ease-out from the
 * number on screen; a drop, a first value and reduced motion snap. null stays null.
 */
export function useCountUp(value: number | null, reduced: boolean): number | null {
  const [seen, setSeen] = useState(value);
  const [run, setRun] = useState<Run | null>(null);
  if (seen !== value) {
    setSeen(value);
    const from = run !== null ? shown(run) : seen;
    setRun(!reduced && value !== null && from !== null && value > from ? { from, to: value, k: 0 } : null);
  }
  const from = run?.from;
  const to = run?.to;
  useEffect(() => {
    if (from === undefined || to === undefined) return;
    const controls = animate(0, 1, {
      duration: COUNT_MS / 1000,
      ease: "linear",
      onUpdate: (k: number) => setRun((now) => (now !== null && now.to === to ? { ...now, k } : now)),
      onComplete: () => setRun((now) => (now !== null && now.to === to ? null : now)),
    });
    return () => controls.stop();
  }, [from, to]);
  return run === null ? value : shown(run);
}
