"use client";
/**
 * The daily goal on the map (owner's pick "Sun over the island", 23 Dec 2026): the kit's wooden sign on 2 ropes under the 3D arc and sun
 * (components/world/mapfly/dailySun.ts). "Daily goal" and "40 of 60 XP", 7 lanterns (the right one is today), and 1 line below. This
 * part reads the save and tells the 3D sun where to stand (lib/stores/dailySun.ts); the moments of the streak (3, 7, 30, 100 days, a
 * rest day saved used, the comeback) show here on the line, one at a time after the sun has moved, with the lanterns flashing in turn.
 * Never a warning, never a word about losing anything.
 */
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { acquireWorldAudio } from "@/lib/audio/worldAudio";
import { COMEBACK_XP } from "@/content/economy/params";
import { useMapView } from "@/lib/stores/mapView";
import { readSeen, useDailySun } from "@/lib/stores/dailySun";
import { DAILY_COPY } from "@/lib/ui/dailyCopy";
import { dailyReadout, type DailyReadout } from "@/lib/ui/dailyReadout";
import { useSaveSnapshot } from "@/lib/ui/saveHooks";
import type { Save } from "@/lib/save/types";
import styles from "./dailySun.module.css";

const MOMENTS_KEY = "farmbots.sun.moments.v1";
/** The climb takes about 1.2 s; a moment on the line waits for it. */
const AFTER_CLIMB_MS = 1500;
const LINE_MS = 4200;

interface Seen {
  readonly moments: readonly number[];
  readonly freezes: number;
  readonly comebackOld: number;
}

function readMoments(): Seen | null {
  try {
    const raw = localStorage.getItem(MOMENTS_KEY);
    return raw === null ? null : (JSON.parse(raw) as Seen);
  } catch {
    return null;
  }
}

function writeMoments(seen: Seen): void {
  try {
    localStorage.setItem(MOMENTS_KEY, JSON.stringify(seen));
  } catch {
    // Private mode: the moment would show again next visit, which only repeats a kind line.
  }
}

/** The moments the save holds that this browser has not shown yet, in the order they should play (one at a time). */
export function pendingMoments(save: Save, seen: Seen | null): ReadonlyArray<{ readonly line: string; readonly flash: boolean }> {
  const out: Array<{ line: string; flash: boolean }> = [];
  const streak = save.streak;
  if (seen === null) return out;
  for (const moment of streak.moments) if (!seen.moments.includes(moment)) out.push({ line: DAILY_COPY.moment(moment), flash: true });
  if (streak.freezes < seen.freezes && streak.count >= 1) out.push({ line: DAILY_COPY.restUsed, flash: false });
  if (seen.comebackOld > 0 && streak.comeback.oldCount === 0 && streak.count >= seen.comebackOld) out.push({ line: DAILY_COPY.comebackDone(streak.count), flash: true });
  return out;
}

function seenOf(save: Save): Seen {
  return { moments: save.streak.moments, freezes: save.streak.freezes, comebackOld: save.streak.comeback.oldCount };
}

export function DailySunSign(): ReactElement | null {
  const snapshot = useSaveSnapshot();
  const save = snapshot !== null && "save" in snapshot ? (snapshot.save as Save | null) : null;
  const phase = useMapView((state) => state.phase);
  const [clock] = useState(() => ({ now: Date.now(), offset: -new Date().getTimezoneOffset() }));
  const readout: DailyReadout | null = useMemo(() => {
    if (save === null) return null;
    const now = Date.now();
    return dailyReadout(save, now, -new Date().getTimezoneOffset());
    // `clock` is only the first read of the time; each save change reads it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [save, clock]);
  const [line, setLine] = useState<string | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const audio = useRef<ReturnType<typeof acquireWorldAudio> | null>(null);
  const first = useRef(true);
  const lastFraction = useRef(0);

  useEffect(() => {
    audio.current = acquireWorldAudio({ armed: true });
    return () => {
      audio.current?.release();
      audio.current = null;
    };
  }, []);

  // The sun's place, and the moment of the goal: the map opens where the sun stood last time, then it climbs.
  useEffect(() => {
    if (readout === null) return undefined;
    const store = useDailySun.getState();
    if (first.current) {
      first.current = false;
      const seen = readSeen();
      useDailySun.setState({ from: seen ?? readout.fraction });
      lastFraction.current = seen ?? readout.fraction;
    }
    store.set({ target: readout.fraction, reached: readout.goalMet, lanterns: readout.lanterns });
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (readout.goalMet && lastFraction.current < 1) {
      timer = setTimeout(() => {
        useDailySun.getState().reachedNow();
        audio.current?.play("fanfare");
      }, AFTER_CLIMB_MS);
    } else if (readout.fraction > lastFraction.current) {
      timer = setTimeout(() => audio.current?.play("click"), 200);
    }
    lastFraction.current = readout.fraction;
    return () => {
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [readout]);

  // A lantern lights now (today reached 15 XP while the map is open): a small tick.
  const tick = useDailySun((state) => state.tickId);
  useEffect(() => {
    if (tick > 0) audio.current?.play("click");
  }, [tick]);

  // Leaving the map remembers where the sun stood.
  useEffect(() => {
    return () => useDailySun.getState().seen(lastFraction.current);
  }, []);

  // The streak's moments, one at a time, after the sun has moved.
  useEffect(() => {
    if (save === null || readout === null) return undefined;
    const seen = readMoments();
    if (seen === null) {
      writeMoments(seenOf(save));
      return undefined;
    }
    const queue = pendingMoments(save, seen);
    writeMoments(seenOf(save));
    if (queue.length === 0) return undefined;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    queue.forEach((item, index) => {
      timers.push(
        setTimeout(() => {
          setLine(item.line);
          if (item.flash) setFlashKey((key) => key + 1);
        }, AFTER_CLIMB_MS + index * (LINE_MS + 400)),
      );
      timers.push(setTimeout(() => setLine(null), AFTER_CLIMB_MS + index * (LINE_MS + 400) + LINE_MS));
    });
    return () => timers.forEach(clearTimeout);
  }, [save, readout]);

  if (readout === null) return null;
  const comebackLine = save !== null && save.streak.comeback.oldCount > 0 ? DAILY_COPY.comebackOffer(save.streak.comeback.oldCount, Math.max(0, COMEBACK_XP - save.streak.comeback.xp)) : null;
  const rest = DAILY_COPY.restSaved(readout.freezes);
  const base = readout.count === 0 ? DAILY_COPY.startLine : [DAILY_COPY.streak(readout.count), rest].filter(Boolean).join(" · ");
  const shown = line ?? comebackLine ?? base;
  const away = phase !== "here" && phase !== "opening";
  const litCount = readout.lanterns.filter(Boolean).length;
  return (
    <section className={styles.sign} data-away={away ? "true" : undefined} data-daily-sign aria-label={DAILY_COPY.goalLabel}>
      <div className={styles.top}>
        <span>{readout.goalMet ? DAILY_COPY.goalDone : DAILY_COPY.goalLabel}</span>
        <span className={styles.xp}>{DAILY_COPY.xpOf(readout.xp, readout.goal)}</span>
      </div>
      <ul className={styles.lanterns} aria-label={DAILY_COPY.lanternsLabel(litCount)}>
        {readout.lanterns.map((lit, index) => (
          <li key={`${flashKey}-${index}`} className={styles.lantern} data-lit={lit} data-flash={flashKey > 0 && lit ? "true" : undefined} style={{ "--i": index } as React.CSSProperties}>
            <i />
          </li>
        ))}
      </ul>
      <p className={styles.line} role="status">
        {shown}
      </p>
    </section>
  );
}
