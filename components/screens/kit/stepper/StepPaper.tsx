"use client";
/**
 * The paper of "Step by step" on Bossy's clipboard: the code with the lit line and a red arrow, paper tags for the values of
 * the line, one sentence, and the wooden strip (Back, Forward, Play, the slider, close). It is the `sheet` body of the code
 * clipboard, loaded only when the button is pressed (the island page's budget: the button is all the page may get).
 * Everything it shows is read from the trace in the store; the sentence and the tags are made in lib/debug.
 */
import { useEffect, useMemo, useRef, type ChangeEvent, type ReactElement } from "react";
import { hang, tokenizeLine } from "@/components/screens/kit/highlight";
import kit from "@/components/screens/kit/kit.module.css";
import { useKitReduced } from "@/components/screens/kit/useKitReduced";
import { sentenceAt } from "@/lib/debug/sentence";
import { tagsFor, varsAt, type StandingVar } from "@/lib/debug/trace";
import { closeStepByStep, goToStep, PLAY_STEP_MS, setStepPlaying, stepBy, useStepStore } from "@/lib/stores/stepByStep";
import { cx } from "@/lib/ui/cx";
import { STEP_COPY } from "./copy";
import s from "./stepPaper.module.css";

/** The paper keeps the lit line in the middle third of the code window. */
export function scrollTargetFor(rowTop: number, rowHeight: number, viewTop: number, viewHeight: number): number | null {
  const centre = rowTop + rowHeight / 2 - viewTop;
  return centre >= viewHeight / 3 && centre <= (viewHeight * 2) / 3 ? null : rowTop + rowHeight / 2 - viewHeight / 2;
}

function Icon({ name }: { readonly name: "back" | "forward" | "play" | "pause" | "close" }): ReactElement {
  const paths: Record<typeof name, ReactElement> = {
    back: <path d="M6 5v14M19 5l-10 7 10 7z" />,
    forward: <path d="M18 5v14M5 5l10 7-10 7z" />,
    play: <path d="M7 4l13 8-13 8z" />,
    pause: <path d="M7 4h4v16H7zM14 4h4v16h-4z" />,
    close: <path d="M5 5l14 14M19 5L5 19" />,
  };
  const stroke = name === "close" || name === "back" || name === "forward";
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill={name === "close" ? "none" : "currentColor"} stroke="currentColor" strokeWidth={stroke ? 3 : 2} strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

function Tokens({ text }: { readonly text: string }): ReactElement {
  return (
    <>
      {tokenizeLine(text).map((token, k) => (token.kind === null ? token.text : <span key={k} className={kit[token.kind]}>{token.text}</span>))}
    </>
  );
}

/** The sentence with the new value on a yellow chip, as on the picture ("... so total is [15]."). */
function Sentence({ text, value }: { readonly text: string; readonly value: string | null }): ReactElement {
  if (value === null) return <>{text}</>;
  const at = text.lastIndexOf(` ${value}`);
  const after = at < 0 ? "" : text.slice(at + 1 + value.length);
  if (at < 0 || !/^[.…]?$/.test(after)) return <>{text}</>;
  return (
    <>
      {text.slice(0, at + 1)}
      <mark>{value}</mark>
      {after}
    </>
  );
}

function Tag({ tag, pop }: { readonly tag: StandingVar; readonly pop: boolean }): ReactElement {
  return (
    <div className={s.tag} data-changed={tag.changed ? "true" : undefined} data-pop={tag.changed && pop ? "true" : undefined} title={`${tag.n} = ${tag.to}`} role="listitem" aria-label={STEP_COPY.tagSpoken(tag.n, tag.to, tag.changed ? tag.was : null)}>
      <span className={s["tag-main"]}>
        <span className={s["tag-name"]}>{tag.n}</span>
        <span className={s["tag-eq"]}>=</span>
        <span className={s["tag-value"]}>{tag.to}</span>
      </span>
      {tag.changed && tag.was !== null && <span className={s["tag-was"]}>{STEP_COPY.was(tag.was)}</span>}
    </div>
  );
}

export default function StepPaper(): ReactElement | null {
  const trace = useStepStore((state) => state.trace);
  const files = useStepStore((state) => state.files);
  const index = useStepStore((state) => state.index);
  const playing = useStepStore((state) => state.playing);
  const still = useKitReduced(false);
  const paper = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const steps = useMemo(() => trace?.steps ?? [], [trace]);
  const step = steps[index];
  const file = files[step?.f ?? 0] ?? files[0];
  const lines = useMemo(() => (file === undefined ? [] : file.content.split("\n")), [file]);
  const lit = step?.l ?? 0;
  const litText = lines[lit - 1] ?? "";
  const sentence = step === undefined ? "" : sentenceAt(steps, index, litText, lines);
  const standing = useMemo(() => varsAt(steps, index), [steps, index]);
  const { tags, rest } = useMemo(() => tagsFor(standing, litText), [standing, litText]);
  const changedOne = step?.k === "set" && step.v?.length === 1 ? (step.v[0]?.to ?? null) : null;
  // Play: one step every 0.9 s; goToStep stops it on the last one.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => stepBy(1), PLAY_STEP_MS);
    return () => window.clearInterval(timer);
  }, [playing]);
  // The lit line stays in the middle third of the code window (at once under reduced motion).
  useEffect(() => {
    const box = area.current;
    const row = box?.querySelector<HTMLElement>('li[data-lit="true"]') ?? null;
    if (box === null || row === null) return;
    const target = scrollTargetFor(row.offsetTop, row.offsetHeight, box.scrollTop, box.clientHeight);
    if (target !== null) box.scrollTo({ top: Math.max(0, target), behavior: still ? "auto" : "smooth" });
  }, [index, lit, file, still]);
  // The strip must always be whole: the code window takes only the height the clipboard has left (the shelf and the sentence have fixed
  // heights, so nothing moves between steps). Measured when the paper opens and when the window changes size.
  useEffect(() => {
    const host = paper.current;
    const scroller = host?.parentElement ?? null;
    const box = area.current;
    if (host === null || scroller === null || box === null) return undefined;
    const measure = (): number => {
      host.style.setProperty("--code-max", "4000px");
      const natural = box.offsetHeight;
      const over = scroller.scrollHeight - scroller.clientHeight;
      host.style.setProperty("--code-max", over > 0 ? `${Math.max(60, natural - over)}px` : "4000px");
      return over > 0 ? over - (natural - 60) : 0;
    };
    const fit = (): void => {
      delete host.dataset.compact;
      // Still too tall with the smallest code window (a low window): the compact paper drops the row of other values and slims the strip.
      if (measure() > 0) {
        host.dataset.compact = "true";
        measure();
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [file]);
  // The keys work as soon as the paper is open: it takes the focus.
  useEffect(() => {
    paper.current?.focus({ preventScroll: true });
  }, []);
  if (trace === null || step === undefined || file === undefined) return null;
  const last = steps.length - 1;
  const onSlide = (event: ChangeEvent<HTMLInputElement>): void => goToStep(Number(event.target.value) - 1);
  return (
    <div ref={paper} className={cx(s.paper, still && s.still)} tabIndex={-1} data-step-paper>
      <div className={s.sheet}>
        {files.length > 1 && (
          <div className={s.files} aria-hidden="true">
            {files.map((candidate, at) => (
              <span key={candidate.name} className={s.file} data-active={at === (step.f < files.length ? step.f : 0) ? "true" : undefined}>{candidate.name}</span>
            ))}
          </div>
        )}
        <div ref={area} className={s["code-area"]} role="region" aria-label={`${STEP_COPY.codeOf}: ${file.name}`} tabIndex={0}>
          <ol className={s.lines} role="list">
            {lines.map((line, at) => (
              <li key={at} className={s.line} data-line={at + 1} data-lit={lit === at + 1 ? "true" : undefined}>
                {lit === at + 1 && <i className={s.arrow} aria-hidden="true" />}
                <span className={kit.no} aria-hidden="true">{at + 1}</span>
                <code className={kit.tx} style={hang(line)}><Tokens text={line} /></code>
              </li>
            ))}
          </ol>
        </div>
        <div className={s.shelf}>
          <div className={s.tags} role="list" aria-label={STEP_COPY.tags}>
            {tags.map((tag) => (
              <Tag key={`${index}-${tag.n}`} tag={tag} pop={!still} />
            ))}
          </div>
          {rest.length > 0 && (
            <p className={s.rest} aria-label={STEP_COPY.others}>
              <span className={s["rest-label"]}>{STEP_COPY.others}</span>
              {rest.map((tag) => (
                <span key={tag.n}>{tag.n} = {tag.to}</span>
              ))}
            </p>
          )}
        </div>
        <p className={s.sentence} role="status" aria-live="polite" data-step-sentence>
          <Sentence text={sentence} value={changedOne} />
        </p>
        {trace.more && index === last && <p className={s.cut}>{STEP_COPY.cut}</p>}
      </div>
      <div className={s.strip} role="group" aria-label={STEP_COPY.strip}>
        <button type="button" className={s.key} aria-disabled={index === 0} aria-label={STEP_COPY.back} onClick={() => stepBy(-1)}>
          <Icon name="back" />
          <span>{STEP_COPY.back}</span>
        </button>
        <button type="button" className={s.key} aria-disabled={index === last} aria-label={STEP_COPY.forward} onClick={() => stepBy(1)}>
          <Icon name="forward" />
          <span>{STEP_COPY.forward}</span>
        </button>
        <button type="button" className={cx(s.key, s["key-play"])} aria-pressed={playing} aria-label={playing ? STEP_COPY.pause : STEP_COPY.play} onClick={() => setStepPlaying(!playing)}>
          <Icon name={playing ? "pause" : "play"} />
          <span>{playing ? STEP_COPY.pause : STEP_COPY.play}</span>
        </button>
        <div className={s["slider-box"]}>
          <span>{STEP_COPY.stepOf(index + 1, steps.length)}</span>
          <input type="range" className={s.slider} min={1} max={steps.length} step={1} value={index + 1} aria-label={STEP_COPY.slider} aria-valuetext={STEP_COPY.stepOf(index + 1, steps.length)} onChange={onSlide} />
        </div>
        <button type="button" className={s.close} aria-label={STEP_COPY.close} onClick={closeStepByStep}>
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}
