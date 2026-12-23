"use client";
/**
 * "Bossy flies in" (order fly-in), the part with the words: loaded when something new is waiting and the results card is gone.
 * It puts the sign's words in the flyIn store (the 3D layer in the stage draws Bossy, the sign and the light), says the same words
 * to screen readers, and writes each thing's notice when the sign is closed (so a thing is announced once, also after a reload in the
 * middle). News about the farm comes with 2 planks where Run stands: "Go to my farm" and "Later" (owner pick "Big plank", 2026-12-24:
 * nobody has to look for the way); Escape is Later. A title alone closes on a click anywhere, Enter, Space or Escape. Without 3D the same
 * words stand on a paper card.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, type ReactElement } from "react";
import { PlayIcon } from "@/components/screens/kit/icons";
import styles from "@/components/screens/kit/kit.module.css";
import { useWebGL } from "@/components/world/fallback/webgl";
import { isCloseKey, type FlyInItem } from "@/lib/game/flyInPending";
import { signOf } from "@/lib/game/flyInWords";
import { markNoticeShown } from "@/lib/game/notices";
import { useFlyIn, type FlySign } from "@/lib/stores/flyIn";
import { cx } from "@/lib/ui/cx";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";

const FOLD_CSS = '[data-fly-in-moment] :is([data-kit-part="card"],[data-kit-part="run"],[data-kit-part="objective"],[data-kit-part="question"],[data-kit-part="results"],[data-kit-part="printout"],[data-kit-part="board"],[data-kit-part="sky"],[data-kit-part="sound"],[data-kit-part="crops"],[data-kit-part="coins"],[data-kit-part="level"],[data-kit-part="tour"],[data-kit-part="reset"],[data-kit-part="help"],[data-kit-part="words"],[data-kit-part="cardTab"],[data-kit-part="nextPlank"],[data-kit-part="sqlSheet"],[data-step-button-wrap]){opacity:0!important;visibility:hidden!important;transition:opacity .4s ease,visibility 0s .4s!important;pointer-events:none!important}';
/** The owner's words (picture "farm-way-1", 2026-12-24). */
const GO = "Go to my farm";
const LATER = "Later";
/** When the 2 planks have come in (.fly-row in kit.module.css). */
const PLANKS_AFTER_MS = 1100;
/** The page lets clicks through to the 3D world; whatever is to be clicked says so itself. */
const CLICKABLE = { pointerEvents: "auto" } as const;
const PAPER_BUTTON = { marginTop: 12, padding: "8px 22px", border: "3px solid #6b4528", borderRadius: 8, background: "#f4c95d", fontWeight: 700, cursor: "pointer" } as const;
const SR_ONLY = { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } as const;

function flySignOf(items: ReadonlyArray<FlyInItem>): FlySign | null {
  const sign = signOf(items);
  const first = items[0];
  if (sign === null || first === undefined) return null;
  const model = first.kind === "crop" || first.kind === "machine" ? { kind: first.kind, id: first.id } : null;
  return { ...sign, model, toFarm: items.some((item) => item.kind !== "title") };
}

export default function FlyInPresenter({ pending }: { readonly pending: ReadonlyArray<FlyInItem> }): ReactElement | null {
  const getKit = useRunKitGetter();
  const router = useRouter();
  const sign = useFlyIn((state) => state.sign);
  const phase = useFlyIn((state) => state.phase);
  const webgl = useWebGL(false);
  const shown = useRef<ReadonlyArray<FlyInItem>>([]);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (useFlyIn.getState().sign !== null || pending.length === 0) return;
    const made = flySignOf(pending);
    if (made === null) return;
    shown.current = pending;
    useFlyIn.getState().show(made);
  }, [pending]);

  const close = useCallback(() => {
    if (useFlyIn.getState().phase === "out" || useFlyIn.getState().sign === null) return;
    const items = shown.current;
    getKit().saveStore.update((save) => {
      let next = save;
      for (const entry of items) {
        const marked = markNoticeShown(next, entry.notice, Date.now());
        if (marked.ok) next = marked.value;
      }
      return next;
    });
    useFlyIn.getState().leave();
    // Without 3D nothing flies off: the paper just goes.
    if (webgl === false) useFlyIn.getState().clear();
  }, [getKit, webgl]);

  const go = useCallback(() => {
    close();
    router.push("/farm");
  }, [close, router]);
  const toFarm = sign?.toFarm === true;
  useEffect(() => {
    if (toFarm) router.prefetch("/farm");
  }, [toFarm, router]);

  useEffect(() => {
    if (sign === null) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      // With the 2 planks Enter and Space belong to the plank that has the focus.
      const closes = sign.toFarm === true ? event.key === "Escape" : isCloseKey(event.key);
      // A player who was typing when Bossy came: the letters go nowhere, also not to the screen's own keys (M switches the sound).
      const typed = event.key.length === 1 && event.key !== " " && !event.ctrlKey && !event.metaKey && !event.altKey;
      if (!closes && !typed) return;
      event.preventDefault();
      event.stopPropagation();
      if (closes) close();
    };
    window.addEventListener("keydown", onKey, true);
    // The planks get the focus when they stand there, so an Enter from the code never presses one unseen.
    const focus = window.setTimeout(() => button.current?.focus({ preventScroll: true }), sign.toFarm === true ? PLANKS_AFTER_MS : 0);
    return () => {
      window.clearTimeout(focus);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [sign, close]);

  // While the moment is on, the clipboard, plank, question sign and the sun and crate signs fold away (the whole island is in view);
  // they come back as Bossy leaves.
  const folded = sign !== null && phase === "in" && webgl !== false;
  useEffect(() => {
    if (!folded) return undefined;
    document.documentElement.setAttribute("data-fly-in-moment", "");
    return () => document.documentElement.removeAttribute("data-fly-in-moment");
  }, [folded]);

  // The sign goes away with the page too (never left standing in the stage).
  useEffect(() => () => useFlyIn.getState().clear(), []);

  if (sign === null) return null;
  const words = (
    <>
      <p>{sign.headline}</p>
      <p>{sign.detail}</p>
      {sign.also.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </>
  );
  if (webgl === false) {
    return (
      <div role="dialog" aria-label={sign.headline} style={{ position: "fixed", inset: 0, zIndex: 400, display: "grid", placeItems: "center", background: "rgba(43,29,20,0.35)", ...CLICKABLE }}>
        <div style={{ background: "#faf4e6", border: "4px solid #6b4528", borderRadius: 10, padding: "20px 28px", maxWidth: 420, textAlign: "center", boxShadow: "0 8px 0 rgba(43,29,20,0.3)", fontFamily: "inherit" }}>
          {words}
          {sign.toFarm === true && (
            <button ref={button} type="button" onClick={go} style={{ ...PAPER_BUTTON, marginRight: 12 }}>
              {GO}
            </button>
          )}
          <button ref={sign.toFarm === true ? undefined : button} type="button" onClick={close} style={PAPER_BUTTON}>
            {sign.toFarm === true ? LATER : "Got it"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div role="dialog" aria-label={sign.headline} data-fly-in={phase}>
      <style>{FOLD_CSS}</style>
      <div style={SR_ONLY}>{words}</div>
      {sign.toFarm !== true ? (
        <button ref={button} type="button" aria-label="Close" onClick={close} style={{ position: "fixed", inset: 0, zIndex: 300, opacity: 0, cursor: "pointer", border: 0, background: "transparent", ...CLICKABLE }} />
      ) : (
        phase === "in" && (
          <div className={styles.root} style={{ zIndex: 300 }}>
            <div className={styles["fly-row"]}>
              <div className={styles["run-slot"]}>
                <button ref={button} type="button" className={styles.run} onClick={go}>
                  <span className={styles["run-content"]}>
                    <PlayIcon />
                    <span>{GO}</span>
                  </span>
                </button>
              </div>
              <button type="button" className={cx(styles["menu-tag"], styles["side-plank"])} onClick={close}>
                {LATER}
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
}
