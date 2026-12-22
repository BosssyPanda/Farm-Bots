"use client";

import { useEffect, useId, useRef, type CSSProperties, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { EASE_OUT, playFrames, type Frame } from "./kitMotion";
import { useKitReduced } from "./useKitReduced";
import { usePop } from "./usePop";
import { useCountUp } from "./useCountUp";
import { useXpDisplay } from "./useXpDisplay";
import { BulbIcon, CoinIcon, HexIcon, IslandIcon, TargetIcon, WheatIcon } from "./icons";
import { DASH, KIT_COPY, goalName } from "./copy";
import styles from "./kit.module.css";

const s = styles;

/** shared/ui.js bounceBadge: keyframes, offsets, easings and duration unchanged. */
const BOUNCE_MS = 520;
const BOUNCE_FRAMES: readonly Frame[] = [
  { offset: 0, scaleX: 1, scaleY: 1, rotate: 0 },
  { offset: 0.35, scaleX: 1.32, scaleY: 1.32, rotate: -8, ease: [0.42, 0, 0.58, 1] },
  { offset: 0.65, scaleX: 0.94, scaleY: 0.94, rotate: 3, ease: [0.42, 0, 0.58, 1] },
  { offset: 1, scaleX: 1, scaleY: 1, rotate: 0 },
];

export interface IslandSignProps {
  readonly kicker: string;
  readonly name: string;
}

/** The island sign on two ropes. */
export function IslandSign({ kicker, name }: IslandSignProps): ReactElement {
  return (
    <div className={s.island} data-kit-part="island">
      <IslandIcon />
      <div className={s["island-text"]}>
        <p className={s.kicker}>{kicker}</p>
        <h1 className={s["island-name"]}>{name}</h1>
      </div>
    </div>
  );
}

export interface ObjectiveTicketProps {
  readonly objective: string;
  /** null: no hint for this objective, no Hint button. */
  readonly hint: string | null;
  readonly hintOpen: boolean;
  readonly onHintToggle: () => void;
  /** A lesson step: the walk's row (label, pegs, title) above the goal and the Lesson mini button; the ticket grows to two rows. */
  readonly walk?: {
    readonly label: string;
    readonly pegs: readonly ("done" | "now" | "todo")[];
    readonly title: string;
    /** Goes to the step before; null on the first step (no button). */
    readonly onBack: (() => void) | null;
    /** The paper tag at the right end of the row, "IB B2.3.1 · SL"; omitted: no tag (and no Lesson tag). */
    readonly ibTag?: string;
  } | null;
}

/** The paper work ticket on one string, with the Hint mini button and its note. */
export function ObjectiveTicket({ objective, hint, hintOpen, onHintToggle, walk = null }: ObjectiveTicketProps): ReactElement {
  const popId = useId();
  return (
    <div className={cx(s.pill, s["chip-objective"], walk !== null && s["ticket-lesson"])} role="group" aria-label={goalName(objective)} tabIndex={-1} data-kit-part="objective">
      {walk !== null && (
        <div className={s.walk} aria-label={KIT_COPY.walkGroup} role="group">
          <span className={s["walk-label"]}>{walk.label}</span>
          <span className={s.pegs} aria-hidden="true">
            {walk.pegs.map((peg, index) => <i key={index} className={cx(peg === "done" && s["peg-done"], peg === "now" && s["peg-now"])} />)}
          </span>
          <span className={s["walk-title"]}>{walk.title}</span>
          <span className={s["walk-end"]}>
            {walk.onBack !== null && <button type="button" className={s["walk-back"]} onClick={walk.onBack}>{KIT_COPY.back}</button>}
            {walk.ibTag !== undefined && <span className={s["tag-lesson"]} data-kit-part="lessonTag">{KIT_COPY.lesson}</span>}
            {walk.ibTag !== undefined && <span className={s["tag-ib"]} data-kit-part="ibTag">{walk.ibTag}</span>}
          </span>
        </div>
      )}
      <div className={s["goal-row"]}>
      {walk === null && <TargetIcon />}
      <p className={s["objective-text"]}>{objective}</p>
      {hint !== null && (
        <div className={s.anchor}>
          <button type="button" className={s.mini} aria-expanded={hintOpen} aria-controls={popId} aria-keyshortcuts="H" onClick={onHintToggle}>
            <BulbIcon />
            <span>{KIT_COPY.hintButton}</span>
          </button>
          <div id={popId} className={cx(s.pop, s["pop-hint"], hintOpen && s["is-open"])} role="dialog" aria-label={KIT_COPY.hintDialog} inert={!hintOpen} data-kit-part="hintNote">
            <p className={s["pop-kicker"]}>{KIT_COPY.hintObjectiveKicker}</p>
            <p className={s["pop-body"]}>{objective}</p>
            <p className={s["pop-kicker"]}>{KIT_COPY.hintKicker}</p>
            <p className={s["pop-body"]}>{hint}</p>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

export interface LevelSignProps {
  /** null: not counted yet. The badge shows a dash and the bar is empty. */
  readonly level: { readonly level: number; readonly xp: number; readonly xpForNext: number } | null;
  /** The in-game motion setting is Reduce (the OS setting also counts). */
  readonly reduced?: boolean;
}

/** The level sign with its XP bar. A gain fills the bar; a level-up bounces the badge. */
export function LevelSign({ level, reduced = false }: LevelSignProps): ReactElement {
  const noMotion = useKitReduced(reduced);
  const shown = useXpDisplay(level, noMotion);
  const badge = useRef<HTMLDivElement | null>(null);
  const bounce = shown?.bounce ?? 0;
  const lastBounce = useRef(bounce);
  useEffect(() => {
    const node = badge.current;
    const changed = bounce !== lastBounce.current;
    lastBounce.current = bounce;
    if (!changed || noMotion || node === null) return;
    return playFrames(node, BOUNCE_FRAMES, { duration: BOUNCE_MS, ease: EASE_OUT });
  }, [bounce, noMotion]);
  // At the top level nothing more is needed: the bar stays full and has no range to report.
  const top = shown !== null && shown.xpForNext === 0;
  const text = shown === null ? null : top ? KIT_COPY.topLevel : `${shown.xp} of ${shown.xpForNext} XP`;
  const fill = shown === null ? 0 : top ? 1 : Math.min(1, Math.max(0, shown.xp / shown.xpForNext));
  const name = shown === null || text === null ? `Level: ${KIT_COPY.notCounted}` : `Level ${shown.level}, ${text}`;
  return (
    <div className={cx(s.pill, s.level)} role="group" aria-label={name} data-kit-part="level">
      <div ref={badge} className={s.hex} data-kit="hex" aria-hidden="true">
        <HexIcon />
        <span className={s["hex-num"]}>{shown === null ? DASH : shown.level}</span>
      </div>
      <div className={s.xp}>
        <p className={s["xp-label"]} aria-hidden="true">{shown === null ? DASH : top ? KIT_COPY.topLevel : `${shown.xp} / ${shown.xpForNext} XP`}</p>
        <div
          className={s["xp-track"]}
          {...(shown === null || text === null || top
            ? { "aria-hidden": true }
            : { role: "progressbar", "aria-label": KIT_COPY.experience, "aria-valuemin": 0, "aria-valuemax": shown.xpForNext, "aria-valuenow": shown.xp, "aria-valuetext": text })}
        >
          <i className={cx(s["xp-fill"], shown?.snap === true && s["is-snap"])} style={{ "--k": fill } as CSSProperties} />
        </div>
      </div>
    </div>
  );
}

interface CountSignProps {
  /** null: not counted yet, shown as a dash. */
  readonly value: number | null;
  readonly reduced?: boolean;
}

function shown(value: number | null): string {
  return value === null ? DASH : value.toLocaleString("en-US");
}

function spoken(label: string, value: number | null): string {
  return `${label}: ${value === null ? KIT_COPY.notCounted : value.toLocaleString("en-US")}`;
}

/** The coins sign. */
export function CoinsSign({ value, reduced = false }: CountSignProps): ReactElement {
  const ref = usePop<HTMLDivElement>(value, useKitReduced(reduced), true);
  return (
    <div ref={ref} className={cx(s.pill, s.stat, s["coin-chip"])} role="group" aria-label={spoken(KIT_COPY.coins, value)} data-kit-part="coins">
      <CoinIcon />
      <span className={s["stat-num"]} aria-hidden="true">{shown(value)}</span>
    </div>
  );
}

/** The crops sign. The world flies harvest sparkles to the element marked data-kit-target="crops". */
export function CropsSign({ value, reduced = false }: CountSignProps): ReactElement {
  const noMotion = useKitReduced(reduced);
  const ref = usePop<HTMLDivElement>(value, noMotion, true);
  const counted = useCountUp(value, noMotion);
  return (
    <div ref={ref} className={cx(s.pill, s.stat)} role="group" aria-label={spoken(KIT_COPY.crops, value)} data-kit-target="crops" data-kit-part="crops">
      <WheatIcon />
      <span className={s["stat-num"]} aria-hidden="true">{shown(counted)}</span>
    </div>
  );
}
