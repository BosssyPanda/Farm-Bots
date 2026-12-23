"use client";
/**
 * The way into the Java words on an island page (order java-words): a small sign under Menu and the key "?" (when no text field has the
 * focus). The paper opens over the clipboard, on the right, and the program under it stays as it was. Escape closes it. The paper's code
 * loads when it is first opened.
 */
import { lazy, Suspense, useEffect, type ReactElement } from "react";
import { selectSingleKeys, useSettingsStore } from "@/lib/stores/settings";
import { useWords } from "@/lib/stores/words";

/** The page lets clicks through to the 3D world; whatever is to be clicked says so itself. */
const CLICKABLE = { pointerEvents: "auto" } as const;
/** The sign stands where the board of the visible test comes up; it steps aside while that board or the results paper is there. */
const ASIDE = 'body:has([data-kit-part="results"]:not([inert])) [data-kit-part="words"]{visibility:hidden}';

const WordsLoaded = lazy(() => import("@/components/screens/words/WordsLoaded"));

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return el !== null && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
}

export function WordsHost(): ReactElement {
  const open = useWords((state) => state.open);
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
      <style>{ASIDE}</style>
      <button
        type="button"
        data-kit-part="words"
        aria-pressed={open}
        onClick={() => useWords.getState().toggle()}
        style={{ ...CLICKABLE, position: "fixed", left: 18, bottom: 150, zIndex: 60, border: "3px solid #5a3a20", borderRadius: 8, background: "linear-gradient(#95623a 0 50%, #855631 50%)", color: "#faf4e6", font: "700 15px var(--font-fredoka, system-ui, sans-serif)", padding: "6px 12px", cursor: "pointer", textShadow: "0 2px 0 #2b1d14", boxShadow: "0 4px 0 rgba(43,29,20,.3)" }}
      >
        Java words
      </button>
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
