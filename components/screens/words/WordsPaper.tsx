"use client";
/**
 * The Java words paper (order java-words, owner pick look 1 "On the clipboard"): a search field and the words in groups at the left, the open
 * word at the right (its line, an example from the lesson card with the word in yellow, "Open lesson"), the stamp "N words you know".
 * Only words of topics the player has begun are shown; the rest are only counted ("61 more words wait for you.").
 */
import { useMemo, useState, type ReactElement } from "react";
import { WORD_GROUPS, searchWords, type JavaWord } from "@/lib/ui/javaWords";
import s from "./words.module.css";

export interface WordsPaperProps {
  readonly known: ReadonlyArray<JavaWord>;
  readonly waiting: number;
  /** Opens the lesson of a topic (null: no way to). */
  readonly onOpenLesson: ((word: JavaWord) => void) | null;
  readonly onClose?: () => void;
  /** The word that is open first (a word the player was just looking at), else the first one. */
  readonly first?: string;
}

function Example({ word }: { readonly word: JavaWord }): ReactElement {
  const [from, to] = word.marks[0] ?? [0, 0];
  return (
    <p className={s.example}>
      <span className="sr-only">Example: </span>
      {word.example.slice(0, from)}
      <mark className={s.mark}>{word.example.slice(from, to)}</mark>
      {word.example.slice(to)}
    </p>
  );
}

export function WordsPaper({ known, waiting, onOpenLesson, onClose, first }: WordsPaperProps): ReactElement {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string | null>(first ?? null);
  const shown = useMemo(() => searchWords(known, query), [known, query]);
  const open = shown.find((w) => w.word === picked) ?? shown[0] ?? null;
  const groups = WORD_GROUPS.map((g) => ({ ...g, words: shown.filter((w) => w.group === g.id) })).filter((g) => g.words.length > 0);
  const groupName = open === null ? "" : (WORD_GROUPS.find((g) => g.id === open.group)?.name ?? "");
  return (
    <section className={s.frame} aria-label="Java words">
      <div className={s.head}>
        <h2 className={s.title}>Java words</h2>
        <p className={s.stamp}>{known.length} {known.length === 1 ? "word" : "words"} you know</p>
        {onClose !== undefined ? (
          <button type="button" className={s.close} onClick={onClose} aria-label="Close the Java words">
            ×
          </button>
        ) : null}
      </div>
      <div className={s.body}>
        <div className={s.list}>
          <label>
            <span className="sr-only">Search a word</span>
            <input className={s.search} type="search" placeholder="Search a word" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
          </label>
          {groups.map((g) => (
            <div key={g.id}>
              <p className={s.group}>
                {g.name} <span>{g.words.length}</span>
              </p>
              {g.words.map((w) => (
                <button key={w.word} type="button" className={s.word} aria-current={open?.word === w.word} onClick={() => setPicked(w.word)}>
                  {w.word}
                </button>
              ))}
            </div>
          ))}
          {known.length > 0 && shown.length === 0 ? <p className={s.waiting}>No word of yours fits that.</p> : null}
          {waiting > 0 ? <p className={s.waiting}>{waiting} more {waiting === 1 ? "word waits" : "words wait"} for you.</p> : null}
        </div>
        <div className={s.open}>
          {open === null ? (
            <p className={s.empty}>{known.length === 0 ? "Your first words come with your first lesson step. Finish it and they are here." : "Pick a word on the left."}</p>
          ) : (
            <>
              <p className={s.kind}>{groupName}</p>
              <p className={s.big}>{open.word}</p>
              <p className={s.line}>{open.line}</p>
              <Example word={open} />
              <p className={s.from}>From the lesson: {open.topicTitle}</p>
              {onOpenLesson !== null ? (
                <button type="button" className={s.lesson} onClick={() => onOpenLesson(open)}>
                  Open lesson: {open.topicTitle}
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
