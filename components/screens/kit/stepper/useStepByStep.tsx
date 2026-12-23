"use client";
/**
 * Step by step on a kit screen (challenges now, the player's own farm next): the button beside Run, the clipboard sheet
 * and the tag above Bossy, all driven by lib/stores/stepByStep.ts. A screen calls the hook once and puts the three
 * pieces where they go: `button` (and `reads`) inside the kit screen, `sheet` into the code clipboard's `sheet` prop.
 *
 * The button shows once the code has run, right or wrong, and asks for a debug run of the code that ran last. The page
 * is not given anything else: the paper is loaded when the button is pressed (the island page is at its size budget).
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import type { CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import { KIT_COPY } from "@/components/screens/kit/copy";
import type { DebugTransport } from "@/lib/debug/request";
import { beginStepByStep, closeStepByStep, goToStep, setStepPlaying, stepBy, useStepStore, type StepHost } from "@/lib/stores/stepByStep";
import { requestCamera } from "@/lib/stores/cockpit";
import { usePageRunState } from "@/lib/ui/loop";
import type { RunSubmissionV2 } from "@/lib/ui/runTypes";
import { cx } from "@/lib/ui/cx";
import { STEP_COPY } from "./copy";
import { ReadsTag } from "./ReadsTag";
import styles from "./stepButton.module.css";

const loadPaper = (): Promise<typeof import("./StepPaper")> => import("./StepPaper");
const StepPaper = lazy(loadPaper);

/** The browser's fetch, called unbound as a browser requires. */
const transport: DebugTransport = (url, init) => fetch(url, init);

/** The submission of the run before on this objective (the repaired text when autocorrect repaired it), or null before a run. */
export function useLastRun(objectiveId: string): RunSubmissionV2 | null {
  const controller = usePageRunState();
  return useMemo(() => {
    if (controller.phase !== "done" || controller.submission.objectiveId !== objectiveId) return null;
    const { submission, response } = controller;
    const { repaired } = response;
    if (repaired === undefined) return submission;
    return { ...submission, files: submission.files.map((file) => ({ ...file, content: repaired.find((fixed) => fixed.name === file.name)?.content ?? file.content })) };
  }, [controller, objectiveId]);
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type !== "range" && target.type !== "button");
}

/** Left and right arrow step, Space plays, Escape closes (and cancels a request on its way). */
export function useStepKeys(active: boolean): void {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const { phase, playing } = useStepStore.getState();
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closeStepByStep();
        return;
      }
      if (phase !== "open" || isTyping(event.target)) return;
      const target = event.target;
      const onRange = target instanceof HTMLInputElement && target.type === "range";
      if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && !onRange) {
        event.preventDefault();
        stepBy(event.key === "ArrowRight" ? 1 : -1);
      } else if ((event.key === " " || event.code === "Space") && !(target instanceof HTMLButtonElement)) {
        event.preventDefault();
        setStepPlaying(!playing);
      } else if (onRange && (event.key === "Home" || event.key === "End")) {
        event.preventDefault();
        goToStep(event.key === "Home" ? 0 : Number.MAX_SAFE_INTEGER);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);
}

export interface StepByStepParts {
  /** The button (and its failure note); null before a run. Goes inside the kit screen, beside Run. */
  readonly button: ReactElement | null;
  /** The tag above Bossy; goes inside the kit screen. */
  readonly reads: ReactElement;
  /** The clipboard's sheet while Step by step is open, else null. */
  readonly sheet: CodeClipboardProps["sheet"];
  readonly open: boolean;
  /** How often it was closed: the clipboard brings the run's result line back into view each time (its resultTick). */
  readonly closes: number;
}

/**
 * `where`: where the field shows each step (the player's own farm builds its own; default: the page's replay).
 * `last`: the submission of the run before (null: no run yet, so no button). `away`: Run's dock is away (the results sheet is
 * open), so the button goes with it.
 */
export function useStepByStep(last: RunSubmissionV2 | null, away: boolean, where?: StepHost): StepByStepParts {
  const phase = useStepStore((state) => state.phase);
  const slow = useStepStore((state) => state.slow);
  const note = useStepStore((state) => state.note);
  const button = useRef<HTMLButtonElement>(null);
  const was = useRef(phase);
  const [seen, setSeen] = useState(phase);
  const [closes, setCloses] = useState(0);
  if (seen !== phase) {
    setSeen(phase);
    if (seen === "open" && phase === "closed") setCloses(closes + 1);
  }
  const lastKey = last === null ? null : `${last.objectiveId}\n${JSON.stringify(last.files)}`;
  useStepKeys(phase === "loading" || phase === "open");
  // Another run, another challenge or leaving the screen: everything closes and the field goes back.
  useEffect(() => {
    closeStepByStep();
  }, [lastKey]);
  useEffect(() => () => closeStepByStep(), []);
  // Closing hands the focus back to the button.
  useEffect(() => {
    if (was.current === "open" && phase === "closed") button.current?.focus({ preventScroll: true });
    was.current = phase;
  }, [phase]);
  const press = useCallback((): void => {
    if (last === null || phase === "loading") return;
    void beginStepByStep(last, transport, where);
  }, [last, phase, where]);
  const warm = useCallback((): void => {
    void loadPaper();
  }, []);
  // Reading a program line by line needs the field near: the camera goes to the field view when the paper opens.
  useEffect(() => {
    if (phase === "open") requestCamera("field");
  }, [phase]);
  const waiting = phase === "loading";
  const label = !waiting ? STEP_COPY.button : slow ? KIT_COPY.running : STEP_COPY.gettingReady;
  const view =
    last === null || phase === "open" ? null : (
      <div className={styles.wrap} data-away={away ? "true" : undefined} inert={away} data-step-button-wrap>
        {phase === "error" && note !== null && (
          <p className={styles.note} role="alert">
            {note}
          </p>
        )}
        <button ref={button} type="button" className={cx(styles.button)} aria-disabled={waiting} data-waiting={waiting ? "true" : undefined} data-step-button onClick={press} onPointerEnter={warm} onFocus={warm}>
          {!waiting && (
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
              <path d="M5 4h3v16H5zM11 4l9 8-9 8z" />
            </svg>
          )}
          <span>{label}</span>
        </button>
      </div>
    );
  const sheet: CodeClipboardProps["sheet"] =
    phase === "open"
      ? {
          title: STEP_COPY.title,
          body: (
            <Suspense fallback={null}>
              <StepPaper />
            </Suspense>
          ),
        }
      : null;
  return { button: view, reads: <ReadsTag />, sheet, open: phase === "open", closes };
}
