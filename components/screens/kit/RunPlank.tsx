"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { PlayIcon } from "./icons";
import { KIT_COPY } from "./copy";
import { EASE_OUT, playFrames, type Frame } from "./kitMotion";
import { useKitReduced } from "./useKitReduced";
import styles from "./kit.module.css";

const s = styles;

/** shared/ui.js: WIND_MS, BURST_MS, SPARKS, SPARK_MS. */
const WIND_MS = 220;
const BURST_MS = 360;
const SPARKS = 10;
const SPARK_MS = 520;
const SPARK_FAN_START_DEG = -165;
const SPARK_FAN_DEG = 150;
const SPARK_BASE_REACH = 84;
const SPARK_REACH_STEP = 28;
const SPARK_SPIN_DEG = 110;

const WIND_FRAMES: readonly Frame[] = [
  { offset: 0, scaleX: 1, scaleY: 1 },
  { offset: 1, scaleX: 0.94, scaleY: 0.9 },
];
const BURST_FRAMES: readonly Frame[] = [
  { offset: 0, scaleX: 0.94, scaleY: 0.9 },
  { offset: 0.45, scaleX: 1.06, scaleY: 1.06 },
  { offset: 1, scaleX: 1, scaleY: 1 },
];

export type RunPlankState = "idle" | "winding" | "running";

export interface RunPlankProps {
  /** `winding` is the 220 ms press wind-up; the plank also winds up by itself on a press. */
  readonly state: RunPlankState;
  /** Greys the plank out (idle only); winding and running planks are always disabled. */
  readonly disabled?: boolean;
  /** 0 to 1, drawn on the progress track while running. */
  readonly progress?: number;
  /** The phase tag above the plank while running; null or empty shows nothing. */
  readonly phase?: string | null;
  /** Shows the phase tag while the plank is not running (a lesson step that is solved: "Next: Step 3 of 5"). */
  readonly tagged?: boolean;
  /** Slides the plank away (the results sheet takes its place). */
  readonly away?: boolean;
  /** The in-game motion setting is Reduce (the OS setting also counts): a press runs at once, no burst. */
  readonly reduced?: boolean;
  /** The plank's word; omitted: Run. Lesson steps use Check, Got it, Next step and Challenge. The play triangle shows on Run only. */
  readonly label?: string;
  /** Fires after the wind-up (at once under reduced motion). */
  readonly onRun: () => void;
}

function sparkFrames(index: number): readonly Frame[] {
  const angle = ((SPARK_FAN_START_DEG + index * (SPARK_FAN_DEG / (SPARKS - 1))) * Math.PI) / 180;
  const reach = SPARK_BASE_REACH + (index % 3) * SPARK_REACH_STEP;
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach;
  const spin = index % 2 === 1 ? SPARK_SPIN_DEG : -SPARK_SPIN_DEG;
  return [
    { offset: 0, x: 0, y: 0, rotate: 0, scaleX: 1, scaleY: 1, opacity: 1 },
    { offset: 0.55, x: dx * 0.7, y: dy * 0.7, rotate: spin * 0.6, scaleX: 1, scaleY: 1, opacity: 1 },
    { offset: 1, x: dx, y: dy, rotate: spin, scaleX: 0.4, scaleY: 0.4, opacity: 0 },
  ];
}

function spawnSparks(host: HTMLElement): void {
  for (let i = 0; i < SPARKS; i += 1) {
    const spark = document.createElement("i");
    spark.className = cx(s.spark, s[`spark--${i % 4}`]);
    host.append(spark);
    playFrames(spark, sparkFrames(i), { duration: SPARK_MS, ease: EASE_OUT, fill: true, onFinish: () => spark.remove() });
  }
}

/** Run: a painted wooden plank with a green painted arrow. A press winds it up, then bursts sparks. */
export function RunPlank({ state, disabled = false, progress = 0, phase = null, tagged = false, away = false, reduced = false, label, onRun }: RunPlankProps): ReactElement {
  const noMotion = useKitReduced(reduced);
  const [pressed, setPressed] = useState(false);
  const shownState: RunPlankState = state === "idle" && pressed ? "winding" : state;
  const slot = useRef<HTMLDivElement | null>(null);
  const fx = useRef<HTMLDivElement | null>(null);
  const wasWinding = useRef(false);
  const stopWind = useRef<(() => void) | null>(null);
  const windTimer = useRef(0);
  const blocked = shownState !== "idle" || disabled;
  const fill = Math.min(1, Math.max(0, progress));

  useEffect(() => {
    const winding = shownState === "winding";
    const slotNode = slot.current;
    const fxNode = fx.current;
    const was = wasWinding.current;
    wasWinding.current = winding;
    if (noMotion || slotNode === null) return;
    if (winding && !was) {
      stopWind.current = playFrames(slotNode, WIND_FRAMES, { duration: WIND_MS, ease: [0.4, 0, 0.2, 1], fill: true });
    } else if (!winding && was) {
      stopWind.current?.();
      stopWind.current = null;
      playFrames(slotNode, BURST_FRAMES, { duration: BURST_MS, ease: EASE_OUT });
      if (fxNode !== null) spawnSparks(fxNode);
    }
  }, [shownState, noMotion]);

  useEffect(() => () => window.clearTimeout(windTimer.current), []);

  const press = useCallback((): void => {
    if (blocked) return;
    if (noMotion) {
      onRun();
      return;
    }
    setPressed(true);
    windTimer.current = window.setTimeout(() => {
      setPressed(false);
      onRun();
    }, WIND_MS);
  }, [blocked, noMotion, onRun]);

  return (
    <div className={cx(s["run-dock"], away && s["is-away"])} data-running={shownState === "running"} data-tagged={tagged ? "true" : undefined} inert={away}>
      <p className={s["run-phase"]} aria-live="polite" data-kit-part="runPhase">{phase}</p>
      <div ref={slot} className={s["run-slot"]} data-kit-part="run">
        <button type="button" className={s.run} data-state={shownState} aria-disabled={blocked} onClick={press}>
          <span className={s["run-content"]}>
            {(label === undefined || label === KIT_COPY.run) && <PlayIcon />}
            <span className={s["run-dot"]} aria-hidden="true" />
            <span>{shownState === "running" ? KIT_COPY.running : (label ?? KIT_COPY.run)}</span>
          </span>
          <span className={s["run-track"]} aria-hidden="true">
            <i className={s["run-bar"]} style={{ "--k": fill } as CSSProperties} />
          </span>
        </button>
      </div>
      <div ref={fx} className={s["run-fx"]} aria-hidden="true" />
    </div>
  );
}
