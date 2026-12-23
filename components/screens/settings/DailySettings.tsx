"use client";
/**
 * Settings: the daily goal (30, 60, 100 or 200 XP) and the day off (None or a weekday), in the look of the rows above. They write the save
 * through the rules in lib/game/daily.ts (setGoal, setRestWeekday); the day off can change once in 14 days, and when it cannot yet the
 * row says so plainly.
 */
import { useCallback, useId, useState, useSyncExternalStore, type ReactElement } from "react";
import styles from "@/components/screens/plain/plain.module.css";
import { DAILY_GOALS, REST_DAY_CHANGE_DAYS } from "@/content/economy/params";
import { dayKey, daysBetween } from "@/lib/game/clock";
import { setGoal, setRestWeekday } from "@/lib/game/daily";
import type { Save } from "@/lib/save/types";
import { DAILY_COPY } from "@/lib/ui/dailyCopy";
import { getLiveKit } from "@/lib/ui/run/liveKit";
import { wallNow, wallOffset } from "@/lib/ui/wallClock";
import { PlankSegmented, type SegmentOption } from "./PlankControls";

const COPY = DAILY_COPY.settings;
const GOAL_OPTIONS: readonly SegmentOption<string>[] = DAILY_GOALS.map((goal) => ({ value: String(goal), label: COPY.goalUnit(goal) }));
/** Monday first; "none" stands first of all. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
const OFF_OPTIONS: readonly SegmentOption<string>[] = [{ value: "none", label: COPY.offNone }, ...WEEK_ORDER.map((day) => ({ value: String(day), label: COPY.weekdays[day] }))];

const offset = wallOffset;

/** The live save store; the kit exists only in the browser, so the server render and hydration read no save. */
const NO_STORE = (): null => null;

function useSave(): Save | null {
  const subscribe = useCallback((listener: () => void) => getLiveKit().saveStore.subscribe(listener), []);
  return useSyncExternalStore(subscribe, () => getLiveKit().saveStore.getSnapshot().save, NO_STORE);
}

/** Days until the day off may change again; 0 when it may now. */
export function daysUntilDayOffChanges(save: Save, now: number, offsetMinutes: number): number {
  const changed = save.streak.restChangedDay;
  if (changed === null) return 0;
  const today = dayKey(now, offsetMinutes);
  return Math.max(0, REST_DAY_CHANGE_DAYS - daysBetween(changed, today));
}

export function DailySettings(): ReactElement | null {
  const save = useSave();
  const goalId = useId();
  const offId = useId();
  const [refused, setRefused] = useState(false);
  if (save === null) return null;
  const wait = daysUntilDayOffChanges(save, wallNow(), offset());
  const store = getLiveKit().saveStore;
  const chooseGoal = (value: string): void => {
    store.update((current) => {
      const next = setGoal(current, Number(value), wallNow(), offset());
      return next.ok ? next.value : current;
    });
  };
  const chooseOff = (value: string): void => {
    let failed = false;
    store.update((current) => {
      const next = setRestWeekday(current, value === "none" ? null : Number(value), wallNow(), offset());
      failed = !next.ok;
      return next.ok ? next.value : current;
    });
    setRefused(failed);
  };

  return (
    <>
      <section aria-labelledby={goalId} className={styles.group}>
        <h2 id={goalId} className={styles.h2}>
          {COPY.goalTitle}
        </h2>
        <PlankSegmented label={COPY.goalTitle} options={GOAL_OPTIONS} value={String(save.daily.goal)} onChange={chooseGoal} columns={4} />
        <p className={styles.note}>{COPY.goalHint}</p>
      </section>
      <section aria-labelledby={offId} className={styles.group}>
        <h2 id={offId} className={styles.h2}>
          {COPY.offTitle}
        </h2>
        <PlankSegmented label={COPY.offTitle} options={OFF_OPTIONS} value={save.streak.restWeekday === null ? "none" : String(save.streak.restWeekday)} onChange={chooseOff} columns={8} />
        <p className={styles.note} aria-live="polite">
          {wait > 0 || refused ? COPY.offLocked(Math.max(1, wait)) : COPY.offHint}
        </p>
      </section>
    </>
  );
}
