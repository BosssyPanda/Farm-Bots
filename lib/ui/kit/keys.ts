/**
 * The Foreman's kit screen keys, as the sample's keydown handler has them (look-samples 6362a5d, shared/ui.js
 * lines 778-818), plus Mod+Enter from AGENTS:
 * - Mod+Enter runs from anywhere, the editor included; it is taken in the capture phase, before the editor
 *   or the scene region can see it.
 * - Escape closes the open popover, otherwise the results.
 * - M mutes, H toggles the hint (only when there is one), C folds the clipboard, R resets the view.
 * - Page keys are ignored while typing (inputs, the editor, contenteditable), with Ctrl, Alt or Meta held,
 *   on repeats and during IME composition, and when another handler already took the key: the scene
 *   region's own keys (F, Home, Q/E, +/-, the arrows, Enter) stay [world]'s.
 * - `letters` turns the single-letter keys off (WCAG 2.1.4); Escape and Mod+Enter stay.
 */

/** Marks the code editor's host; keys typed anywhere inside it are typing. */
export const EDITOR_HOST_ATTRIBUTE = "data-kit-editor";

export type ScreenKeyAction = "run" | "close-popover" | "close-results" | "mute" | "toggle-hint" | "fold-clipboard" | "reset-view";

export type ScreenKeyPhase = "capture" | "bubble";

/** The KeyboardEvent fields the decision reads. */
export interface ScreenKeyPress {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly repeat: boolean;
  readonly isComposing: boolean;
  readonly defaultPrevented: boolean;
}

export interface ScreenKeyState {
  /** False turns the single-letter keys off. */
  readonly letters: boolean;
  /** True while the screen takes no keys at all: the loading veil, a modal dialog. */
  readonly blocked: boolean;
  readonly hasHint: boolean;
  readonly popoverOpen: boolean;
  readonly resultsOpen: boolean;
}

const LETTER_ACTIONS: ReadonlyMap<string, ScreenKeyAction> = new Map<string, ScreenKeyAction>([
  ["m", "mute"],
  ["h", "toggle-hint"],
  ["c", "fold-clipboard"],
  ["r", "reset-view"],
]);

const TYPING_TAGS: ReadonlySet<string> = new Set(["INPUT", "TEXTAREA", "SELECT"]);

export function screenKeyAction(press: ScreenKeyPress, typing: boolean, state: ScreenKeyState, phase: ScreenKeyPhase): ScreenKeyAction | null {
  if (state.blocked || press.repeat || press.isComposing) return null;
  return phase === "capture" ? captureAction(press) : bubbleAction(press, typing, state);
}

function captureAction(press: ScreenKeyPress): ScreenKeyAction | null {
  const mod = press.ctrlKey || press.metaKey;
  return press.key === "Enter" && mod && !press.altKey && !press.shiftKey ? "run" : null;
}

function bubbleAction(press: ScreenKeyPress, typing: boolean, state: ScreenKeyState): ScreenKeyAction | null {
  if (press.defaultPrevented || typing || press.ctrlKey || press.altKey || press.metaKey) return null;
  if (press.key === "Escape") return escapeAction(state);
  if (!state.letters) return null;
  const action = LETTER_ACTIONS.get(press.key.toLowerCase()) ?? null;
  return action === "toggle-hint" && !state.hasHint ? null : action;
}

function escapeAction(state: ScreenKeyState): ScreenKeyAction | null {
  if (state.popoverOpen) return "close-popover";
  return state.resultsOpen ? "close-results" : null;
}

/** True when a key pressed on `target` is typing: in a form field, editable text or the code editor. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (TYPING_TAGS.has(target.tagName)) return true;
  const editable = target.closest("[contenteditable]");
  if (editable !== null && editable.getAttribute("contenteditable") !== "false") return true;
  return target.closest(`[${EDITOR_HOST_ATTRIBUTE}]`) !== null;
}
