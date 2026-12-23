/**
 * Where a sign from the row goes (lib/ui/signs.ts): into the field the player used last. The big editor registers itself here while its
 * Monaco is live (a sign is then typed the way a key is, so its own bracket pairs work); any other text field of the page, such as the plain
 * field of a Write step or a blank of a Fill step, is remembered when it takes the focus and gets the sign through the browser's own insert
 * command (undo works) or, where there is none, through a plain text edit that fires the same `input` event.
 */

export interface LiveSignsEditor {
  readonly insert: (text: string) => void;
  readonly focus: () => void;
  /** The code can be changed now: not read only, and in view. */
  readonly writable: () => boolean;
}

let live: LiveSignsEditor | null = null;
let last: HTMLInputElement | HTMLTextAreaElement | null = null;
let lastWasEditor = false;

/** The editor registers while its Monaco is live and takes itself out when it is disposed. */
export function registerSignsEditor(editor: LiveSignsEditor | null): void {
  live = editor;
}

const EDITOR_HOST = "[data-kit-editor]";
const IGNORED = '[data-kit-signs], [role="search"], [type="search"], [type="password"]';

/** Called for every focus that goes into a text field of the page. */
export function noteFocus(target: EventTarget | null): void {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
  if (target.closest(IGNORED) !== null || target.readOnly || target.disabled) return;
  last = target;
  lastWasEditor = target.closest(EDITOR_HOST) !== null;
}

/** Puts `text` into a plain field at its cursor, replacing a selection. */
export function insertInField(field: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  field.focus();
  if (typeof document.execCommand === "function" && document.execCommand("insertText", false, text)) return;
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  field.setRangeText(text, start, end, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

/** The first field a sign can go into when none was used yet: the editor, else the first open blank. */
function firstField(): HTMLInputElement | HTMLTextAreaElement | null {
  const editor = document.querySelector<HTMLTextAreaElement>(`${EDITOR_HOST} textarea`);
  if (editor !== null) return editor;
  const blank = [...document.querySelectorAll<HTMLInputElement>('[data-kit-part="code"] input, [data-kit-island] input[type="text"]')].find((input) => !input.readOnly && !input.disabled && input.value === "");
  return blank ?? document.querySelector<HTMLInputElement>('[data-kit-island] input[type="text"]:not([readonly])');
}

/** Types the sign where the player was typing; false when there is no field to take it. */
export function insertSign(text: string): boolean {
  if (last !== null && !last.isConnected) last = null;
  if (last === null || last.readOnly) {
    const first = firstField();
    if (first === null) return false;
    noteFocus(first);
    first.focus();
    if (lastWasEditor && live !== null) {
      live.focus();
      live.insert(text);
      return true;
    }
    if (first.value !== "" || first.selectionStart === 0) first.setSelectionRange(first.value.length, first.value.length);
    insertInField(first, text);
    return true;
  }
  if (lastWasEditor && live !== null) {
    live.focus();
    live.insert(text);
    return true;
  }
  insertInField(last, text);
  return true;
}

/** In the player's view: not on a paper that is folded away (inert) or lies under a card (hidden). */
export const inView = (node: Element): boolean => node.closest("[inert],[hidden]") === null;

/** Whether the page has a field the player can write in now: unlocked and in view. */
function canWrite(): boolean {
  if (live !== null) return live.writable();
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(`${EDITOR_HOST} textarea, [data-kit="code-wrap"] input`)].some((field) => !field.readOnly && !field.disabled && inView(field));
}

/** Types what was pressed beside the code (lib/ui/kit/useLettersIntoCode.ts) into the code; false when there is nothing to write in now. */
export function typeIntoCode(text: string): boolean {
  return canWrite() && insertSign(text);
}

/** For tests: forgets every target. */
export function resetSignsTarget(): void {
  live = null;
  last = null;
  lastWasEditor = false;
}
