"use client";

/**
 * Monaco in the clipboard (brief-ui-w5-kitprep item 2). The page opens with the code as coloured text, the
 * static view passed in as `fallback`. The first pointerenter or focusin on the editor's host asks for
 * Monaco (monacoLoad.ts); the kit's wrapper around the whole clipboard asks the same way. Once it has
 * loaded, the editor is laid out over the static view at the same size, unseen, then swapped in: same type,
 * same 22 px lines, the code at the same 32 px, so the swap moves nothing. Focus on the static view, or a
 * click on it while Monaco was on its way, carries over into the editor. Diagnostics become markers.
 *
 * The host is the clipboard's code area (className, a region named for the file): a tab stop until the
 * editor is ready, when the editor's own input takes over. The run note's line (markedLine) gets the static
 * view's mark: a 4 px red bar in the margin and a bold red number (kitEditor.module.css).
 */
import type { IDisposable, editor } from "monaco-editor";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from "react";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { useLatestCallback } from "@/lib/ui/useLatestCallback";
import type { Diagnostic } from "@/lib/ui/runTypes";
import { EDITOR_COPY } from "./copy";
import marks from "./kitEditor.module.css";
import { KIT_JAVA_LANGUAGE_ID } from "./kitJava";
import { registerKitMonaco } from "./kitMonaco";
import { KIT_CODE_METRICS, KIT_MODEL_OPTIONS, kitEditorOptions } from "./kitOptions";
import { MARKER_OWNER, diagnosticsToMarkers } from "./markers";
import { requestMonaco, useMonacoLoad, type Monaco } from "./monacoLoad";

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

interface Point {
  readonly x: number;
  readonly y: number;
}

const HOST_STYLE: CSSProperties = { position: "relative" };

interface LineMarks {
  readonly editor: editor.IStandaloneCodeEditor;
  readonly collection: editor.IEditorDecorationsCollection;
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

function createLiveEditor(
  monaco: Monaco,
  element: HTMLElement,
  code: string,
  options: editor.IStandaloneEditorConstructionOptions,
  listeners: EditorListeners,
): LiveEditor {
  registerKitMonaco(monaco);
  const model = monaco.editor.createModel(code, KIT_JAVA_LANGUAGE_ID);
  model.updateOptions(KIT_MODEL_OPTIONS);
  const created = monaco.editor.create(element, { ...options, model });
  const subscriptions: readonly IDisposable[] = [
    model.onDidChangeContent(() => listeners.onContent()),
    created.onDidContentSizeChange((event) => listeners.onHeight(event.contentHeight)),
  ];
  const dispose = (): void => {
    subscriptions.forEach((subscription) => subscription.dispose());
    created.dispose();
    model.dispose();
  };
  return { monaco, editor: created, model, dispose };
}

/** Puts the caret where the player clicked before the swap, and the focus in the editor if it was on the static view. */
function handOver(target: editor.IStandaloneCodeEditor, point: Point | null, focusWasInside: boolean): void {
  const position = point === null ? null : (target.getTargetAtClientPoint(point.x, point.y)?.position ?? null);
  if (position !== null) target.setPosition(position);
  if (point !== null || focusWasInside) target.focus();
}

interface LiveEditorArgs {
  readonly props: KitEditorProps;
  readonly reduced: boolean;
  readonly monaco: Monaco | null;
  readonly host: RefObject<HTMLDivElement | null>;
  readonly mount: RefObject<HTMLDivElement | null>;
}

interface LiveEditorState {
  readonly live: RefObject<LiveEditor | null>;
  /** Turns true once, when the editor is made; never back. */
  readonly ready: boolean;
  readonly height: number | null;
  /** Whether the focus was on the static view when the editor was made. */
  readonly focusWasInside: RefObject<boolean>;
}

function useLiveEditor({ props, reduced, monaco, host, mount }: LiveEditorArgs): LiveEditorState {
  const live = useRef<LiveEditor | null>(null);
  const focusWasInside = useRef(false);
  const [ready, setReady] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const [failure, setFailure] = useState<Error | null>(null);
  const fontFamily = useLatestCallback((): string => props.fontFamily);
  const onContent = useLatestCallback((): void => {
    const value = live.current?.model.getValue();
    if (value !== undefined && value !== props.code) props.onChange(value);
  });
  const create = useLatestCallback((loaded: Monaco, element: HTMLElement): LiveEditor => {
    const options = kitEditorOptions({ fontFamily: props.fontFamily, ariaLabel: props.label, readOnly: props.readOnly ?? false, reduced });
    return createLiveEditor(loaded, element, props.code, options, { onContent: () => onContent(), onHeight: setHeight });
  });

  useEffect(() => {
    if (monaco === null) return;
    let cancelled = false;
    fontsReady(fontFamily())
      .then(() => {
        if (cancelled) return;
        if (mount.current === null) throw new Error("the code editor's mount element is missing");
        const created = create(monaco, mount.current);
        live.current = created;
        focusWasInside.current = host.current?.contains(document.activeElement) ?? false;
        setHeight(created.editor.getContentHeight());
        setReady(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) setFailure(error instanceof Error ? error : new Error(String(error)));
      });
    return () => {
      cancelled = true;
      live.current?.dispose();
      live.current = null;
    };
  }, [monaco, host, mount, fontFamily, create]);

  if (failure !== null) throw failure;
  return { live, ready, height, focusWasInside };
}

/**
 * Carries a click on the static view, made while Monaco was on its way, and the focus over into the editor
 * once, when it is ready. Returns the click recorder for the host's pointerdown.
 */
function useHandOver(live: RefObject<LiveEditor | null>, ready: boolean, focusWasInside: RefObject<boolean>): (point: Point) => void {
  const pendingPoint = useRef<Point | null>(null);
  useLayoutEffect(() => {
    if (ready && live.current !== null) handOver(live.current.editor, pendingPoint.current, focusWasInside.current);
  }, [live, ready, focusWasInside]);
  return useCallback((point: Point): void => {
    pendingPoint.current = point;
  }, []);
}

/** Keeps the live editor in step with the screen: the code, the run's markers and the options. */
function useEditorSync(live: RefObject<LiveEditor | null>, ready: boolean, props: KitEditorProps, reduced: boolean): void {
  const { code, diagnostics, fileName, fontFamily, label, readOnly = false } = props;
  useEffect(() => {
    const current = live.current;
    if (!ready || current === null || current.model.getValue() === code) return;
    current.model.pushEditOperations([], [{ range: current.model.getFullModelRange(), text: code }], () => null);
  }, [live, ready, code]);
  useEffect(() => {
    const current = live.current;
    if (!ready || current === null) return;
    const markers = diagnosticsToMarkers(diagnostics, fileName, current.monaco.MarkerSeverity.Error);
    current.monaco.editor.setModelMarkers(current.model, MARKER_OWNER, markers);
  }, [live, ready, diagnostics, fileName]);
  useEffect(() => {
    if (!ready || live.current === null) return;
    live.current.editor.updateOptions(kitEditorOptions({ fontFamily, ariaLabel: label, readOnly, reduced }));
  }, [live, ready, fontFamily, label, readOnly, reduced]);
}

/** The run note's line, marked in the editor as on the static view; a line the code no longer has is not marked. */
function useMarkedLine(live: RefObject<LiveEditor | null>, ready: boolean, markedLine: number | null, code: string): void {
  const lineMarks = useRef<LineMarks | null>(null);
  useEffect(() => {
    const current = live.current;
    if (!ready || current === null) return;
    if (lineMarks.current === null || lineMarks.current.editor !== current.editor) {
      lineMarks.current = { editor: current.editor, collection: current.editor.createDecorationsCollection() };
    }
    const inCode = markedLine !== null && Number.isInteger(markedLine) && markedLine >= 1 && markedLine <= current.model.getLineCount();
    lineMarks.current.collection.set(inCode ? [markedLineDecoration(markedLine)] : []);
  }, [live, ready, markedLine, code]);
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

export function KitEditor(props: KitEditorProps): ReactElement {
  const load = useMonacoLoad();
  const reduced = useMotionPolicy() === "reduce";
  const host = useRef<HTMLDivElement>(null);
  const mount = useRef<HTMLDivElement>(null);
  const monaco = load.status === "ready" ? load.monaco : null;
  const { live, ready, height, focusWasInside } = useLiveEditor({ props, reduced, monaco, host, mount });
  const rememberClick = useHandOver(live, ready, focusWasInside);
  useEditorSync(live, ready, props, reduced);
  useMarkedLine(live, ready, props.markedLine ?? null, props.code);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    requestMonaco();
    if (!ready) rememberClick({ x: event.clientX, y: event.clientY });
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
      tabIndex={ready ? -1 : 0}
      style={HOST_STYLE}
      onPointerEnter={requestMonaco}
      onFocus={requestMonaco}
      onPointerDown={onPointerDown}
    >
      {ready ? null : props.fallback}
      {load.status === "failed" ? <LoadFailed /> : null}
      <div ref={mount} style={mountStyle} />
    </div>
  );
}
