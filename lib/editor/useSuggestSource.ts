"use client";
/** The suggestion list's source for one task: the lessons up to its concept, the code it hands over, and (database) its names. */
import { useEffect, useState } from "react";
import { SQL_KEYWORDS } from "@/components/screens/kit/highlight";
import type { SuggestSource } from "./suggest";

/** The cards and the catalog behind them load after the page: nobody types in its first second. */
const loadWords = () => Promise.all([import("./metCards"), import("./suggest"), import("@/lib/ui/javaWords")]);

export interface SuggestTask {
  /** A challenge's objective id or a step id such as "B2.3.1/fix". */
  readonly taskId: string;
  readonly language?: "java" | "sql";
  /** The code the task hands over. */
  readonly given: ReadonlyArray<string>;
  /** Database: the task's tables and columns. */
  readonly names?: ReadonlyArray<string>;
}

/** null until the cards are read (the list stays quiet until then). */
export function useSuggestSource(task: SuggestTask): SuggestSource | null {
  const [built, setBuilt] = useState<{ readonly key: string; readonly source: SuggestSource } | null>(null);
  const key = JSON.stringify([task.taskId, task.language ?? "java", task.given, task.names ?? []]);
  useEffect(() => {
    let live = true;
    const read = async (): Promise<void> => {
      const [{ cardsUpTo, conceptOfTask }, { buildSource }, { allWords }] = await loadWords();
      const cards = await cardsUpTo(conceptOfTask(task.taskId));
      if (!live) return;
      setBuilt({ key, source: buildSource({ language: task.language, cards, lines: new Map(allWords().map((entry) => [entry.word, entry.line])), given: task.given, sqlWords: SQL_KEYWORDS, extra: task.names }) });
    };
    // The player left while the words were still loading: nothing to report.
    void read().catch((error: unknown) => {
      if (live) throw error;
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for every field of the task
  }, [key]);
  return built !== null && built.key === key ? built.source : null;
}
