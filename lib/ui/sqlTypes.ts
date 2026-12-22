/**
 * What the database topics of an island look like to the island page (AGENTS.md 5.7): plain data, no query and no answer.
 * The page reads it on the server from the generated SQL file (lib/ui/sqlLessons.ts, server only); the screens that run a task
 * load the whole task, with its answer, in the browser only when it opens (lib/ui/sqlTask.ts).
 */
import type { LessonKind } from "@/lib/ui/lessonSteps";

export interface SqlStepInfo {
  readonly id: string;
  readonly kind: LessonKind;
  readonly title: string;
  readonly goal: string;
}

/** A database topic as the island's lesson list holds it: the steps of its walk, in order. */
export interface SqlLesson {
  readonly sql: true;
  readonly concept: string;
  readonly hl: boolean;
  readonly steps: readonly SqlStepInfo[];
}

export function isSqlLesson(lesson: { readonly steps: readonly { readonly id: string }[] }): lesson is SqlLesson {
  return "sql" in lesson && (lesson as { sql?: unknown }).sql === true;
}
