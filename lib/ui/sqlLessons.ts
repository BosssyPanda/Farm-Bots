/**
 * The database topics of ONE island for the island page (server components only, as islandLessons.ts and kitChallenges.ts
 * are): it reads the generated SQL file of the island (lib/content/sql/<island>.generated.json, written by content:gen)
 * and hands the page plain data without any query or answer: the lessons (the steps of each topic's walk) and the challenges
 * in the shape the kit holds them. The browser loads the tasks themselves only when one opens (lib/ui/sqlTask.ts).
 * An island with no SQL has none. Any other failure to read the file throws.
 */
import type { IslandId, PlayerFile } from "@/fixtures/engine/first-pass/types";
import { getConcept } from "@/lib/ui/concepts";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import type { LessonKind } from "@/lib/ui/lessonSteps";
import type { SqlLesson } from "./sqlTypes";

interface GeneratedConcept {
  readonly code: string;
  readonly steps: readonly { readonly id: string; readonly kind: LessonKind; readonly title: string; readonly goal: string }[];
  readonly challenge: {
    readonly id: string;
    readonly title: string;
    readonly goal: string;
    readonly ib: { readonly primary: string; readonly secondary: readonly string[]; readonly subskills: readonly string[] };
    readonly hints: readonly string[];
    readonly starter: string;
  } | null;
}

interface GeneratedFile {
  readonly concepts: readonly GeneratedConcept[];
}

function isMissingModule(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return code === "MODULE_NOT_FOUND" || (typeof message === "string" && message.startsWith("Unknown variable dynamic import"));
}

async function fileOf(islandId: IslandId): Promise<GeneratedFile | null> {
  try {
    const loaded = (await import(`../content/sql/${islandId}.generated.json`)) as { default: GeneratedFile };
    return loaded.default;
  } catch (error) {
    if (isMissingModule(error)) return null;
    throw error;
  }
}

export interface IslandSql {
  readonly lessons: Readonly<Record<string, SqlLesson>>;
  readonly challenges: readonly KitChallenge[];
}

const NONE: IslandSql = { lessons: {}, challenges: [] };

/** The island's database topics in island order; empty for an island that has none. */
export async function islandSql(islandId: IslandId): Promise<IslandSql> {
  const file = await fileOf(islandId);
  if (file === null) return NONE;
  const lessons: Record<string, SqlLesson> = {};
  const challenges: KitChallenge[] = [];
  for (const concept of file.concepts) {
    lessons[concept.code] = {
      sql: true,
      concept: concept.code,
      hl: getConcept(concept.code as IbCode).hl,
      steps: concept.steps.map(({ id, kind, title, goal }) => ({ id, kind, title, goal })),
    };
    const c = concept.challenge;
    if (c === null) continue;
    const starter: PlayerFile[] = [{ name: "query.sql", content: `${c.starter}\n`, readOnly: false }];
    challenges.push({
      id: c.id,
      island: islandId,
      title: c.title,
      goal: c.goal,
      hints: [c.hints[0] ?? "", c.hints[1] ?? "", c.hints[2] ?? ""] as unknown as KitChallenge["hints"],
      starter,
      ib: { primary: c.ib.primary as IbCode, secondary: c.ib.secondary as IbCode[], subskills: [...c.ib.subskills] },
      wrapper: "none",
      visibleCall: null, startField: null,
    });
  }
  return { lessons, challenges };
}
