/** The question with its choices, and the result lines: the parts of a lesson step that sit on the clipboard sheet. */
import type { ReactElement } from "react";
import { KIT_COPY, choiceName, xpGain } from "@/components/screens/kit/copy";
import styles from "@/components/screens/kit/kit.module.css";
import { cx } from "@/lib/ui/cx";
import type { LessonChoice } from "@/lib/ui/lessonSteps";
import type { AnswerTone } from "@/lib/audio/worldAudio";

const s = styles;

export interface ResultLine {
  readonly kind: "bad" | "ok" | "info";
  readonly text: string;
  /** The answer the player chose, shown first in the code font (a Predict note); the sentence follows in `text`. */
  readonly lead?: string;
  /** The XP this line paid; 0 or absent shows no chip. */
  readonly xp?: number;
}

/** The tone the result lines call for: a Not yet line is wrong, otherwise a Right line is right, a note alone is none. */
export function answerToneOf(lines: readonly ResultLine[]): AnswerTone | null {
  if (lines.some((line) => line.kind === "bad")) return "wrong";
  return lines.some((line) => line.kind === "ok") ? "right" : null;
}

const TAGS = { bad: KIT_COPY.notYet, ok: KIT_COPY.right, info: KIT_COPY.notGraded } as const;

export function ResultLines({ lines, reason = null }: { readonly lines: readonly ResultLine[]; readonly reason?: string | null }): ReactElement | null {
  return (
    <div role="status" aria-live="polite" data-kit-part="lessonLines">
      {reason !== null && <p className={s["fb-reason"]} data-kit-part="checkReason">{reason}</p>}
      {lines.map((line, index) => (
        <p key={index} className={s.fb} data-kind={line.kind}>
          <span className={cx(s["fb-tag"], s[`fb-tag-${line.kind}`])}>{TAGS[line.kind]}</span>
          <span className={s["fb-text"]}>{line.lead !== undefined && <span className={s["fb-lead"]}>{line.lead}</span>}{line.text}</span>
          {line.xp !== undefined && line.xp > 0 && <span className={s["fb-xp"]}>{xpGain(line.xp)}</span>}
        </p>
      ))}
    </div>
  );
}

export interface ChoicesProps {
  readonly question: string;
  readonly choices: readonly LessonChoice[];
  readonly picked: number | null;
  /** The choices already ruled out by a wrong check. */
  readonly struck: readonly number[];
  /** The right choice once solved; null before. */
  readonly right: number | null;
  readonly onPick: (index: number) => void;
  /** Marks the choices as the thing to click while none is picked (founder answer line 180). */
  readonly attention?: boolean;
  /** A short note under the question (the tile-pair note); null for none. */
  readonly note?: string | null;
}

export function Choices({ question, choices, picked, struck, right, onPick, attention = false, note = null }: ChoicesProps): ReactElement {
  return (
    <div className={s["sheet-q"]} data-kit-part="question">
      <p className={s.q}>{question}</p>
      {note !== null && (
        <p className={s["step-note"]} data-kit-part="tilePairNote">
          {note}
        </p>
      )}
      <div className={s.choices} role="group" aria-label={KIT_COPY.choicesGroup} data-attention={attention ? "true" : undefined}>
        {choices.map((choice, index) => {
          const isRight = right === index;
          const isStruck = struck.includes(index);
          return (
            <button
              key={index}
              type="button"
              className={cx(s.choice, isStruck && s["choice-wrong"], isRight && s["choice-right"])}
              aria-pressed={picked === index}
              aria-label={choiceName(choice.text, isRight ? KIT_COPY.right : isStruck ? KIT_COPY.notYet : null)}
              disabled={right !== null || isStruck}
              onClick={() => onPick(index)}
            >
              {choice.text}
              {isStruck && <span className={cx(s["choice-mark"], s["choice-mark-bad"])} aria-hidden="true">{KIT_COPY.notYet}</span>}
              {isRight && <span className={cx(s["choice-mark"], s["choice-mark-ok"])} aria-hidden="true">{KIT_COPY.right}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
