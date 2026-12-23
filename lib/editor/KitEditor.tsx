"use client";

/**
 * Monaco in the clipboard (brief-ui-w5-kitprep item 2). The page opens with the code as coloured text, the
 * static view passed in as `fallback`. The first pointerenter, pointerdown or focusin on the editor's host asks
 * for Monaco (monacoLoad.ts); the kit's wrapper around the whole clipboard asks the same way. Never on idle.
 *
 * Until Monaco is ready, a plain textarea lies exactly over the coloured code (same type, same 22 px lines,
 * the code at the same 32 px, the same wrapping), its own text unseen: the first click puts the caret where
 * the player clicked and every key goes into the code at once (the screen's Mod+Enter runs it, as the code is
 * the session's). Once Monaco has loaded, one task takes the textarea's text and selection into the editor,
 * swaps the editor in (laid out over the static view at the same size, so nothing moves) and gives it the
 * focus if the textarea had it. Diagnostics become markers.
 *
 * The host is the clipboard's code area (className, a region named for the file); the textarea, then the
 * editor's own input, is its tab stop. The run note's line (markedLine) gets the static view's mark: a 4 px
 * red bar in the margin and a bold red number (kitEditor.module.css).
 */
import { followCaret, showMarkedLine } from "./followCaret";
import { insertInField, inView, registerSignsEditor } from "@/lib/ui/signsTarget";
import type { IDisposable, ISelection, editor } from "monaco-editor";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { useLatestCallback } from "@/lib/ui/useLatestCallback";
import type { Diagnostic } from "@/lib/ui/runTypes";
import { EDITOR_COPY } from "./copy";
import marks from "./kitEditor.module.css";
import "./suggestList.css";
import { KIT_JAVA_LANGUAGE_ID } from "./kitJava";
import { KIT_SQL_LANGUAGE_ID } from "./kitSql";
import { registerKitMonaco } from "./kitMonaco";
import { KIT_CODE_METRICS, KIT_MODEL_OPTIONS, KIT_TAB_SIZE, kitEditorOptions, readCodeMetrics } from "./kitOptions";
import { MARKER_OWNER, diagnosticsToMarkers } from "./markers";
import { requestMonaco, useMonacoLoad, type Monaco } from "./monacoLoad";
import type { SuggestSource } from "./suggest";

const NO_FIX_MARKS: readonly FixMark[] = [];
const LIST_LAYER_ID = "code-list-layer";
const GAME_FONT = "--font-fredoka";

/** A repaired word's place in the editor. */
export interface FixMark {
  readonly line: number;
  readonly col: number;
  readonly endCol: number;
}

export interface KitEditorProps {
  readonly code: string;
  /** The file in the clipboard; only its diagnostics become markers. */
  readonly fileName: string;
  readonly onChange: (code: string) => void;
  readonly diagnostics: readonly Diagnostic[];
  /** The editor's accessible name. */
  readonly label: string;
  /** next/font's hashed JetBrains Mono family (lib/ui/fonts.ts codeFontFamily). */
  readonly fontFamily: string;
  readonly readOnly?: boolean;
  /** The static coloured code, shown until the editor is ready. */
  readonly fallback: ReactNode;
  /** The code area's class (CodeClipboard CODE_AREA_CLASS): the editor's host is the clipboard's code area. */
  readonly className?: string;
  /** The 1-based line the run note points at: a red bar in the margin and a bold red number; null for none. */
  readonly markedLine?: number | null;
  /**
   * Words autocorrect just repaired in this file (1-based line and columns, in the text shown): the word gets a #FFD27A mark and its
   * line a yellow bar and a bold number. The screen passes them only while the text is still the repaired text, so the first key press
   * takes them off. The note says the same in words: the mark is never the only sign.
   */
  readonly fixMarks?: readonly FixMark[];
  /**
   * Which document the code is (the screen passes the open challenge's id). When it changes, the editor takes
   * the new code with a fresh history, so Undo never brings the last document's text back into this one; a
   * change of code alone is an edit Undo can take back.
   */
  readonly documentKey?: string;
  /** The cursor starts at the end of the text when a document opens (database tasks: the notes stand first, the cursor on the line under them). */
  readonly caretAtEnd?: boolean;
  /** The colours of the code: Java (the default) or SQL (the database tasks). */
  readonly language?: "java" | "sql";
  /**
   * Switches the suggestion list on: the names the player may be offered here (lib/editor/useSuggestSource.ts), or null while they are read
   * (the list stays quiet until then). Omitted: no list, as before.
   */
  readonly suggest?: SuggestSource | null;
}

interface LiveEditor {
  readonly monaco: Monaco;
  readonly editor: editor.IStandaloneCodeEditor;
  readonly model: editor.ITextModel;
  readonly dispose: () => void;
}

interface EditorListeners {
  readonly onContent: () => void;
  readonly onHeight: (height: number) => void;
}

/** What the player typed into the textarea before Monaco was ready, and where the caret was. */
interface Typed {
  readonly text: string;
  readonly start: number;
  readonly end: number;
  readonly backward: boolean;
  readonly focused: boolean;
}

const HOST_STYLE: CSSProperties = { position: "relative" };

interface LineMarks {
  readonly editor: editor.IStandaloneCodeEditor;
  readonly collection: editor.IEditorDecorationsCollection;
}

function fixDecorations(mark: FixMark): editor.IModelDeltaDecoration[] {
  return [
    {
      range: { startLineNumber: mark.line, startColumn: 1, endLineNumber: mark.line, endColumn: 1 },
      options: { isWholeLine: true, lineNumberClassName: marks.fixedNumber, marginClassName: marks.fixedMargin },
    },
    {
      range: { startLineNumber: mark.line, startColumn: mark.col, endLineNumber: mark.line, endColumn: mark.endCol },
      options: { inlineClassName: marks.fixedWord },
    },
  ];
}

function markedLineDecoration(line: number): editor.IModelDeltaDecoration {
  return {
    range: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: 1 },
    options: {
      isWholeLine: true,
      lineNumberClassName: marks.markedNumber,
      marginClassName: marks.markedMargin,
    },
  };
}
/** Laid out over the static view at its size, unseen, until the editor is ready. */
const WAITING_MOUNT_STYLE: CSSProperties = { position: "absolute", inset: 0, visibility: "hidden" };

/** Monaco measures the font when it is made, so it waits for JetBrains Mono (already loaded for the static view). */
function fontsReady(fontFamily: string): Promise<unknown> {
  const fonts: FontFaceSet | undefined = document.fonts;
  return fonts === undefined ? Promise.resolve() : fonts.load(`${KIT_CODE_METRICS.fontSizePx}px ${fontFamily}`);
}

/**
 * Where Monaco hangs its list: on the page itself. Inside the clipboard it would stand in the wrong place, because the clipboard moves
 * (a transform), and that moves everything fixed inside it. 1 layer for all editors, over the kit and under the dialogs.
 */
function listLayer(code: HTMLElement): HTMLElement {
  const known = document.getElementById(LIST_LAYER_ID);
  if (known !== null) return known;
  const layer = document.createElement("div");
  layer.id = LIST_LAYER_ID;
  layer.className = "monaco-editor"; // the class Monaco's own list rules ask for
  Object.assign(layer.style, { position: "absolute", top: "0", left: "0", width: "0", height: "0", zIndex: "120" });
  // The game's round lettering has its name only inside the kit; the list outside it is told.
  layer.style.setProperty(GAME_FONT, getComputedStyle(code).getPropertyValue(GAME_FONT));
  return document.body.appendChild(layer);
}

/** The suggestion list, loaded once an editor stands; gone with it, also when it had not arrived yet. */
function suggestWhenLoaded(monaco: Monaco, languageId: string, model: editor.ITextModel, getSource: () => SuggestSource | null): IDisposable {
  let attached: IDisposable | null = null;
  let gone = false;
  void import("./kitSuggest").then((list) => {
    if (!gone) attached = list.attachSuggest(monaco, languageId, model, getSource);
  });
  return {
    dispose: () => {
      gone = true;
      attached?.dispose();
    },
  };
}

function createLiveEditor(
  monaco: Monaco,
  element: HTMLElement,
  code: string,
  options: editor.IStandaloneEditorConstructionOptions,
  listeners: EditorListeners,
  language: "java" | "sql",
  getSource: () => SuggestSource | null,
): LiveEditor {
  registerKitMonaco(monaco);
  const model = monaco.editor.createModel(code, language === "sql" ? KIT_SQL_LANGUAGE_ID : KIT_JAVA_LANGUAGE_ID);
  model.updateOptions(KIT_MODEL_OPTIONS);
  const created = monaco.editor.create(element, { ...options, model, overflowWidgetsDomNode: listLayer(element) });
  const subscriptions: readonly IDisposable[] = [
    model.onDidChangeContent(() => listeners.onContent()),
    created.onDidContentSizeChange((event) => listeners.onHeight(event.contentHeight)),
    followCaret(created),
    suggestWhenLoaded(monaco, language === "sql" ? KIT_SQL_LANGUAGE_ID : KIT_JAVA_LANGUAGE_ID, model, getSource),
  ];
  const dispose = (): void => {
    subscriptions.forEach((subscription) => subscription.dispose());
    created.dispose();
    model.dispose();
  };
  return { monaco, editor: created, model, dispose };
}

function typedIn(input: HTMLTextAreaElement | null): Typed | null {
  if (input === null) return null;
  const { value, selectionStart, selectionEnd, selectionDirection } = input;
  return { text: value, start: selectionStart, end: selectionEnd, backward: selectionDirection === "backward", focused: document.activeElement === input };
}

function selectionFor(model: editor.ITextModel, typed: Typed): ISelection {
  const anchor = model.getPositionAt(typed.backward ? typed.end : typed.start);
  const caret = model.getPositionAt(typed.backward ? typed.start : typed.end);
  return { selectionStartLineNumber: anchor.lineNumber, selectionStartColumn: anchor.column, positionLineNumber: caret.lineNumber, positionColumn: caret.column };
}

/** Takes the textarea's text and selection into the editor's model, before the swap. */
function takeTyped(created: LiveEditor, typed: Typed | null): void {
  if (typed === null) return;
  if (created.model.getValue() !== typed.text) created.model.setValue(typed.text);
  created.editor.setSelection(selectionFor(created.model, typed));
}

interface LiveEditorArgs {
  readonly props: KitEditorProps;
  readonly reduced: boolean;
  readonly monaco: Monaco | null;
  readonly host: RefObject<HTMLDivElement | null>;
  readonly mount: RefObject<HTMLDivElement | null>;
  /** The textarea standing in for the editor until it is ready. */
  readonly input: RefObject<HTMLTextAreaElement | null>;
}

interface LiveEditorState {
  readonly live: RefObject<LiveEditor | null>;
  /** Turns true once, when the editor is made; never back. */
  readonly ready: boolean;
  readonly height: number | null;
}

function useLiveEditor({ props, reduced, monaco, host, mount, input }: LiveEditorArgs): LiveEditorState {
  const live = useRef<LiveEditor | null>(null);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const fontFamily = useLatestCallback((): string => props.fontFamily);
  const source = useLatestCallback((): SuggestSource | null => props.suggest ?? null);
  const onContent = useLatestCallback((): void => {
    const value = live.current?.model.getValue();
    if (value !== undefined && value !== props.code) props.onChange(value);
  });
  const create = useLatestCallback((loaded: Monaco, element: HTMLElement): LiveEditor => {
    const options = kitEditorOptions({ fontFamily: props.fontFamily, ariaLabel: props.label, readOnly: props.readOnly ?? false, reduced, metrics: readCodeMetrics(element), suggest: props.suggest !== undefined });
    return createLiveEditor(loaded, element, props.code, options, { onContent: () => onContent(), onHeight: setHeight }, props.language ?? "java", () => source());
  });

  useEffect(() => {
    if (monaco === null) return;
    let cancelled = false;
    fontsReady(fontFamily())
      .then(() => {
        if (cancelled) return;
        if (mount.current === null) throw new Error("the code editor's mount element is missing");
        // One task, so no key lands between: the typed text and selection, the swap, then the focus.
        const created = create(monaco, mount.current);
        const typed = typedIn(input.current);
        const focusWasInside = typed?.focused === true || (host.current?.contains(document.activeElement) ?? false);
        takeTyped(created, typed);
        live.current = created;
        // The row of code signs types into this editor the way a key does (lib/ui/signsTarget.ts).
        registerSignsEditor({
          insert: (text) => created.editor.trigger("keyboard", "type", { text }),
          focus: () => created.editor.focus(),
          writable: () => !created.editor.getOption(created.monaco.editor.EditorOption.readOnly) && inView(created.editor.getContainerDomNode()),
        });
        flushSync(() => {
          setHeight(created.editor.getContentHeight());
          setReady(true);
        });
        if (focusWasInside) created.editor.focus();
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailure(error instanceof Error ? error : new Error(String(error)));
      });
    return () => {
      cancelled = true;
      registerSignsEditor(null);
      live.current?.dispose();
      live.current = null;
    };
  }, [monaco, host, mount, input, fontFamily, create]);

  if (failure !== null) throw failure;
  return { live, ready, height };
}

/**
 * The code's size as the page resolves it now, as one string that changes only when a number does: the letters change
 * size when the window crosses 1280 px (kit.module.css), so a resize asks the page again and the editor follows.
 */
function useCodeSizeKey(host: RefObject<HTMLElement | null>): string {
  const [key, setKey] = useState("");
  useLayoutEffect(() => {
    const node = host.current;
    if (node === null) return undefined;
    const read = (): void => {
      const metrics = readCodeMetrics(node);
      setKey(`${metrics.fontSizePx}/${metrics.lineHeightPx}/${metrics.codeLeftPx}`);
    };
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, [host]);
  return key;
}

/** Keeps the live editor in step with the screen: the code, the run's markers and the options. */
function useEditorSync(live: RefObject<LiveEditor | null>, host: RefObject<HTMLElement | null>, ready: boolean, props: KitEditorProps, reduced: boolean): void {
  const { code, diagnostics, fileName, fontFamily, label, readOnly = false, documentKey } = props;
  const suggest = props.suggest !== undefined;
  const sizeKey = useCodeSizeKey(host);
  /** The document the live model holds; an editor made later starts on the document of its day, with no history. */
  const shownDocument = useRef(documentKey);
  useEffect(() => {
    const current = live.current;
    const otherDocument = shownDocument.current !== documentKey;
    shownDocument.current = documentKey;
    if (!ready || current === null) return;
    if (otherDocument) current.model.setValue(code);
    else if (current.model.getValue() !== code) current.model.pushEditOperations([], [{ range: current.model.getFullModelRange(), text: code }], () => null);
  }, [live, ready, code, documentKey]);
  useEffect(() => {
    const current = live.current;
    if (!ready || current === null) return;
    const markers = diagnosticsToMarkers(diagnostics, fileName, current.monaco.MarkerSeverity.Error);
    current.monaco.editor.setModelMarkers(current.model, MARKER_OWNER, markers);
  }, [live, ready, diagnostics, fileName]);
  useEffect(() => {
    if (!ready || live.current === null) return;
    live.current.editor.updateOptions(kitEditorOptions({ fontFamily, ariaLabel: label, readOnly, reduced, metrics: host.current === null ? undefined : readCodeMetrics(host.current), suggest }));
  }, [live, host, ready, fontFamily, label, readOnly, reduced, sizeKey, suggest]);
}

/** The run note's line, marked in the editor as on the static view; a line the code no longer has is not marked. */
function useMarkedLine(live: RefObject<LiveEditor | null>, ready: boolean, markedLine: number | null, code: string, fixMarks: readonly FixMark[]): void {
  const lineMarks = useRef<LineMarks | null>(null);
  useEffect(() => {
    const current = live.current;
    if (!ready || current === null) return;
    if (lineMarks.current === null || lineMarks.current.editor !== current.editor) {
      lineMarks.current = { editor: current.editor, collection: current.editor.createDecorationsCollection() };
    }
    const inCode = markedLine !== null && Number.isInteger(markedLine) && markedLine >= 1 && markedLine <= current.model.getLineCount();
    const fixed = fixMarks.filter((mark) => Number.isInteger(mark.line) && mark.line >= 1 && mark.line <= current.model.getLineCount()).flatMap(fixDecorations);
    lineMarks.current.collection.set([...(inCode ? [markedLineDecoration(markedLine)] : []), ...fixed]);
  }, [live, ready, markedLine, code, fixMarks]);
}

function LoadFailed(): ReactElement {
  return (
    <div>
      <p role="alert">{EDITOR_COPY.loadFailed}</p>
      <button type="button" onClick={requestMonaco}>
        {EDITOR_COPY.retry}
      </button>
    </div>
  );
}

interface TypeAheadProps {
  readonly props: KitEditorProps;
  readonly input: RefObject<HTMLTextAreaElement | null>;
}

/**
 * Mod+A as the full editor reads it: Cmd+A on Apple platforms (their Ctrl+A keeps its own meaning), Ctrl+A
 * elsewhere. A textarea's own Cmd+A on macOS is an editing command the OS sends with the key, which key events
 * sent by automation or a browser pane do not carry, so the stand-in selects for itself.
 */
function isSelectAll(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  const apple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);
  const mod = apple ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
  return mod && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "a";
}

function isPlainTab(event: KeyboardEvent<HTMLTextAreaElement>): boolean {
  return event.key === "Tab" && !event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey;
}

/** Spaces to the next indent stop in place of the selection. Like the 2 below it goes in as typing (insertInField), so undo takes it back. */
function indentAtCaret(input: HTMLTextAreaElement): void {
  const { selectionStart, value } = input;
  const column = selectionStart - (value.lastIndexOf("\n", selectionStart - 1) + 1);
  insertInField(input, " ".repeat(KIT_TAB_SIZE - (column % KIT_TAB_SIZE)));
}

/** The text of the caret's line in front of the caret. */
function lineBeforeCaret(input: HTMLTextAreaElement): string {
  return input.value.slice(input.value.lastIndexOf("\n", input.selectionStart - 1) + 1, input.selectionStart);
}

/** Enter: the new line starts where this one starts, and 1 step further in after a {. */
function newLineAtCaret(input: HTMLTextAreaElement): void {
  const line = lineBeforeCaret(input);
  const indent = line.slice(0, line.length - line.trimStart().length) + (line.trimEnd().endsWith("{") ? " ".repeat(KIT_TAB_SIZE) : "");
  insertInField(input, `\n${indent}`);
}

/** A } typed first on its line stands 1 step back, under the line that opened the block. */
function closeAtCaret(input: HTMLTextAreaElement): void {
  input.setSelectionRange(input.selectionStart - KIT_TAB_SIZE, input.selectionEnd);
  insertInField(input, "}");
}

/** The stand-in's keys that must behave as in the full editor: Mod+A selects all, Tab indents and stays in the code, Enter keeps the indent, } closes it. */
export function onTypeAheadKey(event: KeyboardEvent<HTMLTextAreaElement>): void {
  const input = event.currentTarget;
  const plain = !event.altKey && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing && !input.readOnly;
  let act: ((field: HTMLTextAreaElement) => void) | null = null;
  if (isSelectAll(event)) act = (field) => field.select();
  else if (isPlainTab(event) && !input.readOnly) act = indentAtCaret;
  else if (plain && event.key === "Enter" && !event.shiftKey) act = newLineAtCaret;
  // Only on a line under another one: the player's first line keeps the indent it was given.
  else if (plain && event.key === "}" && /^ {4,}$/.test(lineBeforeCaret(input)) && input.value.lastIndexOf("\n", input.selectionStart - 1) >= 0) act = closeAtCaret;
  if (act === null) return;
  event.preventDefault();
  act(input);
}

/**
 * The coloured static code with a plain textarea laid exactly over it, its own text unseen: the caret, the
 * selection and every key are the textarea's until Monaco takes over.
 */
function TypeAhead({ props, input }: TypeAheadProps): ReactElement {
  const { code, label, onChange, readOnly = false, fallback } = props;
  return (
    <div className={marks.typeStack}>
      <div aria-hidden="true">{fallback}</div>
      <textarea
        ref={input}
        className={marks.typeInput}
        value={code}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)}
        onKeyDown={onTypeAheadKey}
        aria-label={label}
        readOnly={readOnly}
        rows={1}
        wrap="soft"
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="off"
        autoComplete="off"
      />
    </div>
  );
}

export function KitEditor(props: KitEditorProps): ReactElement {
  const load = useMonacoLoad();
  const reduced = useMotionPolicy() === "reduce";
  const host = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const monaco = load.status === "ready" ? load.monaco : null;
  const { live, ready, height } = useLiveEditor({ props, reduced, monaco, host, mount, input });
  useEditorSync(live, host, ready, props, reduced);
  useMarkedLine(live, ready, props.markedLine ?? null, props.code, props.fixMarks ?? NO_FIX_MARKS);
  const markedLine = props.markedLine ?? null;
  useEffect(() => {
    if (host.current === null || markedLine === null) return;
    return showMarkedLine(host.current, ready ? (live.current?.editor ?? null) : null, markedLine);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each reason: an editor that wakes later does not move the paper again
  }, [markedLine]);
  // The textarea never scrolls by itself: the code area grows with the code, so its text stays on the coloured text.
  useLayoutEffect(() => {
    const element = input.current;
    if (element !== null) element.scrollTop = 0;
  }, [props.code]);
  const caretAtEnd = props.caretAtEnd === true;
  useLayoutEffect(() => {
    const element = input.current;
    if (caretAtEnd && element !== null) element.setSelectionRange(element.value.length, element.value.length);
  }, [props.documentKey, caretAtEnd]);

  // A focus on the area itself (a click on its padding) goes on to the textarea, which takes the typing.
  const onFocus = (event: FocusEvent<HTMLDivElement>): void => {
    requestMonaco();
    if (!ready && event.target === event.currentTarget) input.current?.focus();
  };
  const mountStyle: CSSProperties = ready ? { height: height ?? undefined } : WAITING_MOUNT_STYLE;

  // data-kit-editor is lib/ui/kit/keys.ts EDITOR_HOST_ATTRIBUTE: the screen keys treat keys typed here as typing.
  return (
    <div
      ref={host}
      className={props.className}
      data-kit-editor=""
      data-kit="code-wrap"
      role="region"
      aria-label={props.fileName}
      tabIndex={-1}
      style={HOST_STYLE}
      onPointerEnter={requestMonaco}
      onPointerDown={requestMonaco}
      onFocus={onFocus}
    >
      {ready ? null : <TypeAhead props={props} input={input} />}
      {load.status === "failed" ? <LoadFailed /> : null}
      <div ref={mount} style={mountStyle} />
    </div>
  );
}
