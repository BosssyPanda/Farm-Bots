"use client";
/**
 * The code on the clipboard for a lesson step: read only, with the lit line a Watch step is on, or with one text input
 * per blank for a Fill step. The kit's own code lines (CodeLines in kit/CodeClipboard.tsx) draw the same numbers and colours.
 */
import { Fragment, useEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactElement } from "react";
import { CODE_AREA_CLASS } from "@/components/screens/kit/CodeClipboard";
import { blankName, KIT_COPY } from "@/components/screens/kit/copy";
import { blankWidth, hang, indentOf, tokenizeLine, type Token } from "@/components/screens/kit/highlight";
import styles from "@/components/screens/kit/kit.module.css";
import { cx } from "@/lib/ui/cx";
import type { LessonBlank } from "@/lib/ui/lessonSteps";
import { nextEmptyBlank, splitBlanks } from "./lessonCheck";

const s = styles;

export type BlankState = "open" | "ok" | "bad";

export interface LessonCodeProps {
  /** The line colouring; Java unless the database screen gives its own. */
  readonly tokenize?: (line: string) => readonly Token[];
  readonly fileName: string;
  readonly code: string;
  /** The 1-based line lit now (Watch); null for none. */
  readonly litLine: number | null;
  /** The watched values of this moment ("i = 1"), a small paper tag at the end of the lit line; null or omitted: none. */
  readonly watchTag?: string | null;
  /** How many more columns a wrapped row hangs than the line is indented (database lines: 2). */
  readonly hangBy?: number;
  /** Fill: the blanks, their typed values and states; null for read-only code. */
  readonly blanks: {
    readonly defs: readonly LessonBlank[];
    readonly values: readonly string[];
    readonly states: readonly BlankState[];
    readonly locked: boolean;
    /** Marks the empty blanks as the thing to click (founder answer line 180). */
    readonly attention: boolean;
    readonly onChange: (index: number, value: string) => void;
    /** Enter in the last empty blank, with every blank filled: the plank's Check (owner pick, 2026-12-24). In any other blank Enter goes to the next empty one. */
    readonly onEnter: () => void;
    /** The next empty blank is in another file of the step (its number, 0-based): that file's tab opens. */
    readonly onElsewhere?: (index: number) => void;
    /** The blanks (their numbers, 1-based) whose word autocorrect just repaired: they sit on #FFD27A until the next key press. */
    readonly fixed?: readonly number[];
    /** How many blanks the step's earlier files hold: this file's blanks count on from there (a Fill can have blanks in 2 files). */
    readonly base?: number;
  } | null;
}

function Tokens({ text, tokenize }: { readonly text: string; readonly tokenize: (line: string) => readonly Token[] }): ReactElement {
  return (
    <>
      {tokenize(text).map((token, k) => (token.kind === null ? token.text : <span key={k} className={s[token.kind]}>{token.text}</span>))}
    </>
  );
}

export function LessonCode({ fileName, code, litLine, watchTag = null, blanks, tokenize = tokenizeLine, hangBy = 0 }: LessonCodeProps): ReactElement {
  const rows = splitBlanks(code);
  const area = useRef<HTMLDivElement>(null);
  const typing = blanks !== null && !blanks.locked;
  // A Fill step opens with the cursor in its first blank (founder answer line 180), a file that opens later in its first empty one.
  useEffect(() => {
    if (!typing) return;
    const fields = [...(area.current?.querySelectorAll<HTMLInputElement>("input") ?? [])];
    (fields.find((field) => field.value.trim() === "") ?? fields[0])?.focus();
  }, [code, typing]);
  const onBlankKey = (event: KeyboardEvent<HTMLInputElement>, at: number): void => {
    if (blanks === null || blanks.locked || event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const next = nextEmptyBlank(blanks.values, at);
    if (next === null) {
      if ((blanks.values[at] ?? "").trim() !== "") blanks.onEnter();
      return;
    }
    const field = area.current?.querySelectorAll<HTMLInputElement>("input")[next - (blanks.base ?? 0)];
    if (field !== undefined) field.focus();
    else blanks.onElsewhere?.(next);
  };
  return (
    <div ref={area} className={cx(CODE_AREA_CLASS, s["lesson-code"])} data-kit="code-wrap" role="region" aria-label={fileName} tabIndex={blanks === null ? 0 : undefined}>
      <ol className={s.code} role="list" aria-label={`${KIT_COPY.codeLines}, ${rows.length} lines`}>
        {rows.map((pieces, index) => (
          <li key={index} className={cx(s.ln, litLine === index + 1 && s["ln-lit"])} data-line={index + 1} data-lit={litLine === index + 1 ? "true" : undefined}>
            <span className={s.no} aria-hidden="true">{index + 1}</span>
            <code className={s.tx} style={{ ...hang(code.split("\n")[index] ?? ""), "--ind": indentOf(code.split("\n")[index] ?? "") + hangBy } as CSSProperties}>
              {pieces.map((piece, k) => {
                if (piece.kind === "text") {
                  // A word joiner keeps the first character after a blank (the ";") on the blank's row.
                  const afterBlank = k > 0 && pieces[k - 1]?.kind !== "text" && /^\S/.test(piece.text);
                  return (
                    <Fragment key={k}>
                      {afterBlank ? "\u2060" : null}
                      <Tokens text={piece.text} tokenize={tokenize} />
                    </Fragment>
                  );
                }
                if (blanks === null) return <span key={k}>________</span>;
                const at = piece.index + (blanks.base ?? 0);
                const def = blanks.defs[at];
                if (def === undefined) throw new Error(`the file has more blanks than the step lists (${at + 1})`);
                const longest = Math.max(8, ...def.accepted.map((form) => form.length));
                const state = blanks.states[at] ?? "open";
                return (
                  <input
                    key={k}
                    type="text"
                    data-attention={blanks.attention && (blanks.values[at] ?? "").trim() === "" ? "true" : undefined}
                    className={cx(s.blank, state === "ok" && s["blank-ok"], state === "bad" && s["blank-bad"], blanks.fixed !== undefined && blanks.fixed.includes(at + 1) && s["blank-fixed"])}
                    style={{ width: blankWidth(longest) }}
                    aria-label={blankName(at + 1, blanks.defs.length)}
                    aria-invalid={state === "bad" ? true : undefined}
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    readOnly={blanks.locked}
                    value={blanks.values[at] ?? ""}
                    onChange={(event) => blanks.onChange(at, event.target.value)}
                    onKeyDown={(event) => onBlankKey(event, at)}
                  />
                );
              })}
            </code>
            {watchTag !== null && litLine === index + 1 && <span className={s["watch-tag"]} data-kit-part="watchTag">{watchTag}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
