"use client";
/**
 * The row of code signs under the code (owner pick "Row under the code", 2026-12-23): small keys on the paper of the clipboard, between
 * the code and the foot. A press types the sign at the cursor of the field the player used last and never takes the focus out of it.
 * A long row takes a second line. One tab stop (a toolbar), the arrow keys move between the keys, Enter or Space types the sign.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { signsFor, type SignKey, type SignLanguage, type SignTask } from "@/lib/ui/signs";
import { insertSign, noteFocus } from "@/lib/ui/signsTarget";
import { SIGNS_COPY } from "./copy";
import s from "./kit.module.css";

export interface SignsRowProps {
  readonly task: SignTask;
  readonly language: SignLanguage;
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

export function SignsRow({ task, language, disabled = false }: SignsRowProps): ReactElement | null {
  useFieldMemory();
  const row = useRef<HTMLDivElement>(null);
  const keys = useMemo(() => signsFor(task, language), [task, language]);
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
