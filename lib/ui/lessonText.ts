/**
 * The long texts of a topic, for the tabs of its lesson card: "Full lesson" (the lesson.md from "## Lesson:" on, by IB code) and, in a
 * challenge, "Full task" (the briefing above that heading, by objective id). scripts/content/lesson-text.mjs writes them as plain blocks,
 * one file per island: lib/content/lessons/<island>.generated.json. The small index tells at once whether a topic has a text; the
 * island's file loads only when a card with a text opens (a dynamic import, one chunk per island), so the first load of an island
 * page does not grow.
 */
import index from "@/lib/content/lessons/index.generated.json";

/** Inline text: plain (a "\n" in it is a line break), bold or code. */
export type Inline = string | { readonly b: string } | { readonly c: string };
export type InlineText = readonly Inline[];

export type LessonBlock =
  | { readonly k: "h"; readonly text: string; readonly watch: boolean }
  | { readonly k: "p"; readonly t: InlineText }
  | { readonly k: "ul" | "ol"; readonly items: readonly InlineText[] }
  | { readonly k: "code"; readonly lang: "java" | "sql"; readonly text: string }
  | { readonly k: "out"; readonly text: string }
  | { readonly k: "table"; readonly head: readonly InlineText[]; readonly rows: readonly (readonly InlineText[])[] };

export interface LessonText {
  readonly title: string;
  readonly blocks: readonly LessonBlock[];
}

export type TextKind = "lessons" | "tasks";

interface IslandTexts {
  readonly lessons: Readonly<Record<string, LessonText>>;
  readonly tasks: Readonly<Record<string, LessonText>>;
}

const INDEX: Readonly<Record<TextKind, Readonly<Record<string, string>>>> = index;

/** Whether a long text exists: kind "lessons" by IB code, "tasks" by objective id. */
export function hasText(kind: TextKind, key: string): boolean {
  return INDEX[kind][key] !== undefined;
}

const files = new Map<string, Promise<IslandTexts>>();

/** One text. Rejects when the island's file does not load (the caller offers "Try again"); a failed load is not kept. */
export async function loadText(kind: TextKind, key: string): Promise<LessonText> {
  const island = INDEX[kind][key];
  if (island === undefined) throw new RangeError(`no long ${kind} text for ${key}`);
  let file = files.get(island);
  if (file === undefined) {
    const loading = (import(`@/lib/content/lessons/${island}.generated.json`) as Promise<{ default: IslandTexts }>).then((module) => module.default);
    files.set(island, loading);
    loading.catch(() => files.delete(island));
    file = loading;
  }
  const text = (await file)[kind][key];
  if (text === undefined) throw new RangeError(`the text file of ${island} has no ${kind} text for ${key}`);
  return text;
}
