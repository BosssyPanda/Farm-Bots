"use client";
/**
 * The code on the clipboard for a lesson step: read only, with the lit line a Watch step is on, or with one text input
 * per blank for a Fill step. The kit's own code lines (CodeLines in kit/CodeClipboard.tsx) draw the same numbers and colours.
 */
import type { ReactElement } from "react";
import { CODE_AREA_CLASS } from "@/components/screens/kit/CodeClipboard";
import { blankName, KIT_COPY } from "@/components/screens/kit/copy";
import { tokenizeLine } from "@/components/screens/kit/highlight";
import styles from "@/components/screens/kit/kit.module.css";
import { cx } from "@/lib/ui/cx";
import type { LessonBlank } from "@/lib/ui/lessonSteps";
import { splitBlanks } from "./lessonCheck";

const s = styles;

export type BlankState = "open" | "ok" | "bad";

export interface LessonCodeProps {
  readonly fileName: string;
  readonly code: string;
  /** The 1-based line lit now (Watch); null for none. */
  readonly litLine: number | null;
  /** Fill: the blanks, their typed values and states; null for read-only code. */
  readonly blanks: {
    readonly defs: readonly LessonBlank[];
    readonly values: readonly string[];
    readonly states: readonly BlankState[];
    readonly locked: boolean;
    readonly onChange: (index: number, value: string) => void;
  } | null;
}

function Tokens({ text }: { readonly text: string }): ReactElement {
  return (
    <>
      {tokenizeLine(text).map((token, k) => (token.kind === null ? token.text : <span key={k} className={s[token.kind]}>{token.text}</span>))}
    </>
  );
}

export function LessonCode({ fileName, code, litLine, blanks }: LessonCodeProps): ReactElement {
  const rows = splitBlanks(code);
  return (
    <div className={cx(CODE_AREA_CLASS, s["lesson-code"])} data-kit="code-wrap" role="region" aria-label={fileName} tabIndex={blanks === null ? 0 : undefined}>
      <ol className={s.code} role="list" aria-label={`${KIT_COPY.codeLines}, ${rows.length} lines`}>
        {rows.map((pieces, index) => (
          <li key={index} className={cx(s.ln, litLine === index + 1 && s["ln-lit"])} data-line={index + 1} data-lit={litLine === index + 1 ? "true" : undefined}>
            <span className={s.no} aria-hidden="true">{index + 1}</span>
            <code className={s.tx}>
              {pieces.map((piece, k) => {
                if (piece.kind === "text") return <Tokens key={k} text={piece.text} />;
                if (blanks === null) return <span key={k}>________</span>;
                const def = blanks.defs[piece.index];
                if (def === undefined) throw new Error(`the file has more blanks than the step lists (${piece.index + 1})`);
                const longest = Math.max(8, ...def.accepted.map((form) => form.length)) + 2;
                const state = blanks.states[piece.index] ?? "open";
                return (
                  <input
                    key={k}
                    type="text"
                    className={cx(s.blank, state === "ok" && s["blank-ok"], state === "bad" && s["blank-bad"])}
                    style={{ width: `${longest}ch` }}
                    aria-label={blankName(piece.index + 1, blanks.defs.length)}
                    aria-invalid={state === "bad" ? true : undefined}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    readOnly={blanks.locked}
                    value={blanks.values[piece.index] ?? ""}
                    onChange={(event) => blanks.onChange(piece.index, event.target.value)}
                  />
                );
              })}
            </code>
          </li>
        ))}
      </ol>
    </div>
  );
}
