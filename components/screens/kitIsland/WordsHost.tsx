"use client";
/**
 * The way into the Java words on an island page (order java-words): the key "?" (when no text field has the focus) and the sign beside
 * Reset view (kit/ViewControls.tsx), which shows while this host is on the page. The paper opens over the clipboard, on the right, and the program under it stays as it was. Escape closes it. The paper's code
 * loads when it is first opened.
 */
import { lazy, Suspense, useEffect, type ReactElement } from "react";
import { selectSingleKeys, useSettingsStore } from "@/lib/stores/settings";
import { useWords } from "@/lib/stores/words";

/** The page lets clicks through to the 3D world; whatever is to be clicked says so itself. */
const CLICKABLE = { pointerEvents: "auto" } as const;

const WordsLoaded = lazy(() => import("@/components/screens/words/WordsLoaded"));

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return el !== null && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

export function WordsHost(): ReactElement {
  const open = useWords((state) => state.open);
  useEffect(() => {
    useWords.getState().setHere(true);
    return () => useWords.getState().setHere(false);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && useWords.getState().open) {
        useWords.getState().setOpen(false);
        return;
      }
      if (event.key === "?" && selectSingleKeys(useSettingsStore.getState()) && !event.ctrlKey && !event.metaKey && !event.altKey && !typing(event.target)) {
        event.preventDefault();
        useWords.getState().toggle();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      {open ? (
        <div style={{ ...CLICKABLE, position: "fixed", right: 18, top: 128, bottom: 90, width: "min(780px, 58vw)", zIndex: 80 }} role="dialog" aria-label="Java words">
          <Suspense fallback={null}>
            <WordsLoaded onClose={() => useWords.getState().setOpen(false)} />
          </Suspense>
        </div>
      ) : null}
    </>
  );
}
