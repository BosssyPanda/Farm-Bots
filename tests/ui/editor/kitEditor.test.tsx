import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState, type ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EDITOR_COPY } from "@/lib/editor/copy";
import { KIT_JAVA_LANGUAGE_ID } from "@/lib/editor/kitJava";
import { KIT_THEME_NAME } from "@/lib/editor/kitTheme";
import { isTypingTarget } from "@/lib/ui/kit/keys";
import type { Diagnostic } from "@/lib/ui/runTypes";

/** The loader @monaco-editor/react re-exports; it hands back the fake Monaco below, so nothing downloads. */
const loader = vi.hoisted(() => ({ config: vi.fn(), init: vi.fn() }));
vi.mock("@monaco-editor/react", () => ({ loader }));

const LINE_HEIGHT = 26;

interface FakeModel {
  value: string;
  disposed: boolean;
  readonly listeners: Set<() => void>;
  readonly options: Record<string, unknown>;
  getValue(): string;
  setValue(value: string): void;
  getPositionAt(offset: number): { lineNumber: number; column: number };
  getLineCount(): number;
  getFullModelRange(): { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number };
  pushEditOperations(before: unknown, edits: readonly { readonly text: string }[]): null;
  onDidChangeContent(listener: () => void): { dispose(): void };
  updateOptions(patch: Record<string, unknown>): void;
  dispose(): void;
}

interface FakeEditor {
  readonly options: Record<string, unknown>;
  readonly input: HTMLTextAreaElement;
  disposed: boolean;
  position: { lineNumber: number; column: number } | null;
  selection: Record<string, number> | null;
  decorations: readonly unknown[];
  createDecorationsCollection(): { set(decorations: readonly unknown[]): void; clear(): void };
  onDidContentSizeChange(listener: (event: { contentHeight: number }) => void): { dispose(): void };
  onDidChangeCursorPosition(listener: () => void): { dispose(): void };
  getContentHeight(): number;
  updateOptions(patch: Record<string, unknown>): void;
  focus(): void;
  setPosition(position: { lineNumber: number; column: number }): void;
  setSelection(selection: Record<string, number>): void;
  getTargetAtClientPoint(x: number, y: number): { position: { lineNumber: number; column: number } } | null;
  dispose(): void;
}

function fakeModel(initial: string): FakeModel {
  const model: FakeModel = {
    value: initial,
    disposed: false,
    listeners: new Set(),
    options: {},
    getValue: () => model.value,
    setValue: (value) => {
      model.value = value;
      model.listeners.forEach((listener) => listener());
    },
    /** Monaco's 1-based line and column for a character offset. */
    getPositionAt: (offset) => {
      const before = model.value.slice(0, offset).split("\n");
      return { lineNumber: before.length, column: (before[before.length - 1] ?? "").length + 1 };
    },
    getLineCount: () => model.value.split("\n").length,
    getFullModelRange: () => ({ startLineNumber: 1, startColumn: 1, endLineNumber: 99, endColumn: 1 }),
    pushEditOperations: (_before, edits) => {
      model.value = edits.map((edit) => edit.text).join("");
      model.listeners.forEach((listener) => listener());
      return null;
    },
    onDidChangeContent: (listener) => {
      model.listeners.add(listener);
      return { dispose: () => model.listeners.delete(listener) };
    },
    updateOptions: (patch) => Object.assign(model.options, patch),
    dispose: () => {
      model.disposed = true;
    },
  };
  return model;
}

/** What Monaco does when the player types: the model changes, then it tells its listeners. */
function typeInto(model: FakeModel, value: string): void {
  model.value = value;
  model.listeners.forEach((listener) => listener());
}

function fakeMonaco() {
  const editors: FakeEditor[] = [];
  const models: FakeModel[] = [];
  const createEditor = (element: HTMLElement, options: Record<string, unknown> & { readonly model: FakeModel }): FakeEditor => {
    const model = options.model;
    const input = document.createElement("textarea");
    input.setAttribute("aria-label", String(options.ariaLabel));
    element.append(input);
    const editor: FakeEditor = {
      options: { ...options },
      input,
      disposed: false,
      position: null,
      selection: null,
      decorations: [],
      createDecorationsCollection: () => ({
        set: (decorations) => {
          editor.decorations = decorations;
        },
        clear: () => {
          editor.decorations = [];
        },
      }),
      onDidContentSizeChange: () => ({ dispose: () => undefined }),
      onDidChangeCursorPosition: () => ({ dispose: () => undefined }),
      getContentHeight: () => model.getValue().split("\n").length * LINE_HEIGHT,
      updateOptions: (patch) => Object.assign(editor.options, patch),
      focus: () => input.focus(),
      setPosition: (position) => {
        editor.position = position;
      },
      setSelection: (selection) => {
        editor.selection = selection;
      },
      getTargetAtClientPoint: () => ({ position: { lineNumber: 2, column: 5 } }),
      dispose: () => {
        editor.disposed = true;
        input.remove();
      },
    };
    editors.push(editor);
    return editor;
  };
  const monaco = {
    editor: {
      create: vi.fn(createEditor),
      createModel: vi.fn((value: string) => {
        const model = fakeModel(value);
        models.push(model);
        return model;
      }),
      defineTheme: vi.fn(),
      setModelMarkers: vi.fn(),
    },
    languages: { register: vi.fn(), setLanguageConfiguration: vi.fn(), setTokensProvider: vi.fn(), registerCompletionItemProvider: vi.fn(() => ({ dispose: () => undefined })) },
    MarkerSeverity: { Error: 8 },
  };
  return { monaco, editors, models };
}

type KitEditorModule = typeof import("@/lib/editor/KitEditor");
type SettingsModule = typeof import("@/lib/stores/settings");

let kit: KitEditorModule;
let settings: SettingsModule;
let fake: ReturnType<typeof fakeMonaco>;

beforeEach(async () => {
  vi.resetModules();
  kit = await import("@/lib/editor/KitEditor");
  settings = await import("@/lib/stores/settings");
  fake = fakeMonaco();
  loader.config.mockReset();
  loader.init.mockReset().mockResolvedValue(fake.monaco);
});

const CODE = "drone.harvest();\nwhile (drone.harvest()) {\n}\n";
const FONT = "'__JetBrains_Mono_a1b2c3', '__JetBrains_Mono_Fallback_a1b2c3'";

function Fallback(): ReactElement {
  return (
    <ol aria-label="Strategy.java" tabIndex={0}>
      <li>drone.harvest();</li>
    </ol>
  );
}

function renderEditor(patch: Partial<Parameters<KitEditorModule["KitEditor"]>[0]> = {}) {
  const onChange = vi.fn();
  const props = {
    code: CODE,
    fileName: "Strategy.java",
    onChange,
    diagnostics: [],
    label: "Strategy.java code",
    fontFamily: FONT,
    fallback: <Fallback />,
    ...patch,
  };
  const view = render(<kit.KitEditor {...props} />);
  const rerenderWith = (next: Partial<typeof props>): void => view.rerender(<kit.KitEditor {...props} {...next} />);
  return { ...view, onChange, rerenderWith };
}

/** The coloured static code: on screen, hidden from assistive tech while the textarea over it holds the code. */
function staticCode(): HTMLElement {
  return screen.getByRole("list", { name: "Strategy.java", hidden: true });
}

/** The textarea laid over the static code until Monaco is ready (the editor's own input has the same name). */
function typeAhead(): HTMLTextAreaElement {
  const input = screen.getByRole("textbox", { name: "Strategy.java code" });
  if (!(input instanceof HTMLTextAreaElement) || fake.editors.some((editor) => editor.input === input)) {
    throw new Error("the type-ahead textarea is not on the page");
  }
  return input;
}

/** Waits for the kit editor and answers its input. */
async function editorInput(): Promise<HTMLTextAreaElement> {
  await waitFor(() => expect(fake.editors).toHaveLength(1));
  return fake.editors[0].input;
}

async function reachForTheCode(): Promise<HTMLElement> {
  fireEvent.pointerEnter(staticCode());
  return editorInput();
}

/** The screen's side: the code follows each edit, as the session store does. */
function Stateful(props: Omit<Parameters<KitEditorModule["KitEditor"]>[0], "code" | "onChange"> & { readonly initial: string; readonly onChange: (code: string) => void }): ReactElement {
  const { initial, onChange, ...rest } = props;
  const [code, setCode] = useState(initial);
  return (
    <kit.KitEditor
      {...rest}
      code={code}
      onChange={(next) => {
        setCode(next);
        onChange(next);
      }}
    />
  );
}

describe("KitEditor: Monaco in the clipboard, loaded when the player reaches for the code", () => {
  it("shows the coloured text until then, with a plain textarea over it holding the code, and downloads nothing before", () => {
    renderEditor();
    expect(staticCode()).toBeInTheDocument();
    expect(typeAhead()).toHaveValue(CODE);
    expect(typeAhead()).toHaveAttribute("spellcheck", "false");
    expect(typeAhead()).toHaveAttribute("autocorrect", "off");
    expect(typeAhead()).toHaveAttribute("autocapitalize", "off");
    expect(loader.init).not.toHaveBeenCalled();
  });

  it("keeps the suggestion list on after the screen's own updates, and off where the screen gives no words", async () => {
    const words = { suggest: null };
    const { rerenderWith } = renderEditor(words);
    await reachForTheCode();
    const on = { other: true, comments: false, strings: false };
    await waitFor(() => expect(fake.editors[0].options.quickSuggestions).toEqual(on));
    rerenderWith({ ...words, readOnly: true });
    expect(fake.editors[0].options.quickSuggestions).toEqual(on);
    expect(fake.editors[0].options.suggestOnTriggerCharacters).toBe(true);
    cleanup();
    fake.editors.length = 0;
    renderEditor();
    await reachForTheCode();
    expect(fake.editors[0].options.quickSuggestions).toBe(false);
  });

  it("hangs the suggestion list on the page itself, not in the clipboard, which moves everything fixed inside it", async () => {
    const { container } = renderEditor({ suggest: null });
    await reachForTheCode();
    const layer = fake.editors[0].options.overflowWidgetsDomNode as HTMLElement;
    expect(layer.parentElement).toBe(document.body);
    expect(container.contains(layer)).toBe(false);
    expect(layer.classList.contains("monaco-editor")).toBe(true);
  });

  it("takes every key typed before Monaco is ready, then moves the text and the selection into the editor, focus included", async () => {
    const onChange = vi.fn();
    render(<Stateful initial={CODE} onChange={onChange} fileName="Strategy.java" diagnostics={[]} label="Strategy.java code" fontFamily={FONT} fallback={<Fallback />} />);
    const input = typeAhead();
    act(() => input.focus());
    const typed = "drone.harvest(); // first\nwhile (drone.harvest()) {\n}\n";
    fireEvent.change(input, { target: { value: typed } });
    expect(onChange).toHaveBeenLastCalledWith(typed);
    expect(typeAhead()).toHaveValue(typed);
    input.setSelectionRange(20, 25, "forward");
    loader.init.mockClear();
    fireEvent.pointerDown(input);
    const editorBox = await editorInput();
    expect(fake.models[0].value).toBe(typed);
    expect(fake.editors[0].selection).toEqual({ selectionStartLineNumber: 1, selectionStartColumn: 21, positionLineNumber: 1, positionColumn: 26 });
    expect(editorBox).toHaveFocus();
    expect(screen.queryByRole("list", { name: "Strategy.java", hidden: true })).toBeNull();
    expect(screen.getAllByRole("textbox", { name: "Strategy.java code" })).toEqual([editorBox]);
  });

  it("keeps a backward selection's caret at its start", async () => {
    render(<Stateful initial={CODE} onChange={vi.fn()} fileName="Strategy.java" diagnostics={[]} label="Strategy.java code" fontFamily={FONT} fallback={<Fallback />} />);
    const input = typeAhead();
    act(() => input.focus());
    input.setSelectionRange(17, 22, "backward");
    fireEvent.focus(input);
    await editorInput();
    expect(fake.editors[0].selection).toEqual({ selectionStartLineNumber: 2, selectionStartColumn: 6, positionLineNumber: 2, positionColumn: 1 });
  });

  it("selects all on Mod+A itself, so bare key events with no editing command select too, and the hand-over keeps it", async () => {
    render(<Stateful initial={CODE} onChange={vi.fn()} fileName="Strategy.java" diagnostics={[]} label="Strategy.java code" fontFamily={FONT} fallback={<Fallback />} />);
    const input = typeAhead();
    act(() => input.focus());
    input.setSelectionRange(3, 3);
    expect(fireEvent.keyDown(input, { key: "a", code: "KeyA", ctrlKey: true })).toBe(false);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, CODE.length]);
    fireEvent.focus(input);
    await editorInput();
    const lines = CODE.split("\n");
    expect(fake.editors[0].selection).toEqual({
      selectionStartLineNumber: 1,
      selectionStartColumn: 1,
      positionLineNumber: lines.length,
      positionColumn: (lines[lines.length - 1] ?? "").length + 1,
    });
  });

  it("reads Mod+A as Cmd+A on a Mac and leaves the Mac's Ctrl+A to the textarea", () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    render(<Stateful initial={CODE} onChange={vi.fn()} fileName="Strategy.java" diagnostics={[]} label="Strategy.java code" fontFamily={FONT} fallback={<Fallback />} />);
    const input = typeAhead();
    act(() => input.focus());
    input.setSelectionRange(3, 3);
    expect(fireEvent.keyDown(input, { key: "a", code: "KeyA", ctrlKey: true })).toBe(true);
    expect([input.selectionStart, input.selectionEnd]).toEqual([3, 3]);
    expect(fireEvent.keyDown(input, { key: "a", code: "KeyA", metaKey: true })).toBe(false);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, CODE.length]);
  });

  it("keeps Tab in the code, as the full editor does: it indents to the next stop instead of leaving", () => {
    const onChange = vi.fn();
    render(<Stateful initial={CODE} onChange={onChange} fileName="Strategy.java" diagnostics={[]} label="Strategy.java code" fontFamily={FONT} fallback={<Fallback />} />);
    const input = typeAhead();
    act(() => input.focus());
    input.setSelectionRange(0, 0);
    expect(fireEvent.keyDown(input, { key: "Tab", code: "Tab" })).toBe(false);
    expect(onChange).toHaveBeenLastCalledWith(`    ${CODE}`);
    expect(typeAhead()).toHaveValue(`    ${CODE}`);
    expect([input.selectionStart, input.selectionEnd]).toEqual([4, 4]);
    expect(input).toHaveFocus();
    expect(fireEvent.keyDown(input, { key: "Tab", code: "Tab", shiftKey: true })).toBe(true);
  });

  it("downloads Monaco when the pointer moves onto the code, then swaps in the kit editor holding the code", async () => {
    renderEditor();
    expect(await reachForTheCode()).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Strategy.java" })).toBeNull();
    expect(fake.models[0].value).toBe(CODE);
    expect(fake.editors[0].options).toMatchObject({
      theme: KIT_THEME_NAME,
      fontFamily: FONT,
      fontSize: 15,
      lineHeight: LINE_HEIGHT,
      ariaLabel: "Strategy.java code",
      readOnly: false,
    });
    expect(fake.models[0].options).toMatchObject({ tabSize: 4, insertSpaces: true });
  });

  it("registers the kit theme and the kit's Java colouring before the editor is made", async () => {
    renderEditor();
    await reachForTheCode();
    const { createModel, defineTheme } = fake.monaco.editor;
    const { register, setTokensProvider } = fake.monaco.languages;
    expect(register).toHaveBeenCalledWith({ id: KIT_JAVA_LANGUAGE_ID });
    expect(setTokensProvider).toHaveBeenCalledWith(KIT_JAVA_LANGUAGE_ID, expect.objectContaining({ tokenize: expect.any(Function) }));
    expect(defineTheme).toHaveBeenCalledWith(KIT_THEME_NAME, expect.objectContaining({ inherit: false }));
    expect(createModel).toHaveBeenCalledWith(CODE, KIT_JAVA_LANGUAGE_ID);
  });

  it("downloads Monaco when the code takes keyboard focus, and hands the focus to the editor", async () => {
    renderEditor();
    act(() => typeAhead().focus());
    expect(await editorInput()).toHaveFocus();
  });

  it("downloads Monaco on the first press on the code, and not before the player reaches for it", async () => {
    renderEditor();
    expect(loader.init).not.toHaveBeenCalled();
    fireEvent.pointerDown(typeAhead());
    expect(await editorInput()).toBeInTheDocument();
  });

  it("marks its host, so the screen keys leave typing in it alone", async () => {
    renderEditor();
    expect(isTypingTarget(await reachForTheCode())).toBe(true);
  });

  it("reports each edit, and takes the screen's own changes without echoing them back", async () => {
    const { onChange, rerenderWith } = renderEditor();
    await reachForTheCode();
    const model = fake.models[0];
    act(() => typeInto(model, "drone.plant();\n"));
    expect(onChange).toHaveBeenCalledWith("drone.plant();\n");
    onChange.mockClear();
    rerenderWith({ code: "reset();\n" });
    expect(model.value).toBe("reset();\n");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("takes another document's code with a fresh history (setValue), so Undo cannot bring the last one back", async () => {
    const { rerenderWith } = renderEditor({ documentKey: "first-sprout" });
    await reachForTheCode();
    const model = fake.models[0];
    const edit = vi.spyOn(model, "pushEditOperations");
    const replace = vi.spyOn(model, "setValue");
    rerenderWith({ documentKey: "first-sprout", code: "reset();\n" });
    expect(edit).toHaveBeenCalledTimes(1);
    rerenderWith({ documentKey: "store-the-reading", code: "Crop first = drone.harvest();\n" });
    expect(replace).toHaveBeenCalledWith("Crop first = drone.harvest();\n");
    expect(edit).toHaveBeenCalledTimes(1);
    expect(model.value).toBe("Crop first = drone.harvest();\n");
  });

  it("marks a refused run's diagnostics on the code, and clears them for the next run", async () => {
    const { rerenderWith } = renderEditor();
    await reachForTheCode();
    const { setModelMarkers } = fake.monaco.editor;
    const diagnostic: Diagnostic = { code: "compiler.err.expected", file: "Strategy.java", line: 2, col: 3, endLine: 2, endCol: 4, message: "';' expected" };
    rerenderWith({ diagnostics: [diagnostic] });
    expect(setModelMarkers).toHaveBeenLastCalledWith(fake.models[0], "farmbots-run", [
      { severity: 8, message: "';' expected", startLineNumber: 2, startColumn: 3, endLineNumber: 2, endColumn: 4 },
    ]);
    rerenderWith({ diagnostics: [] });
    expect(setModelMarkers).toHaveBeenLastCalledWith(fake.models[0], "farmbots-run", []);
  });

  it("keeps the caret steady under reduced motion, following the in-game setting, and follows read-only", async () => {
    const { rerenderWith } = renderEditor();
    await reachForTheCode();
    expect(fake.editors[0].options.cursorBlinking).toBe("blink");
    act(() => settings.setMotionOverride("reduce"));
    expect(fake.editors[0].options.cursorBlinking).toBe("solid");
    rerenderWith({ readOnly: true });
    expect(fake.editors[0].options.readOnly).toBe(true);
  });

  it("says so when the download fails, keeps the coloured text, and tries again on request", async () => {
    loader.init.mockReset().mockRejectedValueOnce(new Error("script load failed")).mockResolvedValueOnce(fake.monaco);
    renderEditor();
    fireEvent.pointerEnter(staticCode());
    expect(await screen.findByRole("alert")).toHaveTextContent(EDITOR_COPY.loadFailed);
    expect(staticCode()).toBeInTheDocument();
    expect(typeAhead()).toHaveValue(CODE);
    fireEvent.click(screen.getByRole("button", { name: EDITOR_COPY.retry }));
    expect(await editorInput()).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("lets go of the editor and its model when the screen goes", async () => {
    const { unmount } = renderEditor();
    await reachForTheCode();
    unmount();
    expect(fake.editors[0].disposed).toBe(true);
    expect(fake.models[0].disposed).toBe(true);
  });
});

describe("KitEditor: the kit's code area", () => {
  it("is a region named for its file, with the area's class; its tab stop is the textarea, then the editor", async () => {
    renderEditor({ className: "code-area" });
    const area = screen.getByRole("region", { name: "Strategy.java" });
    expect(area).toHaveClass("code-area");
    expect(area).toHaveAttribute("data-kit", "code-wrap");
    expect(area).toHaveAttribute("tabindex", "-1");
    expect(typeAhead()).not.toHaveAttribute("tabindex");
    await reachForTheCode();
    expect(area).toHaveAttribute("tabindex", "-1");
  });

  it("sends a focus on the area itself on to the textarea, loads Monaco, and hands the focus to the editor", async () => {
    renderEditor();
    act(() => screen.getByRole("region", { name: "Strategy.java" }).focus());
    expect(typeAhead()).toHaveFocus();
    expect(await editorInput()).toHaveFocus();
  });

  it("marks the note's line on its number and margin, and clears the mark when the note goes", async () => {
    const { rerenderWith } = renderEditor({ markedLine: 2 });
    await reachForTheCode();
    expect(fake.editors[0].decorations).toEqual([
      {
        range: { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: 1 },
        options: expect.objectContaining({ isWholeLine: true, lineNumberClassName: expect.any(String), marginClassName: expect.any(String) }),
      },
    ]);
    rerenderWith({ markedLine: null });
    expect(fake.editors[0].decorations).toEqual([]);
    rerenderWith({ markedLine: 40 });
    expect(fake.editors[0].decorations).toEqual([]);
  });

  it("marks a repaired word on #FFD27A and its line, and drops the mark when the marks go (autocorrect)", async () => {
    const { rerenderWith } = renderEditor({ fixMarks: [{ line: 2, col: 7, endCol: 14 }] });
    await reachForTheCode();
    expect(fake.editors[0].decorations).toEqual([
      { range: { startLineNumber: 2, startColumn: 1, endLineNumber: 2, endColumn: 1 }, options: expect.objectContaining({ isWholeLine: true, lineNumberClassName: expect.any(String), marginClassName: expect.any(String) }) },
      { range: { startLineNumber: 2, startColumn: 7, endLineNumber: 2, endColumn: 14 }, options: expect.objectContaining({ inlineClassName: expect.any(String) }) },
    ]);
    rerenderWith({ fixMarks: [] });
    expect(fake.editors[0].decorations).toEqual([]);
  });
});
