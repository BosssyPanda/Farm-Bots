"use client";
/**
 * The list of words beside the caret in a lesson's own lines (the Write steps), as the big editor has it in a challenge: the same words
 * (lib/editor/suggest.ts: only names met so far, never a whole line), the same look and the same keys. Up and Down move, Enter or Tab
 * takes a word, Escape closes; Enter on a word typed in full makes a new line. It listens to the plain text field it is given, so the
 * field stays as it is, and it hangs on the page itself, over the clipboard. Loaded after the page.
 */
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactElement, type RefObject } from "react";
import { createPortal } from "react-dom";
import { suggest, type Suggestion, type SuggestSource } from "./suggest";
import "./suggestList.css";

export interface WordListProps {
  readonly fieldRef: RefObject<HTMLTextAreaElement | null>;
  /** The words met so far; null while they are read. */
  readonly source: SuggestSource | null;
  /** The program's locked lines above and below: what they declare counts too. */
  readonly before: string;
  readonly after: string;
}

interface OpenList {
  readonly items: ReadonlyArray<Suggestion>;
  readonly prefix: string;
  readonly at: number;
  readonly place: CSSProperties;
}

const WIDTH_PX = 430;
const ROW_PX = 32;
const EDGE_PX = 8;

/** Where the word that is being typed starts on the screen: the coloured rows under the field hold the same text. */
function wordRect(field: HTMLTextAreaElement, offset: number): DOMRect {
  const lines = field.value.slice(0, offset).split("\n");
  const row = field.parentElement?.querySelectorAll("li[data-line] code")[lines.length - 1];
  if (row === undefined) return field.getBoundingClientRect();
  let left = lines.at(-1)?.length ?? 0;
  const walk = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node !== null; node = walk.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (left <= length) {
      const range = document.createRange();
      range.setStart(node, left);
      range.collapse(true);
      const box = typeof range.getBoundingClientRect === "function" ? range.getBoundingClientRect() : null;
      if (box !== null && box.height > 0) return box;
      break;
    }
    left -= length;
  }
  return row.getBoundingClientRect();
}

/** Under the word, inside the window; over it when there is no room below. */
function placeOf(word: DOMRect, rows: number, field: HTMLElement): CSSProperties {
  const height = rows * ROW_PX + 6;
  const width = Math.min(WIDTH_PX, window.innerWidth - 2 * EDGE_PX);
  const below = word.bottom + 4;
  const style = getComputedStyle(field);
  return {
    left: Math.max(EDGE_PX, Math.min(word.left, window.innerWidth - width - EDGE_PX)),
    top: below + height > window.innerHeight - EDGE_PX ? word.top - height - 4 : below,
    width,
    ["--code-font" as string]: style.fontFamily,
    ["--font-fredoka" as string]: style.getPropertyValue("--font-fredoka"),
  };
}

export function WordList({ fieldRef, source, before, after }: WordListProps): ReactElement | null {
  const id = useId();
  const [open, setOpen] = useState<OpenList | null>(null);
  const now = useRef<OpenList | null>(null);
  const show = useCallback((next: OpenList | null): void => {
    now.current = next;
    setOpen(next);
  }, []);

  const look = useCallback((): void => {
    const input = fieldRef.current;
    if (input === null || source === null || input.readOnly || input.selectionStart !== input.selectionEnd) {
      show(null);
      return;
    }
    const caret = input.selectionStart;
    const { items, prefix } = suggest(source, before + input.value.slice(0, caret), `${before}${input.value}${after}`);
    if (items.length === 0 || (items.length === 1 && items[0]?.name === prefix)) {
      show(null);
      return;
    }
    show({ items, prefix, at: 0, place: placeOf(wordRect(input, caret - prefix.length), items.length, input) });
  }, [fieldRef, source, before, after, show]);

  const take = useCallback(
    (item: Suggestion): void => {
      const input = fieldRef.current;
      const list = now.current;
      if (input === null || list === null) return;
      const start = input.selectionStart - list.prefix.length;
      const hole = item.snippet ? item.insert.indexOf("$0") : -1;
      const text = item.insert.replace("$0", "");
      show(null);
      input.setRangeText(text, start, input.selectionStart, "end");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      const caret = start + (hole < 0 ? text.length : hole);
      input.setSelectionRange(caret, caret);
    },
    [fieldRef, show],
  );

  useEffect(() => {
    const input = fieldRef.current;
    if (input === null) return undefined;
    let frame = 0;
    const onInput = (event: Event): void => {
      const kind = (event as InputEvent).inputType ?? "";
      // Typing opens it; deleting only keeps an open list in step; a paste or a taken word opens nothing.
      if (kind !== "insertText" && now.current === null) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(look); // after the coloured rows have the new text
    };
    const onKey = (event: KeyboardEvent): void => {
      const list = now.current;
      if (list === null || event.isComposing) return;
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (step !== 0) show({ ...list, at: (list.at + step + list.items.length) % list.items.length });
      else if (event.key === "Escape") show(null);
      else if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) {
        const item = list.items[list.at];
        // The word stands there in full already: Enter is a new line, as in the big editor.
        if (item === undefined || item.insert === list.prefix) {
          show(null);
          return;
        }
        take(item);
      } else {
        if (/^(ArrowLeft|ArrowRight|Home|End|PageUp|PageDown)$/.test(event.key)) show(null);
        return;
      }
      event.preventDefault();
      event.stopPropagation();
    };
    const close = (): void => show(null);
    input.addEventListener("input", onInput);
    input.addEventListener("keydown", onKey);
    input.addEventListener("blur", close);
    input.addEventListener("pointerdown", close);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      cancelAnimationFrame(frame);
      input.removeEventListener("input", onInput);
      input.removeEventListener("keydown", onKey);
      input.removeEventListener("blur", close);
      input.removeEventListener("pointerdown", close);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [fieldRef, look, show, take]);

  // A screen reader follows the marked word while the focus stays in the text field.
  const marked = open === null ? null : `${id}-${open.at}`;
  useEffect(() => {
    const input = fieldRef.current;
    if (input === null) return;
    input.setAttribute("aria-autocomplete", "list");
    if (marked === null) {
      input.removeAttribute("aria-controls");
      input.removeAttribute("aria-activedescendant");
    } else {
      input.setAttribute("aria-controls", id);
      input.setAttribute("aria-activedescendant", marked);
    }
  }, [fieldRef, id, marked]);

  if (open === null) return null;
  return createPortal(
    <ul id={id} className="word-list" role="listbox" aria-label="Words you know" style={open.place}>
      {open.items.map((item, index) => (
        <li
          key={item.name}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === open.at}
          onPointerDown={(event) => {
            event.preventDefault(); // the focus stays in the text field
            take(item);
          }}
        >
          <span className="word-list-name">
            <b>{item.name.slice(0, open.prefix.length)}</b>
            {item.name.slice(open.prefix.length)}
          </span>
          {item.say !== null && <span className="word-list-say">{item.say}</span>}
        </li>
      ))}
    </ul>,
    document.body,
  );
}
