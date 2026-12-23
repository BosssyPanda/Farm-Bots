"use client";
/**
 * The code on the clipboard for a server-run lesson step (Tweak, Fix, Write). The player can change only their own part;
 * the rest of the program is drawn as read-only rows, so no beginner can break it (the engine refuses a changed locked part
 * anyway, and lib/ui/lessonSteps.ts programWith keeps it byte for byte):
 * - Tweak: the one token is a text input inside its code line, already holding the current token.
 * - Write: the note that says what to write is a locked line; under it the player's own lines, empty at first (lib/ui/lessonSteps.ts
 *   withOwnLine), are one yellow block of the kit's coloured code with a plain textarea laid exactly over it
 *   (the type-ahead pattern of lib/editor/KitEditor.tsx: same font, same 22 px lines, Tab indents), growing with the lines
 *   typed; the locked lines above and below are greyed and the numbers run on.
 * - Fix: the whole file is theirs, in the same KitEditor as a challenge.
 * The text is the player's part only: the token, the block's lines, or the file.
 */
import { fixesStanding, useFixStore } from "@/lib/ui/kit/fixState";
import { lazy, Suspense, useEffect, useRef, type ChangeEvent, type ReactElement, type ReactNode } from "react";
import { CODE_AREA_CLASS, CodeLines, MarkedTokens } from "@/components/screens/kit/CodeClipboard";
import { KIT_COPY } from "@/components/screens/kit/copy";
import { blankWidth, hang, tokenizeLine } from "@/components/screens/kit/highlight";
import styles from "@/components/screens/kit/kit.module.css";
import { KIT_ISLAND_COPY } from "@/components/screens/kitIsland/copy";
import { KitEditor, onTypeAheadKey } from "@/lib/editor/KitEditor";
import type { SuggestSource } from "@/lib/editor/suggest";
import { useSuggestSource } from "@/lib/editor/useSuggestSource";
import marks from "@/lib/editor/kitEditor.module.css";
import { cx } from "@/lib/ui/cx";
import { codeFontFamily } from "@/lib/ui/fonts";
import type { LessonStep, ServerPart } from "@/lib/ui/lessonSteps";
import type { Diagnostic } from "@/lib/ui/runTypes";

const s = styles;

/** The words beside the caret in the player's own lines; after the page, like the big editor's list. */
const WordList = lazy(() => import("@/lib/editor/WordList").then((module) => ({ default: module.WordList })));

export interface LessonEditProps {
  /** A server-run step: its `server` part is set. */
  readonly step: LessonStep;
  /** The player's part: the token, the block's lines, or the whole file. */
  readonly text: string;
  readonly onText: (text: string) => void;
  /** No typing: a run is out, or the step is solved. */
  readonly locked: boolean;
  /** The 1-based line of the whole program a compile error marks; null for none. */
  readonly markedLine: number | null;
  /** A compile error's marks, for the Fix editor. */
  readonly diagnostics: readonly Diagnostic[];
  /** The part is the thing to click or type in, until the first run. */
  readonly attention: boolean;
  /** Enter in a Tweak's one word: the plank's Run, as Enter in the last blank of a Fill (owner pick, 2026-12-24). */
  readonly onEnter: () => void;
}

function requiredServer(step: LessonStep): ServerPart {
  if (step.server === null) throw new RangeError(`step "${step.id}" is not run by the server`);
  return step.server;
}

function Tokens({ text }: { readonly text: string }): ReactElement {
  return <>{tokenizeLine(text).map((token, k) => (token.kind === null ? token.text : <span key={k} className={s[token.kind]}>{token.text}</span>))}</>;
}

interface RowProps {
  readonly no: number;
  /** The row's text, for its hanging indent; omitted where a textarea laid over the rows cannot hang (the Write block). */
  readonly hangs?: string;
  readonly locked?: boolean;
  readonly marked: boolean;
  /** Autocorrect repaired a word on this row: a yellow bar and a bold number. */
  readonly fixed?: boolean;
  readonly children: ReactNode;
}

function Row({ no, hangs, locked = false, marked, fixed = false, children }: RowProps): ReactElement {
  return (
    <li className={cx(s.ln, locked && s["ln-locked"], marked && s["ln-marked"], fixed && s["ln-fixed"])} data-line={no} data-locked={locked ? "true" : undefined} data-marked={marked ? "true" : undefined}>
      <span className={s.no} aria-hidden="true">{no}</span>
      {marked && <span className="sr-only">{KIT_COPY.markedLine}</span>}
      <code className={s.tx} style={hangs === undefined ? undefined : hang(hangs)}>{children}</code>
    </li>
  );
}

function editLabel(step: LessonStep): string {
  return `${step.fileName} ${KIT_ISLAND_COPY.editorLabel}`;
}

/** The repairs that still stand on this step's file (while the text is the repaired text). */
function useStandingFixes(step: LessonStep, text: string): readonly { readonly line: number; readonly col: number; readonly endCol: number }[] {
  const shown = useFixStore((state) => state.shown);
  return fixesStanding(shown, step.id, step.fileName, text);
}

function TweakCode({ step, text, onText, locked, markedLine, attention, onEnter }: LessonEditProps): ReactElement {
  const { region } = requiredServer(step);
  const standing = useStandingFixes(step, text);
  if (region.kind !== "token") throw new RangeError(`step "${step.id}" is not a token step`);
  const repaired = standing.some((fix) => fix.line === region.line);
  const input = useRef<HTMLInputElement>(null);
  const rows = step.code.split("\n");
  // The step opens with the cursor in the token and its old word selected, so typing replaces it.
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, [step.id]);
  const width = Math.max(region.length, text.length, 3);
  return (
    <ol className={s.code} role="list" aria-label={KIT_COPY.codeLines}>
      {rows.map((row, index) => {
        const no = index + 1;
        if (no !== region.line) {
          return (
            <Row key={no} no={no} hangs={row} marked={markedLine === no}>
              <Tokens text={row} />
            </Row>
          );
        }
        return (
          <Row key={no} no={no} hangs={row} marked={markedLine === no}>
            <Tokens text={row.slice(0, region.column)} />
            <input
              ref={input}
              type="text"
              className={cx(s.blank, s["blank-tweak"], repaired && s["blank-fixed"])}
              style={{ width: blankWidth(width) }}
              data-attention={attention ? "true" : undefined}
              aria-label={editLabel(step)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              readOnly={locked}
              value={text}
              onChange={(event) => onText(event.target.value)}
              onClick={(event) => {
                // The old word is there to be replaced: while nobody has changed it a click takes all of it, or the new word would land in its middle.
                const field = event.currentTarget;
                if (!locked && text === row.slice(region.column, region.column + region.length) && field.selectionStart === field.selectionEnd) field.select();
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing || locked || text.trim() === "") return;
                event.preventDefault();
                onEnter();
              }}
            />
            <Tokens text={row.slice(region.column + region.length)} />
          </Row>
        );
      })}
    </ol>
  );
}

function WriteCode({ step, text, onText, locked, markedLine, attention, words }: LessonEditProps & { readonly words: SuggestSource | null }): ReactElement {
  const { region } = requiredServer(step);
  const standing = useStandingFixes(step, text);
  if (region.kind !== "lines") throw new RangeError(`step "${step.id}" is not a lines step`);
  const input = useRef<HTMLTextAreaElement>(null);
  const rows = step.code.split("\n");
  const before = rows.slice(0, region.firstLine - 1);
  const after = rows.slice(region.lastLine);
  const edit = text.split("\n");
  // The caret opens where the typing goes on, nothing selected: after the indent of the empty line, or after what the player wrote before.
  useEffect(() => {
    const field = input.current;
    if (field === null) return;
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  }, [step.id]);
  return (
    <>
      <ol className={s.code} role="list" aria-label={KIT_COPY.codeLines} aria-hidden={before.length === 0 ? true : undefined}>
        {before.map((row, index) => (
          <Row key={index} no={index + 1} hangs={row} locked marked={markedLine === index + 1}>
            <Tokens text={row} />
          </Row>
        ))}
      </ol>
      <div className={s["edit-block"]} data-attention={attention ? "true" : undefined} data-kit-part="editBlock">
        <ol className={s.code} role="list" aria-hidden="true">
          {edit.map((row, index) => {
            const no = region.firstLine + index;
            return (
              <Row key={index} no={no} marked={markedLine === no} fixed={standing.some((fix) => fix.line === no)}>
                <MarkedTokens text={row} ranges={standing.filter((fix) => fix.line === no)} />
              </Row>
            );
          })}
        </ol>
        <textarea
          ref={input}
          className={marks.typeInput}
          value={text}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onText(event.target.value)}
          onKeyDown={onTypeAheadKey}
          aria-label={editLabel(step)}
          readOnly={locked}
          rows={1}
          wrap="soft"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          autoComplete="off"
        />
        <Suspense fallback={null}>
          <WordList fieldRef={input} source={words} before={before.map((row) => `${row}\n`).join("")} after={after.map((row) => `\n${row}`).join("")} />
        </Suspense>
      </div>
      <ol className={s.code} role="list" aria-label={KIT_COPY.codeLines} aria-hidden={after.length === 0 ? true : undefined}>
        {after.map((row, index) => {
          const no = region.firstLine + edit.length + index;
          return (
            <Row key={index} no={no} hangs={row} locked marked={markedLine === no}>
              <Tokens text={row} />
            </Row>
          );
        })}
      </ol>
    </>
  );
}

/** The code of a Tweak, Fix or Write step: only the player's part can be changed. */
export function LessonEdit(props: LessonEditProps): ReactElement {
  const { step, text, onText, locked, markedLine, diagnostics } = props;
  const { region } = requiredServer(step);
  const suggestSource = useSuggestSource({ taskId: step.id, given: step.files.map((file) => file.code) });
  const shownFix = useFixStore((state) => state.shown);
  const fixMarks = fixesStanding(shownFix, step.id, step.fileName, text);
  if (region.kind === "all") {
    return (
      <KitEditor
        code={text}
        fileName={step.fileName}
        onChange={onText}
        diagnostics={diagnostics}
        label={editLabel(step)}
        fontFamily={codeFontFamily}
        readOnly={locked}
        fallback={<CodeLines code={text} marked={markedLine === null ? [] : [markedLine]} hanging={false} fixMarks={fixMarks} />}
        className={CODE_AREA_CLASS}
        // No mark while a run is out: a second mistake on the same line brings the paper back to it.
        markedLine={locked ? null : markedLine}
        fixMarks={fixMarks}
        documentKey={step.id}
        suggest={suggestSource}
      />
    );
  }
  return (
    <div className={cx(CODE_AREA_CLASS, s["lesson-code"])} data-kit="code-wrap" data-kit-editor="" role="region" aria-label={step.fileName}>
      {region.kind === "token" ? <TweakCode {...props} /> : <WriteCode {...props} words={suggestSource} />}
    </div>
  );
}
