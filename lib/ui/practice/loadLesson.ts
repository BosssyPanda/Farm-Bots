/**
 * The question of one practice card as a one-step lesson for the lesson step screen. The files load here, when a practice starts,
 * and nowhere else: the practice questions (lib/content/practice/<island>.generated.json) for a new question, the island's step file
 * for the exact step that was missed. Each template import is its own on-demand chunk (as lib/ui/islandLessons.ts says).
 */
import type { PracticeCard } from "@/lib/game/practice";
import { lessonsOf, type Lesson, type RawStep } from "@/lib/ui/lessonSteps";

interface StepFile {
  readonly steps: readonly RawStep[];
}

async function fileOf(card: PracticeCard, island: string): Promise<StepFile> {
  if (card.kind === "step") return ((await import(`../../content/steps/${island}.generated.json`)) as { default: StepFile }).default;
  return ((await import(`../../content/practice/${island}.generated.json`)) as { default: StepFile }).default;
}

/** The card's step as a lesson of that one step, kept in its topic (the Lesson button shows that topic's card). */
export async function loadPracticeLesson(card: PracticeCard, island: string): Promise<Lesson> {
  const file = await fileOf(card, island);
  const lesson = lessonsOf(file.steps)[card.concept];
  const step = lesson?.steps.find((candidate) => candidate.id === card.step);
  if (lesson === undefined || step === undefined) throw new RangeError(`the practice card ${card.step} is not in the ${island} files`);
  return { concept: lesson.concept, hl: lesson.hl, pegs: [{ id: step.id, kind: step.kind }], steps: [step] };
}
