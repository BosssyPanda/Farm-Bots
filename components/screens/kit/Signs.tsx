"use client";

import { useEffect, useId, useLayoutEffect, useRef, type CSSProperties, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { EASE_OUT, playFrames, type Frame } from "./kitMotion";
import { useKitReduced } from "./useKitReduced";
import { usePop } from "./usePop";
import { useCountUp } from "./useCountUp";
import { useXpDisplay } from "./useXpDisplay";
import { BulbIcon, CoinIcon, HexIcon, IslandIcon, TargetIcon, WheatIcon } from "./icons";
import { titleOf } from "@/lib/game/level";
import { DASH, KIT_COPY, goalName, hintHeading } from "./copy";
import styles from "./kit.module.css";

const s = styles;

/** shared/ui.js bounceBadge: keyframes, offsets, easings and duration unchanged. */
/** The hint note keeps this much air before the clipboard's left edge. */
const HINT_CLEAR_PX = 12;
const BOUNCE_MS = 520;
const BOUNCE_FRAMES: readonly Frame[] = [
  { offset: 0, scaleX: 1, scaleY: 1, rotate: 0 },
  { offset: 0.35, scaleX: 1.32, scaleY: 1.32, rotate: -8, ease: [0.42, 0, 0.58, 1] },
  { offset: 0.65, scaleX: 0.94, scaleY: 0.94, rotate: 3, ease: [0.42, 0, 0.58, 1] },
  { offset: 1, scaleX: 1, scaleY: 1, rotate: 0 },
];

export interface IslandSignProps {
  /** The island's id: the Menu panel's Settings line returns here. */
  readonly id: string;
  readonly kicker: string;
  readonly name: string;
}

/** The island sign on two ropes. */
export function IslandSign({ kicker, name }: Omit<IslandSignProps, "id">): ReactElement {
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
  /** The challenge's hints in order; empty: no hint for this objective, no Hint button. */
  readonly hints: readonly string[];
  /** How many hints the note shows (1 to hints.length); the last ones open with Next hint. */
  readonly hintsOpen: number;
  /** A lesson step unlocks its hints one at a time: how many of `hints` can be opened now (omitted: all). The heading still counts the whole list. */
  readonly hintsUnlocked?: number;
  /** Marks the Hint button as the thing to click (a new hint has just unlocked). */
  readonly hintAttention?: boolean;
  readonly onNextHint: () => void;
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
    /** The Challenge mini button that goes straight back to the challenge the player came from; null or omitted: no button. */
    readonly onChallenge?: (() => void) | null;
    /** The Lesson button, in the look of Back, that opens the topic's "Bossy explains" card; null or omitted: no button, and the word Lesson is not shown. */
    readonly onLesson?: (() => void) | null;
  } | null;
  /** Opens the lesson of this challenge's concept (the Lesson mini button beside Hint); null or omitted: no button. */
  readonly onLesson?: (() => void) | null;
}

/** The paper work ticket on one string, with the Hint mini button and its note. */
export function ObjectiveTicket({ objective, hints, hintsOpen, hintsUnlocked, hintAttention = false, onNextHint, hintOpen, onHintToggle, walk = null, onLesson = null }: ObjectiveTicketProps): ReactElement {
  const popId = useId();
  const note = useRef<HTMLDivElement | null>(null);
  /** Set by Next hint: the new hint takes the focus once it shows (never on first opening the note). */
  const focusNew = useRef(false);
  const unlocked = Math.min(hintsUnlocked ?? hints.length, hints.length);
  const shown = Math.min(Math.max(hintsOpen, 1), unlocked);
  useLayoutEffect(() => {
    if (!focusNew.current) return;
    focusNew.current = false;
    note.current?.querySelector<HTMLElement>(`[data-hint="${shown}"]`)?.focus();
  }, [shown]);
  const nextHint = (): void => {
    focusNew.current = true;
    onNextHint();
  };
  // The open note ends at least 12 px before the clipboard: --hint-right moves its right edge in from the sign's right edge.
  useLayoutEffect(() => {
    const pop = note.current;
    if (!hintOpen || pop === null) return undefined;
    const place = (): void => {
      const sign = pop.closest<HTMLElement>('[data-kit-part="objective"]');
      const card = document.querySelector<HTMLElement>('[data-kit-part="card"]');
      if (sign === null) return;
      const free = card !== null && getComputedStyle(card).visibility !== "hidden" ? card.getBoundingClientRect().left - HINT_CLEAR_PX : Infinity;
      pop.style.setProperty("--hint-right", `${Math.max(0, Math.round(sign.getBoundingClientRect().right - free))}px`);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [hintOpen, hintsOpen]);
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
            {walk.onLesson != null && <button type="button" className={s["walk-back"]} data-kit-part="lessonButton" onClick={walk.onLesson}>{KIT_COPY.lesson}</button>}
            {walk.ibTag !== undefined && <span className={s["tag-ib"]} data-kit-part="ibTag">{walk.ibTag}</span>}
          </span>
        </div>
      )}
      <div className={s["goal-row"]}>
      {walk === null && <TargetIcon />}
      <p className={s["objective-text"]}>{objective}</p>
      {unlocked > 0 && (
        <div className={s.anchor}>
          <button type="button" className={s.mini} data-attention={hintAttention ? "true" : undefined} aria-expanded={hintOpen} aria-controls={popId} aria-keyshortcuts="H" onClick={onHintToggle}>
            <BulbIcon />
            <span>{KIT_COPY.hintButton}</span>
          </button>
          <div ref={note} id={popId} className={cx(s.pop, s["pop-hint"], hintOpen && s["is-open"])} role="dialog" aria-label={KIT_COPY.hintDialog} tabIndex={0} inert={!hintOpen} data-kit-part="hintNote">
            <p className={s["pop-kicker"]}>{KIT_COPY.hintObjectiveKicker}</p>
            <p className={s["pop-body"]}>{objective}</p>
            {hints.slice(0, shown).map((text, index) => (
              <div key={index} className={s["hint-item"]} role="group" aria-label={`${hintHeading(index + 1, hints.length)}. ${text}`} tabIndex={-1} data-hint={index + 1}>
                <p className={s["pop-kicker"]} aria-hidden="true">{hintHeading(index + 1, hints.length)}</p>
                <p className={cx(s["pop-body"], s["hint-text"], text.includes("\n") && s["hint-code"])} aria-hidden="true">{text}</p>
              </div>
            ))}
            {shown < unlocked && (
              <button type="button" className={cx(s.mini, s["hint-next"])} onClick={nextHint}>
                <span>{KIT_COPY.nextHint}</span>
              </button>
            )}
          </div>
        </div>
      )}
      {onLesson !== null && <button type="button" className={s.mini} onClick={onLesson}><span>{KIT_COPY.lesson}</span></button>}
      {walk?.onChallenge != null && <button type="button" className={s.mini} onClick={walk.onChallenge}><span>{KIT_COPY.challenge}</span></button>}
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
  const title = shown === null ? null : titleOf(shown.level);
  const name = shown === null || text === null ? `Level: ${KIT_COPY.notCounted}` : `Level ${shown.level}, ${text}`;
  return (
    <div className={cx(s.pill, s.level)} role="group" aria-label={name} data-kit-part="level">
      <div ref={badge} className={s.hex} data-kit="hex" aria-hidden="true">
        <HexIcon />
        <span className={s["hex-num"]}>{shown === null ? DASH : shown.level}</span>
      </div>
      <div className={s.xp}>
        <div className={s["xp-top"]}>
          <p className={s["xp-title"]}>{title ?? DASH}</p>
          <p className={s["xp-label"]} aria-hidden="true">{shown === null ? DASH : top ? KIT_COPY.topLevel : `${shown.xp.toLocaleString("en-US")} / ${shown.xpForNext.toLocaleString("en-US")} XP`}</p>
        </div>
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

export interface CropsSignProps extends CountSignProps {
  /** "run": this run's harvest while a program runs. "all": every crop ever harvested, at rest. */
  readonly mode?: "run" | "all";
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
export function CropsSign({ value, reduced = false, mode = "all" }: CropsSignProps): ReactElement {
  const noMotion = useKitReduced(reduced);
  const ref = usePop<HTMLDivElement>(value, noMotion, true);
  const counted = useCountUp(value, noMotion);
  return (
    <div ref={ref} className={cx(s.pill, s.stat)} role="group" aria-label={spoken(mode === "run" ? KIT_COPY.cropsThisRun : KIT_COPY.crops, value)} data-kit-target="crops" data-kit-part="crops" data-crops-mode={mode}>
      <WheatIcon />
      <span className={s["crops-text"]} aria-hidden="true">
        <span className={s["stat-num"]}>{shown(counted)}</span>
        <span className={cx(s["crops-cap"], mode === "run" && s["crops-cap-run"])}>{mode === "run" ? KIT_COPY.thisRun : KIT_COPY.allTime}</span>
      </span>
    </div>
  );
}
