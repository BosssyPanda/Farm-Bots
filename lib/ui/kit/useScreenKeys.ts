/**
 * Wires the kit's screen keys (keys.ts) to the window. Mod+Enter is taken in the capture phase and stopped
 * there, so neither the editor (Monaco's own Ctrl/Cmd+Enter) nor the scene region (Enter pins a tile) acts
 * on it. Every other key is read in the bubble phase, after the focused element's own handlers, and is
 * left alone when one of them already took it.
 */
import { useEffect } from "react";
import { useLatestCallback } from "@/lib/ui/useLatestCallback";
import { isTypingTarget, screenKeyAction, type ScreenKeyAction, type ScreenKeyState } from "./keys";
import { useLettersIntoCode } from "./useLettersIntoCode";

export interface ScreenKeyOptions extends ScreenKeyState {
  /** False while Run is blocked: Mod+Enter is still kept from the editor and the scene, but runs nothing. */
  readonly canRun: boolean;
}

export interface ScreenKeyHandlers {
  readonly onRun: () => void;
  readonly onClosePopover: () => void;
  readonly onCloseResults: () => void;
  readonly onMute: () => void;
  readonly onToggleHint: () => void;
  readonly onFoldClipboard: () => void;
  readonly onResetView: () => void;
}

type PageAction = Exclude<ScreenKeyAction, "run">;

function handlerFor(action: PageAction, handlers: ScreenKeyHandlers): () => void {
  switch (action) {
    case "close-popover":
      return handlers.onClosePopover;
    case "close-results":
      return handlers.onCloseResults;
    case "mute":
      return handlers.onMute;
    case "toggle-hint":
      return handlers.onToggleHint;
    case "fold-clipboard":
      return handlers.onFoldClipboard;
    case "reset-view":
      return handlers.onResetView;
  }
}

export function useScreenKeys(options: ScreenKeyOptions, handlers: ScreenKeyHandlers): void {
  useLettersIntoCode();
  const onCapture = useLatestCallback((event: KeyboardEvent): void => {
    if (screenKeyAction(event, isTypingTarget(event.target), options, "capture") !== "run") return;
    event.preventDefault();
    event.stopPropagation();
    if (options.canRun) handlers.onRun();
  });
  const onBubble = useLatestCallback((event: KeyboardEvent): void => {
    const action = screenKeyAction(event, isTypingTarget(event.target), options, "bubble");
    if (action === null || action === "run") return;
    event.preventDefault();
    handlerFor(action, handlers)();
  });
  useEffect(() => {
    const capture = (event: KeyboardEvent): void => onCapture(event);
    const bubble = (event: KeyboardEvent): void => onBubble(event);
    window.addEventListener("keydown", capture, true);
    window.addEventListener("keydown", bubble);
    return () => {
      window.removeEventListener("keydown", capture, true);
      window.removeEventListener("keydown", bubble);
    };
  }, [onCapture, onBubble]);
}
