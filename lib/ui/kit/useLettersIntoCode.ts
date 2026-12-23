/**
 * A letter, number or sign pressed beside the code goes into the code while there is something to write (owner pick "Letters go into the
 * code", 2026-12-24): a beginner who had clicked next to the line and typed on folded the paper away (C) or switched the sound (M). Where
 * nothing can be written (a Watch, a solved step, the paper folded away), the single-letter keys of the screen work as before.
 * Taken in the capture phase, before the screen keys (useScreenKeys.ts) and the 3D view's own keys; the 3D view keeps its keys when the
 * player went there with the keyboard.
 */
import { useEffect } from "react";
import { useFlyIn } from "@/lib/stores/flyIn";
import { useWords } from "@/lib/stores/words";
import { noteFocus, typeIntoCode } from "@/lib/ui/signsTarget";
import { isTypingTarget } from "./keys";

/** Open panels the player is in with the keyboard. The hint note is not one of them: it is read while the code is typed. */
const PANELS = '[data-kit-part="menuPanel"], [data-kit-part="skyPanel"]';

function onLetter(event: KeyboardEvent): void {
  if (event.key.length !== 1 || event.key === " " || event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
  const { target } = event;
  if (isTypingTarget(target)) return;
  if (target instanceof Element && ((target.getAttribute("role") === "application" && target.matches(":focus-visible")) || target.closest(PANELS) !== null)) return;
  // Over the code lies the Java words paper, or Bossy's sign: nothing to write there.
  if (useWords.getState().open || useFlyIn.getState().sign !== null || !typeIntoCode(event.key)) return;
  event.preventDefault();
  event.stopPropagation();
}

export function useLettersIntoCode(): void {
  useEffect(() => {
    // The field the player used last is the one that gets the letter (lib/ui/signsTarget.ts).
    const onFocus = (event: FocusEvent): void => noteFocus(event.target);
    noteFocus(document.activeElement);
    document.addEventListener("focusin", onFocus);
    window.addEventListener("keydown", onLetter, true);
    return () => {
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener("keydown", onLetter, true);
    };
  }, []);
}
