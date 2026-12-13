import { afterEach, describe, expect, it } from "vitest";
import { EDITOR_HOST_ATTRIBUTE, isTypingTarget, screenKeyAction, type ScreenKeyPress, type ScreenKeyState } from "@/lib/ui/kit/keys";

const STATE: ScreenKeyState = { letters: true, blocked: false, hasHint: true, popoverOpen: false, resultsOpen: false };

function press(key: string, patch: Partial<ScreenKeyPress> = {}): ScreenKeyPress {
  return {
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    defaultPrevented: false,
    ...patch,
  };
}

const bubble = (keyPress: ScreenKeyPress, typing = false, state: ScreenKeyState = STATE): string | null =>
  screenKeyAction(keyPress, typing, state, "bubble");
const capture = (keyPress: ScreenKeyPress, typing = false, state: ScreenKeyState = STATE): string | null =>
  screenKeyAction(keyPress, typing, state, "capture");

describe("screen keys: the sample's keydown handler (ui.js) plus Mod+Enter (AGENTS)", () => {
  it.each([
    ["m", "mute"],
    ["M", "mute"],
    ["h", "toggle-hint"],
    ["H", "toggle-hint"],
    ["c", "fold-clipboard"],
    ["C", "fold-clipboard"],
    ["r", "reset-view"],
    ["R", "reset-view"],
  ])("%s -> %s", (key, action) => {
    expect(bubble(press(key))).toBe(action);
  });

  it("keeps Shift: Shift+M still mutes, as in the sample", () => {
    expect(bubble(press("M", { shiftKey: true }))).toBe("mute");
  });

  it("closes the open popover first, otherwise the results, otherwise does nothing", () => {
    expect(bubble(press("Escape"), false, { ...STATE, popoverOpen: true, resultsOpen: true })).toBe("close-popover");
    expect(bubble(press("Escape"), false, { ...STATE, resultsOpen: true })).toBe("close-results");
    expect(bubble(press("Escape"))).toBeNull();
  });

  it("toggles the hint only when there is one", () => {
    expect(bubble(press("h"), false, { ...STATE, hasHint: false })).toBeNull();
  });

  it("ignores every page key while typing: inputs, the editor, contenteditable", () => {
    for (const key of ["m", "h", "c", "r", "Escape"]) expect(bubble(press(key), true, { ...STATE, resultsOpen: true })).toBeNull();
  });

  it("ignores keys with Ctrl, Alt or Meta held", () => {
    expect(bubble(press("m", { ctrlKey: true }))).toBeNull();
    expect(bubble(press("m", { altKey: true }))).toBeNull();
    expect(bubble(press("r", { metaKey: true }))).toBeNull();
  });

  it("ignores repeats, IME composition and keys another handler already took", () => {
    expect(bubble(press("m", { repeat: true }))).toBeNull();
    expect(bubble(press("m", { isComposing: true }))).toBeNull();
    expect(bubble(press("r", { defaultPrevented: true }))).toBeNull();
  });

  it("does nothing while the screen is blocked (the loading veil, a modal dialog)", () => {
    const blocked = { ...STATE, blocked: true, resultsOpen: true };
    expect(bubble(press("m"), false, blocked)).toBeNull();
    expect(bubble(press("Escape"), false, blocked)).toBeNull();
    expect(capture(press("Enter", { ctrlKey: true }), false, blocked)).toBeNull();
  });

  it("can turn the single-letter keys off (WCAG 2.1.4), keeping Escape and Mod+Enter", () => {
    const off = { ...STATE, letters: false, resultsOpen: true };
    for (const key of ["m", "h", "c", "r"]) expect(bubble(press(key), false, off)).toBeNull();
    expect(bubble(press("Escape"), false, off)).toBe("close-results");
    expect(capture(press("Enter", { metaKey: true }), false, off)).toBe("run");
  });

  it("leaves the scene region's keys alone: F, Home, Q, E, +, -, the arrows and Enter map to nothing", () => {
    for (const key of ["f", "F", "Home", "End", "q", "e", "+", "=", "-", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", " "]) {
      expect(bubble(press(key)), key).toBeNull();
      expect(capture(press(key)), key).toBeNull();
    }
  });
});

describe("Mod+Enter runs, from anywhere", () => {
  it("runs on Ctrl+Enter or Cmd+Enter, typing included, in the capture phase only", () => {
    expect(capture(press("Enter", { ctrlKey: true }))).toBe("run");
    expect(capture(press("Enter", { metaKey: true }))).toBe("run");
    expect(capture(press("Enter", { ctrlKey: true }), true)).toBe("run");
    expect(bubble(press("Enter", { ctrlKey: true }))).toBeNull();
  });

  it("is not Mod+Shift+Enter, Mod+Alt+Enter, a repeat or an IME commit", () => {
    expect(capture(press("Enter", { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(capture(press("Enter", { metaKey: true, altKey: true }))).toBeNull();
    expect(capture(press("Enter", { ctrlKey: true, repeat: true }))).toBeNull();
    expect(capture(press("Enter", { ctrlKey: true, isComposing: true }))).toBeNull();
  });

  it("never treats a letter as a capture-phase key", () => {
    expect(capture(press("m"))).toBeNull();
  });
});

describe("isTypingTarget", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function add<T extends HTMLElement>(element: T): T {
    document.body.append(element);
    return element;
  }

  it("is true in inputs, textareas, selects and contenteditable", () => {
    expect(isTypingTarget(add(document.createElement("input")))).toBe(true);
    expect(isTypingTarget(add(document.createElement("textarea")))).toBe(true);
    expect(isTypingTarget(add(document.createElement("select")))).toBe(true);
    const editable = add(document.createElement("div"));
    editable.setAttribute("contenteditable", "true");
    const inner = document.createElement("span");
    editable.append(inner);
    expect(isTypingTarget(inner)).toBe(true);
  });

  it("is true anywhere inside the editor host, its widgets included", () => {
    const host = add(document.createElement("div"));
    host.setAttribute(EDITOR_HOST_ATTRIBUTE, "");
    const widget = document.createElement("div");
    host.append(widget);
    expect(isTypingTarget(widget)).toBe(true);
  });

  it("is false on buttons, the scene region, the page and non-elements", () => {
    expect(isTypingTarget(add(document.createElement("button")))).toBe(false);
    const scene = add(document.createElement("div"));
    scene.setAttribute("role", "application");
    expect(isTypingTarget(scene)).toBe(false);
    expect(isTypingTarget(document.body)).toBe(false);
    expect(isTypingTarget(window)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});
