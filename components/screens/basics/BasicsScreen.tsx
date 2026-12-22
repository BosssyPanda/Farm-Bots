"use client";
/**
 * /basics: the beginner tutorial. The 3D stage (components/world/basics/stage.mjs, its own download) fills the
 * window; the words sit on paper and wood over it, in the Foreman's kit look: the step's title on a plank, the
 * progress, the text with its new word marked, the code line, the word, the "Your turn" line, the answer, Back,
 * Next, Skip and the Word list. The words are on screen from the server render on; the stage arrives later.
 *
 * The screen only reports what the player pressed; the step in the stage decides right, wrong or more. Every
 * clickable 3D thing gets a real, focusable button over it (stage.spots()); a letter key and a small paper field
 * cover the two tries that are not clicks. The tutorial's own saved state (lib/ui/basics/progress.ts) keeps the
 * step, so leaving in the middle comes back to the same step.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactElement } from "react";
import { cx } from "@/lib/ui/cx";
import { INTRO_COPY } from "@/lib/ui/islandIntro";
import { useSettingsStore } from "@/lib/stores/settings";
import { kitFontVariable } from "@/lib/ui/kitFont";
import {
  FRESH_STATE,
  MAP_HREF,
  canGoNext,
  finished,
  isLastStep,
  opened,
  readBasicsState,
  skipped,
  startStep,
  tried,
  visit,
  withCarry,
  writeBasicsState,
  type BasicsState,
} from "@/lib/ui/basics/progress";
import type { BasicsStage, StageLoader, StageOutcome, StageSpot } from "@/lib/ui/basics/stageApi";
import {
  BASICS_DRAFT_COPY,
  BASICS_SCREEN_COPY,
  BASICS_WORDS,
  answerText,
  askText,
  longestAnswer,
  markWord,
  progressText,
  stepAt,
} from "@/lib/ui/basics/words";
import { useKitReduced } from "../kit/useKitReduced";
import { useAnswerTone } from "@/components/ui/useAnswerTone";
import { CodeLine } from "./CodeLine";
import { WordList } from "./WordList";
import { useTitleHold } from "@/lib/stores/titleHold";
import { loadBasicsStage } from "./loadStage";
import styles from "./basics.module.css";

const BUTTONS = BASICS_WORDS.buttons;
/** The smallest the column's text may shrink to when a step's words are tall; below it the column scrolls. */
const MIN_FIT = 0.72;
const CHAPTER_SIZES = BASICS_WORDS.chapters.map((chapter) => chapter.steps.length);
/** Keys the key step never sees: they move around the page or are modifiers. */
const IGNORED_KEYS: ReadonlySet<string> = new Set(["Tab", "Escape", "Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Fn", "FnLock", "NumLock", "ScrollLock", "OS", "ContextMenu"]);

interface Answer {
  readonly kind: "right" | "wrong";
  readonly text: string;
}

export interface BasicsScreenProps {
  /** Loads the stage; the page leaves it out. Tests give a stand-in. */
  readonly loadStage?: StageLoader;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
}

export function BasicsScreen({ loadStage = loadBasicsStage }: BasicsScreenProps): ReactElement {
  const router = useRouter();
  const reduced = useKitReduced(false);
  const textScale = useSettingsStore((settings) => settings.textScale);
  const [state, setState] = useState<BasicsState>(FRESH_STATE);
  const stateRef = useRef<BasicsState>(FRESH_STATE);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [spots, setSpots] = useState<readonly StageSpot[]>([]);
  const [turnReady, setTurnReady] = useState(false);
  const [stageCode, setStageCode] = useState<{ readonly step: number; readonly code: string | null } | null>(null);
  const [shownStep, setShownStep] = useState<number | null>(null);
  const [stageFailed, setStageFailed] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [field, setField] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<BasicsStage | null>(null);
  const [stageReady, setStageReady] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);
  const glossaryButton = useRef<HTMLButtonElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const focusTitle = useRef(false);
  const focusGlossary = useRef(false);
  /** The step the stage has finished building; null while it builds. */
  const shownRef = useRef<number | null>(null);
  const reducedRef = useRef(reduced);
  useLayoutEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const step = stepAt(state.step);
  const tryKind = step.try.kind;
  // The soft tone lands with the answer's words (a new answer object each time, even for the same words).
  useAnswerTone(answer === null ? null : answer.kind, answer, state.step);

  /** Moves the state on, keeps it, and stores it. */
  const update = useCallback((change: (current: BasicsState) => BasicsState): BasicsState => {
    const next = change(stateRef.current);
    stateRef.current = next;
    setState(next);
    writeBasicsState(next);
    return next;
  }, []);

  // The saved state and the address decide where the visit starts, before the first paint.
  useLayoutEffect(() => {
    const saved = opened(readBasicsState());
    const at = startStep(window.location.search, saved);
    update(() => visit(saved, at));
  }, [update]);

  // The address follows the step, so a reload comes back to it.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("step") === String(state.step)) return;
    url.searchParams.set("step", String(state.step));
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [state.step]);

  const refresh = useCallback((): void => {
    const stage = stageRef.current;
    // Only what the stage shows for the current step counts; a change from a step being left is not read.
    if (stage === null || shownRef.current !== stateRef.current.step) return;
    setSpots(stage.spots());
    setTurnReady(stage.ready?.() ?? true);
    setStageCode({ step: stateRef.current.step, code: stage.code() });
  }, []);

  // The stage is its own download: it starts once and is freed with the screen.
  useEffect(() => {
    let cancelled = false;
    let made: BasicsStage | null = null;
    let frame = 0;
    const canvas = canvasRef.current;
    if (canvas === null) return undefined;
    loadStage()
      .then((create) => {
        if (cancelled) return;
        made = create(canvas, { reduced: reducedRef.current, words: BASICS_WORDS });
        made.onChange(refresh);
        stageRef.current = made;
        setStageReady(true);
        // The title's held picture (Play from the title) goes when the barn has drawn its first frames.
        frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => useTitleHold.getState().release())));
      })
      .catch(() => {
        if (!cancelled) setStageFailed(true);
        useTitleHold.getState().release();
      });
    const onResize = (): void => {
      stageRef.current?.resize();
      refresh();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      made?.dispose();
      stageRef.current = null;
      setStageReady(false);
    };
  }, [loadStage, refresh]);

  useEffect(() => {
    stageRef.current?.setReduced(reduced);
  }, [reduced, stageReady]);

  // A new step starts with no answer, an empty field and no spots (adjusted during the render, not in an effect).
  const [seenStep, setSeenStep] = useState(state.step);
  if (seenStep !== state.step) {
    setSeenStep(state.step);
    setAnswer(null);
    setField("");
    setSpots([]);
    setTurnReady(false);
    setShownStep(null);
  }

  // Each step: the stage builds it.
  useEffect(() => {
    shownRef.current = null;
    const stage = stageRef.current;
    if (!stageReady || stage === null) return undefined;
    let current = true;
    const at = state.step;
    stage
      .show(stepAt(at).id, stateRef.current.carry ?? {})
      .then(() => {
        if (!current) return;
        shownRef.current = at;
        setShownStep(at);
        refresh();
      })
      .catch(() => {
        if (current) setStageFailed(true);
      });
    return () => {
      current = false;
    };
  }, [stageReady, state.step, refresh]);

  // The write-a-text step: once the step takes input, the paper field is ready to type in (unless the focus is already on a control the player chose).
  useEffect(() => {
    if (!turnReady || tryKind !== "text") return;
    const active = document.activeElement;
    if (active === null || active === document.body || active === titleRef.current) fieldRef.current?.focus();
  }, [turnReady, tryKind, state.step]);

  useEffect(() => {
    if (!focusTitle.current) return;
    focusTitle.current = false;
    titleRef.current?.focus();
  }, [state.step]);

  // The column's words always fit the window's height: when a step's papers are taller than the room, their text shrinks together.
  const fitColumn = useCallback((): void => {
    const column = columnRef.current;
    if (column === null) return;
    column.style.setProperty("--fit", "1");
    const room = Number.parseFloat(getComputedStyle(column).maxHeight);
    let fit = 1;
    for (let pass = 0; pass < 4 && column.scrollHeight > room + 0.5 && fit > MIN_FIT; pass++) {
      fit = Math.max(MIN_FIT, fit * (room / column.scrollHeight));
      column.style.setProperty("--fit", fit.toFixed(3));
    }
  }, []);
  useLayoutEffect(() => {
    fitColumn();
  }, [fitColumn, state.step, textScale, stageFailed]);
  useEffect(() => {
    window.addEventListener("resize", fitColumn);
    if ("fonts" in document) void document.fonts.ready.then(fitColumn);
    return () => window.removeEventListener("resize", fitColumn);
  }, [fitColumn]);

  const act = useCallback(
    (id: string, data?: unknown): void => {
      const stage = stageRef.current;
      const at = stateRef.current.step;
      if (stage === null || shownStep !== at) return;
      const outcome: StageOutcome = stage.act(id, data);
      const target = stepAt(at);
      if (outcome.result === "more") {
        setAnswer(null);
      } else {
        const text = answerText(target, outcome.result, outcome.say);
        setAnswer(text === null ? null : { kind: outcome.result, text });
        if (outcome.result === "right") update((current) => tried(current, at));
      }
      const carried = stage.carry();
      if (JSON.stringify(carried) !== JSON.stringify(stateRef.current.carry ?? {})) update((current) => withCarry(current, carried));
      refresh();
    },
    [shownStep, update, refresh],
  );

  // The key step: a letter key.
  useEffect(() => {
    if (tryKind !== "key" || listOpen) return undefined;
    const onKey = (event: KeyboardEvent): void => {
      if (event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
      if (IGNORED_KEYS.has(event.key) || isTyping(event.target)) return;
      act("key", { key: event.key });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tryKind, listOpen, act]);

  const goTo = useCallback(
    (n: number): void => {
      focusTitle.current = true;
      update((current) => visit(current, n));
    },
    [update],
  );
  const onNext = (): void => {
    if (isLastStep(state)) {
      update(finished);
      router.push(MAP_HREF);
    } else goTo(state.step + 1);
  };
  const onSkip = (): void => {
    update(skipped);
    router.push(MAP_HREF);
  };
  const closeList = useCallback((): void => {
    focusGlossary.current = true;
    setListOpen(false);
  }, []);
  // The screen behind the list is inert while it is open, so the focus goes back only once it has rendered awake again.
  useEffect(() => {
    if (listOpen || !focusGlossary.current) return;
    focusGlossary.current = false;
    glossaryButton.current?.focus();
  }, [listOpen]);
  const seeIt = useCallback(
    (n: number): void => {
      setListOpen(false);
      goTo(n);
    },
    [goTo],
  );

  const marked = markWord(step);
  // Until the stage has built this step, the step's own code line is shown, so the words are readable before the 3D is.
  const code = stageCode !== null && stageCode.step === state.step ? stageCode.code : step.java;
  const showFinale = step.finale !== undefined && canGoNext(state);
  const toIslands = isLastStep(state) && canGoNext(state);
  let place = 0;

  return (
    <div className={cx(kitFontVariable, styles.root, reduced && styles.reduce)} style={{ "--ts": textScale / 100 } as CSSProperties} data-basics-root data-step={state.step}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      <div className={styles.hud} inert={listOpen}>
        <h1 className={styles.srOnly}>{BASICS_SCREEN_COPY.pageHeading}</h1>
        <p className={styles.srOnly} role="status">
          {`${progressText(state.step)}: ${step.title}`}
        </p>
        <div className={styles.chainL} aria-hidden="true" />
        <div className={styles.chainR} aria-hidden="true" />
        <div className={cx(styles.sign, styles.plank)} data-long={step.title.length > 17}>
          <span className={styles.nailL} aria-hidden="true" />
          <h2 ref={titleRef} tabIndex={-1} className={styles.title}>
            {step.title}
          </h2>
          <span className={styles.nailR} aria-hidden="true" />
        </div>
        <div ref={columnRef} className={styles.column}>
          <div className={cx(styles.paper, styles.progress)}>
            <div className={styles.progressText}>{progressText(state.step)}</div>
            <div className={styles.marks} aria-hidden="true">
              {CHAPTER_SIZES.map((size, chapter) => (
                <span key={chapter} className={styles.chapter}>
                  {Array.from({ length: size }, () => {
                    const n = ++place;
                    return <span key={n} className={cx(styles.mark, n < state.step && styles.markDone, n === state.step && styles.markNow)} />;
                  })}
                </span>
              ))}
            </div>
          </div>
          {step.speech !== undefined && (
            <div className={cx(styles.paper, styles.speech)}>
              <div className={styles.speaker}>{INTRO_COPY.speaker}</div>
              <p className={styles.speechText}>{step.speech}</p>
            </div>
          )}
          <div className={cx(styles.paper, styles.text)}>
            <p>
              {marked === null ? (
                step.text
              ) : (
                <>
                  {marked.before}
                  <mark className={styles.newWord}>{marked.word}</mark>
                  {marked.after}
                </>
              )}
            </p>
          </div>
          {code !== null && (
            <div className={cx(styles.sign, styles.codeBox)}>
              <CodeLine code={code} fit={355} />
            </div>
          )}
          <div className={cx(styles.tag, styles.word)}>
            <div className={styles.wordRow}>
              <span className={styles.wordLabel}>{BASICS_SCREEN_COPY.wordLabel}</span>
              <span className={styles.wordName}>{step.word}</span>
            </div>
            {step.wordLine !== undefined && <div className={styles.wordLine}>{step.wordLine}</div>}
          </div>
          <div className={cx(styles.tag, styles.turn)} data-ready={turnReady}>
            <div className={styles.turnLabel}>{BUTTONS.tryLabel}</div>
            <div id="basics-ask" className={styles.turnText}>
              {askText(step)}
            </div>
            {tryKind === "text" && (
              <input
                key={step.id}
                ref={fieldRef}
                className={styles.field}
                type="text"
                value={field}
                maxLength={step.try.max}
                autoComplete="off"
                spellCheck={false}
                aria-labelledby="basics-ask"
                onChange={(event) => {
                  setField(event.target.value);
                  act("type", { value: event.target.value });
                }}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  act("enter", { value: field });
                }}
              />
            )}
          </div>
          <div className={styles.answerSlot} role="status" aria-live="polite">
            <div className={cx(styles.tag, styles.answer, styles.answerReserve)} aria-hidden="true" data-reserve={longestAnswer(step)} />
            {answer !== null && (
              <div key={`${state.step}-${answer.kind}-${answer.text}`} className={cx(styles.tag, styles.answer, answer.kind === "right" ? styles.right : styles.wrong)}>
                {answer.text}
              </div>
            )}
          </div>
          {step.finale !== undefined && (
            <div className={cx(styles.paper, styles.finale, !showFinale && styles.answerReserve)} aria-hidden={showFinale ? undefined : true}>
              {step.finale}
            </div>
          )}
        </div>
        {stageFailed && (
          <p className={cx(styles.paper, styles.failed)} role="alert">
            {BASICS_DRAFT_COPY.stageFailed}
          </p>
        )}
        <div className={styles.spots}>
          {shownStep === state.step &&
            spots.map((spot) => (
              <button
                key={spot.id}
                type="button"
                className={styles.spot}
                style={{ left: spot.x, top: spot.y, width: spot.w, height: spot.h }}
                aria-label={spot.label}
                onClick={() => act(spot.id)}
              />
            ))}
        </div>
        <button type="button" className={cx(styles.btn, styles.back)} disabled={state.step === 1} onClick={() => goTo(state.step - 1)}>
          {BUTTONS.back}
        </button>
        <button type="button" className={cx(styles.btn, styles.next)} disabled={!canGoNext(state)} onClick={onNext}>
          {toIslands ? BUTTONS.toIslands : BUTTONS.next}
        </button>
        <button type="button" className={cx(styles.btn, styles.skip)} onClick={onSkip}>
          {BUTTONS.skip}
        </button>
        <button ref={glossaryButton} type="button" className={cx(styles.btn, styles.glossary)} onClick={() => setListOpen(true)}>
          {BUTTONS.glossary}
        </button>
      </div>
      {listOpen && <WordList onClose={closeList} onSeeIt={seeIt} />}
    </div>
  );
}

