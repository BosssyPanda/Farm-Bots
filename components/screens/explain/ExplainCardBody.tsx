"use client";
/**
 * The body of the lesson card on the clipboard: the "Bossy explains" sheet, and, when the topic has long texts, paper tabs in the card's head:
 * the card's title (the sheet, open first), "Full lesson" and, in a challenge, "Full task". A topic with no long text shows the sheet alone.
 * The texts load when the card opens (lib/ui/lessonText.ts); a tab's paper is as tall as the sheet was, so nothing else on the screen moves.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactElement } from "react";
import { createPortal } from "react-dom";
import type { ExplainCard } from "@/lib/ui/explainCards";
import { hasText, loadText, type LessonText, type TextKind } from "@/lib/ui/lessonText";
import { ExplainSheet } from "./ExplainSheet";
import { TextBody } from "./LessonText";
import { useSheetHead } from "./SheetHead";
import styles from "./lesson.module.css";

const WORDS = { lessonTab: "Lesson", lesson: "Full lesson", task: "Full task", tryAgain: "Try again" } as const;

/** Whether the card of this topic gets tabs (the clipboard reserves the head's slot for them). */
export function cardHasTabs(topic: string, taskId: string | null, hasOwn = false): boolean {
  return hasOwn || hasText("lessons", topic) || (taskId !== null && hasText("tasks", taskId));
}

type Tab = "own" | "sheet" | "lesson" | "task";

export interface ExplainCardBodyProps {
  readonly card: ExplainCard;
  readonly onAllSteps?: (() => void) | null;
  /** A lesson's first card: the test-out button (ExplainSheet); omitted: none. */
  readonly onKnowIt?: (() => void) | null;
  /** In a challenge: its objective id, for the "Full task" tab; null in a lesson step. */
  readonly taskId?: string | null;
  /** In a challenge: its own "New code" card, the first tab (the card opens on it); null or omitted: none. */
  readonly own?: ExplainCard | null;
}

type Loaded = { readonly state: "loading" } | { readonly state: "error" } | { readonly state: "ready"; readonly text: LessonText };

function useText(kind: TextKind, key: string | null): { readonly loaded: Loaded; readonly retry: () => void } {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (key === null) return undefined;
    let live = true;
    loadText(kind, key).then(
      (text) => live && setLoaded({ state: "ready", text }),
      () => live && setLoaded({ state: "error" }),
    );
    return () => {
      live = false;
    };
  }, [kind, key, attempt]);
  return {
    loaded,
    retry: () => {
      setLoaded({ state: "loading" });
      setAttempt((n) => n + 1);
    },
  };
}

function Paper({ id, labelledBy, height, title, chip, loaded, retry }: { readonly id: string; readonly labelledBy: string; readonly height: number | null; readonly title: string; readonly chip: string | null; readonly loaded: Loaded; readonly retry: () => void }): ReactElement {
  const scroll = useRef<HTMLDivElement>(null);
  const [end, setEnd] = useState(false);
  const measure = useCallback((): void => {
    const node = scroll.current;
    if (node !== null) setEnd(node.scrollTop + node.clientHeight >= node.scrollHeight - 2);
  }, []);
  useLayoutEffect(measure);
  useEffect(() => {
    const node = scroll.current;
    if (node === null) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [measure]);
  return (
    <div className={styles.pane} style={height === null ? undefined : { height }}>
      <div ref={scroll} id={id} role="tabpanel" aria-labelledby={labelledBy} tabIndex={0} className={styles.scroll} onScroll={measure}>
        <div className={styles.top}>
          <h3 className={styles.name}>{loaded.state === "ready" ? loaded.text.title : title}</h3>
          {chip !== null && <span className={styles.chip}>{chip}</span>}
        </div>
        {loaded.state === "ready" && <TextBody text={loaded.text} />}
        {loaded.state === "loading" && <p className={styles.state} role="status" aria-label="Loading" />}
        {loaded.state === "error" && (
          <p className={styles.state}>
            <button type="button" className={styles.retry} onClick={retry}>{WORDS.tryAgain}</button>
          </p>
        )}
      </div>
      <div className={styles.fade} data-end={end ? "true" : "false"} aria-hidden="true" />
    </div>
  );
}

export function ExplainCardBody({ card, onAllSteps = null, onKnowIt = null, taskId = null, own = null }: ExplainCardBodyProps): ReactElement {
  const head = useSheetHead();
  const lessonOn = hasText("lessons", card.topic);
  const taskOn = taskId !== null && hasText("tasks", taskId);
  const [tab, setTab] = useState<Tab>(own !== null ? "own" : "sheet");
  const [height, setHeight] = useState<number | null>(null);
  const sheetBox = useRef<HTMLDivElement>(null);
  const ownBox = useRef<HTMLDivElement>(null);
  const lesson = useText("lessons", lessonOn ? card.topic : null);
  const task = useText("tasks", taskOn ? taskId : null);
  const tabs: { readonly id: Tab; readonly label: string }[] = [];
  if (own !== null) tabs.push({ id: "own", label: own.title });
  tabs.push({ id: "sheet", label: own !== null && !lessonOn ? WORDS.lessonTab : card.title });
  if (lessonOn) tabs.push({ id: "lesson", label: WORDS.lesson });
  if (taskOn) tabs.push({ id: "task", label: WORDS.task });
  const base = `${card.topic}-tab`;
  const choose = (next: Tab): void => {
    // The paper is as tall as the sheet was, but never taller than the card's visible body (a big text size or a short window scrolls the sheet inside it).
    const box = tab === "own" ? ownBox.current : tab === "sheet" ? sheetBox.current : null;
    if (box !== null) {
      const visible = box.parentElement?.clientHeight ?? Infinity;
      setHeight(Math.round(Math.min(box.getBoundingClientRect().height, visible)));
    }
    setTab(next);
  };
  const keys = (event: KeyboardEvent<HTMLButtonElement>, at: number): void => {
    let to: number;
    if (event.key === "ArrowRight") to = (at + 1) % tabs.length;
    else if (event.key === "ArrowLeft") to = (at - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = tabs.length - 1;
    else return;
    event.preventDefault();
    const next = tabs[to];
    if (next === undefined) return;
    choose(next.id);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[to]?.focus();
  };
  if (!lessonOn && !taskOn && own === null) return <ExplainSheet card={card} onAllSteps={onAllSteps} onKnowIt={onKnowIt} />;
  const list =
    head === null
      ? null
      : createPortal(
          <div className={styles.tabs} role="tablist" aria-label={card.title}>
            {tabs.map((item, at) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`${base}-${item.id}`}
                className={styles.tab}
                data-title={item.id === "sheet" ? "true" : undefined}
                aria-selected={tab === item.id}
                aria-controls={`${base}-panel-${item.id}`}
                tabIndex={tab === item.id ? 0 : -1}
                onClick={() => choose(item.id)}
                onKeyDown={(event) => keys(event, at)}
              >
                {item.label}
              </button>
            ))}
          </div>,
          head,
        );
  return (
    <>
      {list}
      {own !== null && (
        <div ref={ownBox} id={`${base}-panel-own`} role="tabpanel" aria-labelledby={`${base}-own`} hidden={tab !== "own"}>
          <ExplainSheet card={own} />
        </div>
      )}
      <div ref={sheetBox} id={`${base}-panel-sheet`} role="tabpanel" aria-labelledby={`${base}-sheet`} hidden={tab !== "sheet"}>
        <ExplainSheet card={card} onAllSteps={onAllSteps} onKnowIt={onKnowIt} />
      </div>
      {tab === "lesson" && <Paper id={`${base}-panel-lesson`} labelledBy={`${base}-lesson`} height={height} title={card.title} chip={card.topic} loaded={lesson.loaded} retry={lesson.retry} />}
      {tab === "task" && <Paper id={`${base}-panel-task`} labelledBy={`${base}-task`} height={height} title={card.title} chip={null} loaded={task.loaded} retry={task.retry} />}
    </>
  );
}
