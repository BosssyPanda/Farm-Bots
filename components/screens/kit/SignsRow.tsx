"use client";
/**
 * The row of code signs under the code (owner pick "Row under the code", 2026-12-23): small keys on the paper of the clipboard, between
 * the code and the foot. A press types the sign at the cursor of the field the player used last and never takes the focus out of it.
 * One tab stop (a toolbar), the arrow keys move between the keys, Enter or Space types the sign.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement, type RefObject } from "react";
import { cx } from "@/lib/ui/cx";
import { signsFor, type SignKey, type SignLanguage } from "@/lib/ui/signs";
import { insertSign, noteFocus } from "@/lib/ui/signsTarget";
import { SIGNS_COPY } from "./copy";
import s from "./kit.module.css";

export interface SignsRowProps {
  /** What the player can see: the goal, the hints, the code on the paper. Never the solution. */
  readonly texts: readonly string[];
  readonly language: SignLanguage;
  /** A Fill step: the whole set of the language, not one made from its answers. */
  readonly fill?: boolean;
  /** A run is on: the keys wait. */
  readonly disabled?: boolean;
}

/** Remembers the text field the player used last, for as long as a row is on the page. */
function useFieldMemory(): void {
  useEffect(() => {
    const onFocus = (event: FocusEvent): void => noteFocus(event.target);
    document.addEventListener("focusin", onFocus);
    // A field that already has the focus when the row appears.
    noteFocus(document.activeElement);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);
}

/** About how many keys fit in the row's width: a key is about 42 px with its gap, the label about 60. */
function useRoom(row: RefObject<HTMLDivElement | null>): number {
  const [room, setRoom] = useState(12);
  useLayoutEffect(() => {
    const node = row.current;
    if (node === null || typeof ResizeObserver === "undefined") return undefined;
    const read = (): void => {
      const width = node.clientWidth;
      if (width > 0) setRoom(Math.max(4, Math.min(12, Math.floor((width - 80) / 42))));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(node);
    return () => watch.disconnect();
  }, [row]);
  return room;
}

export function SignsRow({ texts, language, fill = false, disabled = false }: SignsRowProps): ReactElement | null {
  useFieldMemory();
  const row = useRef<HTMLDivElement>(null);
  const room = useRoom(row);
  const key = texts.join("\n");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the texts joined: the same words, the same keys
  const keys = useMemo(() => signsFor(texts, language, { fill, room }), [key, language, fill, room]);
  const [at, setAt] = useState(0);
  const press = useCallback((sign: SignKey): void => {
    if (!disabled) insertSign(sign.text);
  }, [disabled]);
  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const last = keys.length - 1;
    const next = event.key === "ArrowRight" || event.key === "ArrowDown" ? (at + 1) % keys.length : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (at + last) % keys.length : event.key === "Home" ? 0 : event.key === "End" ? last : null;
    if (next === null) return;
    event.preventDefault();
    setAt(next);
    row.current?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus();
  };
  if (keys.length === 0) return null;
  const tab = Math.min(at, keys.length - 1);
  return (
    <div ref={row} className={s.signs} role="toolbar" aria-label={SIGNS_COPY.label} aria-orientation="horizontal" data-kit-signs="" onKeyDown={move}>
      <span className={s["signs-label"]} aria-hidden="true">{SIGNS_COPY.label}</span>
      {keys.map((sign, index) => {
        const small = SIGNS_COPY.small[sign.id];
        return (
          <button
            key={sign.id}
            type="button"
            className={cx(s["sign-key"], small !== undefined && s["sign-wide"])}
            tabIndex={index === tab ? 0 : -1}
            disabled={disabled}
            aria-label={SIGNS_COPY.names[sign.id] ?? sign.text}
            data-sign={sign.id}
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onFocus={() => setAt(index)}
            onClick={() => press(sign)}
          >
            <span aria-hidden="true">{sign.text}</span>
            {small !== undefined && <small aria-hidden="true">{small}</small>}
          </button>
        );
      })}
    </div>
  );
}
