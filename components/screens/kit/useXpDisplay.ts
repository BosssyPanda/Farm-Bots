"use client";

import { useEffect, useRef, useState } from "react";

export interface XpValues {
  readonly level: number;
  readonly xp: number;
  readonly xpForNext: number;
}

export interface XpDisplay extends XpValues {
  /** True: the bar jumps (no transition). */
  readonly snap: boolean;
  /** Counts up each time the level badge should bounce. */
  readonly bounce: number;
}

/** shared/ui.js XP_FILL_MS and LEVEL_GAP_MS. */
const XP_FILL_MS = 560;
const LEVEL_GAP_MS = 140;
/** shared/ui.js addXP: keeps the level-up loop bounded. */
const MAX_LEVELS = 20;

interface Step {
  readonly xp: number;
  readonly level: number;
  readonly up: boolean;
}

function planSteps(from: XpValues, to: XpValues): readonly Step[] | null {
  if (to.xpForNext !== from.xpForNext || to.level < from.level) return null;
  if (to.level === from.level && to.xp <= from.xp) return null;
  if (to.level - from.level > MAX_LEVELS) return null;
  const steps: Step[] = [];
  for (let level = from.level; level < to.level; level += 1) steps.push({ xp: from.xpForNext, level: level + 1, up: true });
  steps.push({ xp: to.xp, level: to.level, up: false });
  return steps;
}

function snapTo(values: XpValues, bounce: number): XpDisplay {
  return { ...values, snap: true, bounce };
}

/**
 * What the level sign shows while its target values change (shared/ui.js addXP and settleXP): a gain fills the
 * bar, and each level-up fills it to the end, bounces the badge, then empties it (snap) and goes on. Anything
 * else, and any change under reduced motion, snaps to the new values. null in, null out.
 */
export function useXpDisplay(target: XpValues | null, reduced: boolean): XpDisplay | null {
  const [shown, setShown] = useState<XpDisplay | null>(target === null ? null : snapTo(target, 0));
  const committed = useRef<XpValues | null>(target);
  const level = target?.level;
  const xp = target?.xp;
  const xpForNext = target?.xpForNext;
  useEffect(() => {
    const next = level === undefined || xp === undefined || xpForNext === undefined ? null : { level, xp, xpForNext };
    const before = committed.current;
    committed.current = next;
    const timers: number[] = [];
    const plan = next === null || before === null || reduced ? null : planSteps(before, next);
    if (next === null || before === null || plan === null) {
      setShown((now) => (next === null ? null : snapTo(next, now?.bounce ?? 0)));
      return;
    }
    let at = 0;
    for (const step of plan) {
      const fill = at;
      timers.push(window.setTimeout(() => setShown((now) => ({ level: now?.level ?? before.level, xp: step.xp, xpForNext: next.xpForNext, snap: false, bounce: now?.bounce ?? 0 })), fill));
      if (step.up) {
        at += XP_FILL_MS;
        timers.push(window.setTimeout(() => setShown((now) => ({ level: step.level, xp: 0, xpForNext: next.xpForNext, snap: true, bounce: (now?.bounce ?? 0) + 1 })), at));
        at += LEVEL_GAP_MS;
      }
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [level, xp, xpForNext, reduced]);
  return shown;
}
