"use client";

import { useId, type CSSProperties, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { usePop } from "./usePop";
import { BulbIcon, CoinIcon, HexIcon, IslandIcon, TargetIcon, WheatIcon } from "./icons";
import { DASH, KIT_COPY } from "./copy";
import styles from "./kit.module.css";

const s = styles;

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
}

/** The paper work ticket on one string, with the Hint mini button and its note. */
export function ObjectiveTicket({ objective, hint, hintOpen, onHintToggle }: ObjectiveTicketProps): ReactElement {
  const popId = useId();
  return (
    <div className={cx(s.pill, s["chip-objective"])} role="group" aria-label={KIT_COPY.objectiveGroup} data-kit-part="objective">
      <TargetIcon />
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
  );
}

export interface LevelSignProps {
  readonly level: number;
  readonly xp: number;
  readonly xpForNext: number;
}

/** The level sign with its XP bar. */
export function LevelSign({ level, xp, xpForNext }: LevelSignProps): ReactElement {
  const fill = Math.min(1, Math.max(0, xp / xpForNext));
  const text = `${xp} of ${xpForNext} XP`;
  return (
    <div className={cx(s.pill, s.level)} role="group" aria-label={`Level ${level}, ${text}`} data-kit-part="level">
      <div className={s.hex} data-kit="hex" aria-hidden="true">
        <HexIcon />
        <span className={s["hex-num"]}>{level}</span>
      </div>
      <div className={s.xp}>
        <p className={s["xp-label"]} aria-hidden="true">{`${xp} / ${xpForNext} XP`}</p>
        <div className={s["xp-track"]} role="progressbar" aria-label={KIT_COPY.experience} aria-valuemin={0} aria-valuemax={xpForNext} aria-valuenow={xp} aria-valuetext={text}>
          <i className={s["xp-fill"]} style={{ "--k": fill } as CSSProperties} />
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
  const ref = usePop<HTMLDivElement>(value, reduced, true);
  return (
    <div ref={ref} className={cx(s.pill, s.stat, s["coin-chip"])} role="group" aria-label={spoken(KIT_COPY.coins, value)} data-kit-part="coins">
      <CoinIcon />
      <span className={s["stat-num"]} aria-hidden="true">{shown(value)}</span>
    </div>
  );
}

/** The crops sign. The world flies harvest sparkles to the element marked data-kit-target="crops". */
export function CropsSign({ value, reduced = false }: CountSignProps): ReactElement {
  const ref = usePop<HTMLDivElement>(value, reduced, false);
  return (
    <div ref={ref} className={cx(s.pill, s.stat)} role="group" aria-label={spoken(KIT_COPY.crops, value)} data-kit-target="crops" data-kit-part="crops">
      <WheatIcon />
      <span className={s["stat-num"]} aria-hidden="true">{shown(value)}</span>
    </div>
  );
}
