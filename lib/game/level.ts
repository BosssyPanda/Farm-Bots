/*
 * The level curve (universe brief v2 section 5.5): XP from level n to n + 1 is 60 + 12 x (n - 1), so the XP
 * needed to reach level L is 60 x (L - 1) + 6 x (L - 1) x (L - 2). Levels stop at 50. The level is derived from
 * the XP total and never stored.
 */

import { LEVEL_BASE_XP, LEVEL_STEP_XP, LEVELS_PER_TITLE, LEVEL_TITLES, MAX_LEVEL } from "@/content/economy/params";

/** Cumulative XP needed to reach `level` (level 1 needs 0). */
export function xpForLevel(level: number): number {
  const steps = level - 1;
  return LEVEL_BASE_XP * steps + (LEVEL_STEP_XP / 2) * steps * (steps - 1);
}

/** The level a total reaches, 1 to MAX_LEVEL. */
export function levelOf(totalXp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && totalXp >= xpForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

export interface LevelProgress {
  readonly level: number;
  /** XP into the current level. */
  readonly into: number;
  /** XP the current level needs to finish; 0 at the top level. */
  readonly needed: number;
}

export function levelProgress(totalXp: number): LevelProgress {
  const level = levelOf(totalXp);
  if (level >= MAX_LEVEL) {
    return { level, into: totalXp - xpForLevel(level), needed: 0 };
  }
  return { level, into: totalXp - xpForLevel(level), needed: xpForLevel(level + 1) - xpForLevel(level) };
}

/** The title of a level: 10 titles, 5 levels each. */
export function titleOf(level: number): string {
  const index = Math.min(LEVEL_TITLES.length - 1, Math.max(0, Math.floor((level - 1) / LEVELS_PER_TITLE)));
  return LEVEL_TITLES[index];
}
