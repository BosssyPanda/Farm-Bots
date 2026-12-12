"use client";
/**
 * Press and hover tracking for every tactile control (lib/ui/feel.ts). A press
 * starts on the primary pointer button or on Enter/Space (never on key repeat),
 * plays the click through the audio bus, and ends on release, cancel, leave,
 * key up or blur. Hover counts only for mouse and pen, never touch.
 *
 * `forceState` pins a state for the /dev/ui gallery, so screenshots show hover,
 * pressed and focus without a mouse.
 */
import { useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";
import { getAudioBus } from "@/lib/audio/bus";
import type { FaceState } from "@/lib/ui/feel";

export type ForceState = "hover" | "focus" | "pressed";

/** Keys that press a button. */
export const BUTTON_PRESS_KEYS: ReadonlySet<string> = new Set(["Enter", " "]);
/** Keys that press a link: Enter only, because Space scrolls the page instead of following a link. */
export const LINK_PRESS_KEYS: ReadonlySet<string> = new Set(["Enter"]);
const PRIMARY_BUTTON = 0;

export interface PressHandlers<E extends Element> {
  readonly onPointerEnter?: (event: PointerEvent<E>) => void;
  readonly onPointerLeave?: (event: PointerEvent<E>) => void;
  readonly onPointerDown?: (event: PointerEvent<E>) => void;
  readonly onPointerUp?: (event: PointerEvent<E>) => void;
  readonly onPointerCancel?: (event: PointerEvent<E>) => void;
  readonly onKeyDown?: (event: KeyboardEvent<E>) => void;
  readonly onKeyUp?: (event: KeyboardEvent<E>) => void;
  readonly onBlur?: (event: FocusEvent<E>) => void;
}

export interface Pressable<E extends Element> {
  readonly state: FaceState;
  /** Spread onto the element; each calls the caller's own handler afterwards. */
  readonly handlers: Required<PressHandlers<E>>;
}

/** Unlocks audio inside the gesture (browsers require it) and plays the press click. */
export function playPressClick(): void {
  const bus = getAudioBus();
  void bus.unlock();
  bus.playSfx("press");
}

function resolveState(inert: boolean, forced: ForceState | undefined, pressed: boolean, hovered: boolean): FaceState {
  if (forced === "pressed" || forced === "hover") return forced;
  if (inert) return "rest";
  if (pressed) return "pressed";
  return hovered ? "hover" : "rest";
}

/**
 * `inert`: disabled or loading, so no hover, press or sound (releases still apply).
 * `pressKeys`: the keys that press it, BUTTON_PRESS_KEYS unless it is a link.
 */
export function usePressable<E extends Element>(
  inert: boolean,
  forceState: ForceState | undefined,
  own: PressHandlers<E> = {},
  pressKeys: ReadonlySet<string> = BUTTON_PRESS_KEYS,
): Pressable<E> {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const press = (): void => {
    setPressed(true);
    playPressClick();
  };
  const handlers: Required<PressHandlers<E>> = {
    onPointerEnter: (event) => {
      if (!inert && event.pointerType !== "touch") setHovered(true);
      own.onPointerEnter?.(event);
    },
    onPointerLeave: (event) => {
      setHovered(false);
      setPressed(false);
      own.onPointerLeave?.(event);
    },
    onPointerDown: (event) => {
      if (!inert && event.button === PRIMARY_BUTTON) press();
      own.onPointerDown?.(event);
    },
    onPointerUp: (event) => {
      setPressed(false);
      own.onPointerUp?.(event);
    },
    onPointerCancel: (event) => {
      setPressed(false);
      own.onPointerCancel?.(event);
    },
    onKeyDown: (event) => {
      if (!inert && !event.repeat && pressKeys.has(event.key)) press();
      own.onKeyDown?.(event);
    },
    onKeyUp: (event) => {
      if (pressKeys.has(event.key)) setPressed(false);
      own.onKeyUp?.(event);
    },
    onBlur: (event) => {
      setPressed(false);
      own.onBlur?.(event);
    },
  };
  return { state: resolveState(inert, forceState, pressed, hovered), handlers };
}
