/**
 * The lessons of ONE island for the island page (server components only, as lessonSteps.ts says): it reads the generated
 * step file of the island the page shows (lib/content/steps/<island>.generated.json, written by content:gen) and no other.
 * The template import below is bundled by webpack as one on-demand chunk per file, so a request for Market Town loads
 * market-town.generated.json only. An island with no step file (content:gen writes one per island that has concepts with steps)
 * has no lessons: the kit then shows its challenges at once. Any other failure to read the file throws.
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { lessonsOf, type Lesson, type RawStep } from "./lessonSteps";

interface StepFile {
  readonly steps: readonly RawStep[];
}

/** webpack's "no such file" is code MODULE_NOT_FOUND; Vitest's (Vite) is "Unknown variable dynamic import". Nothing else counts as missing. */
function isMissingModule(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return code === "MODULE_NOT_FOUND" || (typeof message === "string" && message.startsWith("Unknown variable dynamic import"));
}

/** The island's raw steps, or null when the generated tree has no step file for it. */
async function stepFileOf(islandId: IslandId): Promise<StepFile | null> {
  try {
    const loaded = (await import(`../content/steps/${islandId}.generated.json`)) as { default: StepFile };
    return loaded.default;
  } catch (error) {
    if (isMissingModule(error)) return null;
    throw error;
  }
}

/** The island's lessons by concept code; empty for an island that has no step file. */
export async function islandLessons(islandId: IslandId): Promise<Readonly<Record<string, Lesson>>> {
  const file = await stepFileOf(islandId);
  return file === null ? {} : lessonsOf(file.steps);
}
